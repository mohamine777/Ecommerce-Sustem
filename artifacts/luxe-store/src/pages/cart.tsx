import { useState } from "react";
import { useLocation } from "wouter";
import { useGetCart, useUpdateCartItem, useRemoveCartItem, useClearCart, usePlaceOrder, useValidateCoupon, getGetCartQueryKey, customFetch } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Trash2, ShoppingBag, Tag, Minus, Plus } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/use-auth";
import { Spinner } from "@/components/ui/spinner";

function getImageSrc(url?: string | null): string {
  if (!url) return "";
  if (url.startsWith("http")) return url;
  if (url.startsWith("/uploads/")) {
    const baseUrl = import.meta.env.VITE_API_URL?.replace("/api", "") || "";
    return `${baseUrl}${url}`;
  }
  return url;
}

const formatCardNumber = (value: string) => {
  const clean = value.replace(/\D/g, "");
  const groups = clean.match(/.{1,4}/g);
  return groups ? groups.slice(0, 4).join(" ") : clean;
};

const formatExpiryDate = (value: string) => {
  const clean = value.replace(/\D/g, "");
  if (clean.length >= 3) {
    return `${clean.slice(0, 2)}/${clean.slice(2, 4)}`;
  }
  return clean;
};

const getCardType = (cardNumber: string) => {
  const clean = cardNumber.replace(/\D/g, "");
  if (clean.startsWith("4")) return "visa";
  if (/^(5[1-5]|2[2-7])/.test(clean)) return "mastercard";
  return null;
};

const CardIcon = ({ type }: { type: "visa" | "mastercard" | null }) => {
  if (type === "visa") {
    return (
      <div className="flex items-center gap-1 bg-blue-50 dark:bg-blue-950/30 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-900/50 select-none">
        <span className="text-[10px] font-bold tracking-wider text-blue-600 dark:text-blue-400">VISA</span>
      </div>
    );
  }
  if (type === "mastercard") {
    return (
      <div className="flex items-center gap-1 bg-orange-50 dark:bg-orange-950/30 px-2 py-0.5 rounded border border-orange-200 dark:border-orange-900/50 select-none">
        <span className="text-[10px] font-bold tracking-wider text-orange-600 dark:text-orange-400">MASTERCARD</span>
      </div>
    );
  }
  return null;
};

export default function Cart() {
  const { data: cart, isLoading } = useGetCart();
  const updateItem = useUpdateCartItem();
  const removeItem = useRemoveCartItem();
  const clearCart = useClearCart();
  const placeOrder = usePlaceOrder();
  const validateCoupon = useValidateCoupon();

  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { token } = useAuth();
  const [, setLocation] = useLocation();

  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountPercent: number } | null>(null);
  const [shippingAddress, setShippingAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card">("cash");
  const [checkoutMode, setCheckoutMode] = useState(false);

  const [cardNumber, setCardNumber] = useState("");
  const [cardholderName, setCardholderName] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [cvv, setCvv] = useState("");
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  const items = (cart as any)?.items ?? [];
  const subtotal = (cart as any)?.total ?? 0;
  const discount = appliedCoupon ? subtotal * (appliedCoupon.discountPercent / 100) : 0;
  const total = subtotal - discount;

  const handleQtyChange = (itemId: number, qty: number) => {
    updateItem.mutate(
      { itemId, data: { quantity: qty } },
      { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() }) }
    );
  };

  const handleRemove = (itemId: number) => {
    removeItem.mutate(
      { itemId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() });
          toast({ title: "Item removed" });
        }
      }
    );
  };

  const handleClearCart = () => {
    clearCart.mutate(undefined, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() });
        toast({ title: "Cart cleared" });
        setAppliedCoupon(null);
      }
    });
  };

  const handleApplyCoupon = () => {
    if (!couponCode.trim()) return;
    validateCoupon.mutate(
      { data: { code: couponCode } },
      {
        onSuccess: (data: any) => {
          setAppliedCoupon(data);
          toast({ title: `Coupon applied — ${data.discountPercent}% off!` });
        },
        onError: () => toast({ title: "Invalid coupon", variant: "destructive" }),
      }
    );
  };

  const handleCheckout = async () => {
    if (!shippingAddress.trim()) {
      toast({ title: "Please enter a shipping address", variant: "destructive" }); return;
    }

    if (paymentMethod === "card") {
      const cleanCard = cardNumber.replace(/\s+/g, "");
      if (cleanCard.length !== 16) {
        toast({ title: "Invalid Card Number", description: "Card number must be 16 digits", variant: "destructive" });
        return;
      }
      if (!cardholderName.trim()) {
        toast({ title: "Cardholder Name Required", description: "Please enter the cardholder name", variant: "destructive" });
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(expiryDate)) {
        toast({ title: "Invalid Expiry Date", description: "Expiry date must be in MM/YY format", variant: "destructive" });
        return;
      }
      const [monthStr] = expiryDate.split("/");
      const month = parseInt(monthStr, 10);
      if (month < 1 || month > 12) {
        toast({ title: "Invalid Expiry Month", description: "Month must be between 01 and 12", variant: "destructive" });
        return;
      }
      if (cvv.length !== 3 && cvv.length !== 4) {
        toast({ title: "Invalid CVV", description: "CVV must be 3 or 4 digits", variant: "destructive" });
        return;
      }

      setIsProcessingPayment(true);
      try {
        const paymentRes = await customFetch<{ success: boolean; message: string }>("/api/payment/card", {
          method: "POST",
          body: JSON.stringify({
            cardNumber: cleanCard,
            cardholderName,
            expiryDate,
            cvv,
          }),
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        });

        if (!paymentRes.success) {
          throw new Error(paymentRes.message || "Payment failed");
        }

        toast({ title: "Payment Successful", description: paymentRes.message });
      } catch (err: any) {
        console.error(err);
        toast({
          title: "Payment Failed",
          description: err.message || "Something went wrong while processing your payment.",
          variant: "destructive",
        });
        setIsProcessingPayment(false);
        return;
      }
    }

    placeOrder.mutate(
      { data: { shippingAddress, paymentMethod, couponCode: appliedCoupon?.code } },
      {
        onSuccess: (order: any) => {
          queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() });
          toast({ title: "Order placed!", description: `Order #${order.id} confirmed.` });
          setLocation("/orders");
        },
        onError: () => {
          toast({ title: "Could not place order", variant: "destructive" });
        },
        onSettled: () => {
          setIsProcessingPayment(false);
        }
      }
    );
  };

  if (isLoading) {
    return <div className="container py-12"><div className="animate-pulse space-y-4">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-24 bg-card rounded-xl" />)}</div></div>;
  }

  if (items.length === 0 && !checkoutMode) {
    return (
      <div className="container py-24 text-center">
        <ShoppingBag className="h-16 w-16 mx-auto text-muted-foreground mb-6 opacity-30" />
        <h2 className="font-serif text-3xl font-bold mb-4">Your cart is empty</h2>
        <p className="text-muted-foreground mb-8">Discover our premium collection and add something beautiful.</p>
        <Button onClick={() => setLocation("/products")}>Start Shopping</Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container py-8">
        <h1 className="font-serif text-4xl font-bold mb-8">Shopping Cart</h1>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Items */}
          <div className="lg:col-span-2 space-y-4">
            {items.map((item: any) => (
              <div key={item.id} className="flex gap-4 bg-card p-4 rounded-xl border">
                <div className="w-20 h-20 rounded-lg overflow-hidden bg-muted flex-shrink-0">
                  {item.imageUrl ? (
                    <img src={getImageSrc(item.imageUrl)} alt={item.name} className="object-cover w-full h-full" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted-foreground text-xs">No img</div>
                  )}
                </div>
                <div className="flex-1">
                  <h3 className="font-serif font-medium">{item.name}</h3>
                  <p className="text-muted-foreground text-sm mb-2">${item.price.toFixed(2)} each</p>
                  <div className="flex items-center gap-2">
                    <button
                      className="p-1 hover:bg-muted rounded"
                      onClick={() => handleQtyChange(item.id, item.quantity - 1)}
                      disabled={item.quantity <= 1}
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-8 text-center text-sm">{item.quantity}</span>
                    <button
                      className="p-1 hover:bg-muted rounded"
                      onClick={() => handleQtyChange(item.id, item.quantity + 1)}
                      disabled={item.quantity >= item.stock}
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <div className="flex flex-col items-end justify-between">
                  <span className="font-medium">${(item.price * item.quantity).toFixed(2)}</span>
                  <button className="text-muted-foreground hover:text-destructive" onClick={() => handleRemove(item.id)}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}

            {items.length > 0 && (
              <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={handleClearCart}>
                <Trash2 className="h-4 w-4 mr-1" /> Clear Cart
              </Button>
            )}
          </div>

          {/* Summary */}
          <div className="bg-card p-6 rounded-xl border h-fit space-y-4">
            <h2 className="font-serif text-xl font-bold">Order Summary</h2>

            {/* Coupon */}
            <div className="flex gap-2">
              <Input placeholder="Coupon code" value={couponCode} onChange={e => setCouponCode(e.target.value)} />
              <Button variant="outline" onClick={handleApplyCoupon} disabled={validateCoupon.isPending}>
                <Tag className="h-4 w-4" />
              </Button>
            </div>
            {appliedCoupon && (
              <Badge className="w-full justify-center bg-green-500/20 text-green-500 border-green-500/30">
                {appliedCoupon.code}: {appliedCoupon.discountPercent}% off
              </Badge>
            )}

            <div className="space-y-2 text-sm border-t pt-4">
              <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>${subtotal.toFixed(2)}</span></div>
              {discount > 0 && <div className="flex justify-between text-green-500"><span>Discount</span><span>-${discount.toFixed(2)}</span></div>}
              <div className="flex justify-between font-bold text-base border-t pt-2 mt-2"><span>Total</span><span>${total.toFixed(2)}</span></div>
            </div>

            {checkoutMode ? (
              <div className="space-y-3">
                <Input
                  placeholder="Shipping address..."
                  value={shippingAddress}
                  onChange={e => setShippingAddress(e.target.value)}
                  disabled={placeOrder.isPending || isProcessingPayment}
                />
                <Select
                  value={paymentMethod}
                  onValueChange={v => setPaymentMethod(v as any)}
                  disabled={placeOrder.isPending || isProcessingPayment}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash on Delivery</SelectItem>
                    <SelectItem value="card">Card</SelectItem>
                  </SelectContent>
                </Select>

                {paymentMethod === "card" && (
                  <div className="space-y-3 border-t pt-3 mt-3 animate-in fade-in slide-in-from-top-1 duration-200">
                    <p className="text-sm font-semibold">Card Details</p>
                    <div className="relative">
                      <Input
                        placeholder="Card Number"
                        value={cardNumber}
                        onChange={e => setCardNumber(formatCardNumber(e.target.value))}
                        maxLength={19}
                        disabled={placeOrder.isPending || isProcessingPayment}
                      />
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        <CardIcon type={getCardType(cardNumber)} />
                      </div>
                    </div>
                    <Input
                      placeholder="Cardholder Name"
                      value={cardholderName}
                      onChange={e => setCardholderName(e.target.value)}
                      disabled={placeOrder.isPending || isProcessingPayment}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        placeholder="Expiry Date (MM/YY)"
                        value={expiryDate}
                        onChange={e => setExpiryDate(formatExpiryDate(e.target.value))}
                        maxLength={5}
                        disabled={placeOrder.isPending || isProcessingPayment}
                      />
                      <Input
                        type="password"
                        placeholder="CVV"
                        value={cvv}
                        onChange={e => setCvv(e.target.value.replace(/\D/g, ""))}
                        maxLength={4}
                        disabled={placeOrder.isPending || isProcessingPayment}
                      />
                    </div>
                  </div>
                )}

                <Button
                  className="w-full relative font-semibold"
                  onClick={handleCheckout}
                  disabled={placeOrder.isPending || isProcessingPayment}
                >
                  {isProcessingPayment ? (
                    <>
                      <Spinner className="h-4 w-4 mr-2 inline animate-spin text-primary-foreground" />
                      Processing Payment...
                    </>
                  ) : placeOrder.isPending ? (
                    "Placing Order..."
                  ) : (
                    "Confirm Order"
                  )}
                </Button>
                <Button variant="ghost" className="w-full" onClick={() => setCheckoutMode(false)} disabled={placeOrder.isPending || isProcessingPayment}>Cancel</Button>
              </div>
            ) : (
              <Button className="w-full" onClick={() => setCheckoutMode(true)} disabled={items.length === 0}>
                Proceed to Checkout
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
