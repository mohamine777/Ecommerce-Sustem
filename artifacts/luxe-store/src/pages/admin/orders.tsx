import { useState } from "react";
import { useAdminListOrders, useAdminUpdateOrderStatus, getAdminListOrdersQueryKey } from "@workspace/api-client-react";
import { AdminLayout } from "@/components/admin-layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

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
  Pending: "bg-yellow-500/20 text-yellow-500",
  Processing: "bg-blue-500/20 text-blue-500",
  Shipped: "bg-purple-500/20 text-purple-500",
  Delivered: "bg-green-500/20 text-green-500",
  Cancelled: "bg-red-500/20 text-red-500",
};

const ORDER_STATUSES = ["Pending", "Processing", "Shipped", "Delivered", "Cancelled"];
const PAYMENT_STATUSES = ["Pending", "Paid", "Refunded"];

function OrderRow({ order }: { order: any }) {
  const [expanded, setExpanded] = useState(false);
  const [status, setStatus] = useState(order.status);
  const [paymentStatus, setPaymentStatus] = useState(order.paymentStatus);
  const updateOrder = useAdminUpdateOrderStatus();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleUpdate = () => {
    updateOrder.mutate(
      { id: order.id, data: { status, paymentStatus } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getAdminListOrdersQueryKey() });
          toast({ title: "Order updated" });
        },
        onError: () => toast({ title: "Error", variant: "destructive" }),
      }
    );
  };

  return (
    <div className="bg-card border rounded-xl overflow-hidden">
      <div
        className="flex flex-wrap gap-4 p-4 items-center cursor-pointer hover:bg-muted/20 transition-colors"
        onClick={() => setExpanded(v => !v)}
      >
        <div className="flex-1">
          <p className="font-semibold">Order #{order.id}</p>
          <p className="text-sm text-muted-foreground">{order.userName} — {order.userEmail}</p>
          <p className="text-xs text-muted-foreground">{new Date(order.createdAt).toLocaleDateString()}</p>
        </div>
        <Badge className={STATUS_COLORS[order.status] ?? ""}>{order.status}</Badge>
        <div className="text-right">
          <p className="font-bold">${order.total.toFixed(2)}</p>
          <p className="text-xs text-muted-foreground">{order.items?.length ?? order.itemCount} items</p>
        </div>
        {expanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
      </div>

      {expanded && (
        <div className="border-t p-4 space-y-4" onClick={e => e.stopPropagation()}>
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div><p className="text-muted-foreground">Shipping Address</p><p>{order.shippingAddress ?? "—"}</p></div>
            <div><p className="text-muted-foreground">Payment Method</p><p className="capitalize">{order.paymentMethod}</p></div>
          </div>

          {order.items?.length > 0 && (
            <div className="space-y-2 border-t pt-3">
              {order.items.map((item: any) => (
                <div key={item.id} className="flex gap-3 items-center text-sm">
                  {item.imageUrl && <img src={getImageSrc(item.imageUrl)} alt={item.name} className="w-8 h-8 rounded object-cover flex-shrink-0" />}
                  <span className="flex-1">{item.name}</span>
                  <span className="text-muted-foreground">{item.quantity}× ${item.price.toFixed(2)}</span>
                  <span className="font-medium">${(item.price * item.quantity).toFixed(2)}</span>
                </div>
              ))}
            </div>
          )}

          <div className="border-t pt-3 flex flex-wrap gap-3 items-center">
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {ORDER_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={paymentStatus} onValueChange={setPaymentStatus}>
              <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {PAYMENT_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button size="sm" onClick={handleUpdate} disabled={updateOrder.isPending}>Update Status</Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminOrders() {
  const { data: orders, isLoading } = useAdminListOrders();
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const ordersList: any[] = Array.isArray(orders) ? orders : [];
  const filtered = statusFilter === "all" ? ordersList : ordersList.filter(o => o.status === statusFilter);

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-serif text-3xl font-bold">Orders</h1>
          <p className="text-muted-foreground mt-1">{ordersList.length} total orders</p>
        </div>

        <div className="flex gap-2 flex-wrap">
          {["all", ...ORDER_STATUSES].map(s => (
            <Button
              key={s}
              variant={statusFilter === s ? "default" : "outline"}
              size="sm"
              onClick={() => setStatusFilter(s)}
            >
              {s === "all" ? "All" : s}
            </Button>
          ))}
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-20 bg-card animate-pulse rounded-xl" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">No orders found</div>
        ) : (
          <div className="space-y-3">
            {filtered.map(o => <OrderRow key={o.id} order={o} />)}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
