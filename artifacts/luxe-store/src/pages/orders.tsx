import { useState } from "react";
import { useListOrders, useGetOrder } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Package, ChevronDown, ChevronUp } from "lucide-react";
import { useLocation } from "wouter";

function getImageSrc(url?: string | null): string {
  if (!url) return "";
  if (url.startsWith("http")) return url;
  if (url.startsWith("/uploads/")) {
    const baseUrl = import.meta.env.VITE_API_URL?.replace("/api", "") || "";
    return `${baseUrl}${url}`;
  }
  return url;
}

const STATUS_COLORS: Record<string, string> = {
  Pending: "bg-yellow-500/20 text-yellow-500 border-yellow-500/30",
  Processing: "bg-blue-500/20 text-blue-500 border-blue-500/30",
  Shipped: "bg-purple-500/20 text-purple-500 border-purple-500/30",
  Delivered: "bg-green-500/20 text-green-500 border-green-500/30",
  Cancelled: "bg-red-500/20 text-red-500 border-red-500/30",
};

function OrderRow({ order }: { order: any }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="bg-card border rounded-xl overflow-hidden">
      <div
        className="flex flex-wrap gap-4 p-4 items-center cursor-pointer hover:bg-muted/30 transition-colors"
        onClick={() => setExpanded(v => !v)}
      >
        <div className="flex-1">
          <p className="font-semibold">Order #{order.id}</p>
          <p className="text-sm text-muted-foreground">{new Date(order.createdAt).toLocaleDateString()}</p>
        </div>
        <Badge className={STATUS_COLORS[order.status] ?? ""}>{order.status}</Badge>
        <div className="text-right">
          <p className="font-bold">${order.total.toFixed(2)}</p>
          <p className="text-sm text-muted-foreground">{order.items?.length ?? 0} items</p>
        </div>
        {expanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
      </div>

      {expanded && (
        <div className="border-t p-4 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">Payment</p>
              <p className="capitalize">{order.paymentMethod} — <span className={order.paymentStatus === "Paid" ? "text-green-500" : "text-yellow-500"}>{order.paymentStatus}</span></p>
            </div>
            <div>
              <p className="text-muted-foreground">Shipping to</p>
              <p>{order.shippingAddress ?? "—"}</p>
            </div>
            {order.couponCode && (
              <div>
                <p className="text-muted-foreground">Coupon</p>
                <p className="text-green-500">{order.couponCode} (saved ${order.discount.toFixed(2)})</p>
              </div>
            )}
          </div>

          <div className="space-y-2">
            {order.items?.map((item: any) => (
              <div key={item.id} className="flex gap-3 items-center">
                {item.imageUrl && (
                  <img src={getImageSrc(item.imageUrl)} alt={item.name} className="w-10 h-10 rounded object-cover" />
                )}
                <div className="flex-1">
                  <p className="text-sm font-medium">{item.name}</p>
                  <p className="text-xs text-muted-foreground">{item.quantity}× ${item.price.toFixed(2)}</p>
                </div>
                <p className="text-sm font-medium">${(item.price * item.quantity).toFixed(2)}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Orders() {
  const { data: orders, isLoading } = useListOrders();
  const [, setLocation] = useLocation();

  if (isLoading) {
    return <div className="container py-12"><div className="space-y-4">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-20 bg-card animate-pulse rounded-xl" />)}</div></div>;
  }

  const ordersList: any[] = Array.isArray(orders) ? orders : [];

  return (
    <div className="min-h-screen bg-background">
      <div className="container py-8">
        <div className="flex items-center gap-3 mb-8">
          <Package className="h-6 w-6 text-primary" />
          <h1 className="font-serif text-4xl font-bold">My Orders</h1>
        </div>

        {ordersList.length === 0 ? (
          <div className="text-center py-24">
            <Package className="h-16 w-16 mx-auto text-muted-foreground mb-6 opacity-20" />
            <h2 className="font-serif text-3xl font-bold mb-4">No orders yet</h2>
            <Button onClick={() => setLocation("/products")}>Start Shopping</Button>
          </div>
        ) : (
          <div className="space-y-4">
            {ordersList.map(order => <OrderRow key={order.id} order={order} />)}
          </div>
        )}
      </div>
    </div>
  );
}
