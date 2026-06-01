import { useState } from "react";
import { useLocation } from "wouter";
import { useGetCart, useUpdateCartItem, useRemoveCartItem, useClearCart, usePlaceOrder, useValidateCoupon, getGetCartQueryKey, useListOrders } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Trash2, ShoppingBag, Tag, Minus, Plus } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function Cart() {
  const { data: cart, isLoading } = useGetCart();
  const updateItem = useUpdateCartItem();
  const removeItem = useRemoveCartItem();
  const clearCart = useClearCart();
  const placeOrder = usePlaceOrder();
  const validateCoupon = useValidateCoupon();

  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountPercent: number } | null>(null);
  const [shippingAddress, setShippingAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card">("cash");
  const [checkoutMode, setCheckoutMode] = useState(false);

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

  const handleCheckout = () => {
    if (!shippingAddress.trim()) {
      toast({ title: "Please enter a shipping address", variant: "destructive" }); return;
    }
    placeOrder.mutate(
      { data: { shippingAddress, paymentMethod, couponCode: appliedCoupon?.code } },
      {
        onSuccess: (order: any) => {
          queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() });
          toast({ title: "Order placed!", description: `Order #${order.id} confirmed.` });
          setLocation("/orders");
        },
        onError: () => toast({ title: "Could not place order", variant: "destructive" }),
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
                    <img src={item.imageUrl} alt={item.name} className="object-cover w-full h-full" />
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
                />
                <Select value={paymentMethod} onValueChange={v => setPaymentMethod(v as any)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash on Delivery</SelectItem>
                    <SelectItem value="card">Card</SelectItem>
                  </SelectContent>
                </Select>
                <Button className="w-full" onClick={handleCheckout} disabled={placeOrder.isPending}>
                  {placeOrder.isPending ? "Placing Order..." : "Confirm Order"}
                </Button>
                <Button variant="ghost" className="w-full" onClick={() => setCheckoutMode(false)}>Cancel</Button>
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
