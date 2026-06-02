import { useAdminGetStats, useAdminGetMonthlyRevenue, useAdminGetTopProducts, useAdminGetRecentOrders } from "@workspace/api-client-react";
import { AdminLayout } from "@/components/admin-layout";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Package, Users, ShoppingCart, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";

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

export default function AdminDashboard() {
  const { data: stats } = useAdminGetStats();
  const { data: monthly } = useAdminGetMonthlyRevenue();
  const { data: topProducts } = useAdminGetTopProducts();
  const { data: recentOrders } = useAdminGetRecentOrders();

  const statCards = [
    { label: "Total Products", value: stats?.totalProducts ?? 0, icon: Package, color: "text-blue-400" },
    { label: "Total Users", value: stats?.totalUsers ?? 0, icon: Users, color: "text-green-400" },
    { label: "Total Orders", value: stats?.totalOrders ?? 0, icon: ShoppingCart, color: "text-purple-400" },
    { label: "Total Revenue", value: `$${(stats?.totalRevenue ?? 0).toFixed(2)}`, icon: TrendingUp, color: "text-primary" },
  ];

  return (
    <AdminLayout>
      <div className="space-y-8">
        <div>
          <h1 className="font-serif text-3xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground mt-1">Welcome to the Luxe admin panel</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map(card => (
            <div key={card.label} className="bg-card border rounded-xl p-5">
              <div className="flex justify-between items-start mb-3">
                <p className="text-sm text-muted-foreground">{card.label}</p>
                <card.icon className={`h-5 w-5 ${card.color}`} />
              </div>
              <p className="font-serif text-2xl font-bold">{card.value}</p>
            </div>
          ))}
        </div>

        {/* Revenue chart */}
        <div className="bg-card border rounded-xl p-6">
          <h2 className="font-serif text-xl font-bold mb-6">Monthly Revenue</h2>
          {monthly && monthly.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={monthly as any[]} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} tickFormatter={v => `$${v}`} />
                <Tooltip
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                  formatter={(v: any) => [`$${Number(v).toFixed(2)}`, "Revenue"]}
                />
                <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-48 flex items-center justify-center text-muted-foreground">No revenue data yet</div>
          )}
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Top Products */}
          <div className="bg-card border rounded-xl p-6">
            <h2 className="font-serif text-xl font-bold mb-4">Top Products</h2>
            {(topProducts as any[])?.length ? (
              <div className="space-y-3">
                {(topProducts as any[]).map((p: any, i: number) => (
                  <div key={p.id} className="flex items-center gap-3">
                    <span className="text-2xl font-bold text-primary/40 w-6">#{i + 1}</span>
                    {p.imageUrl && <img src={getImageSrc(p.imageUrl)} alt={p.name} className="w-10 h-10 rounded object-cover" />}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{p.name}</p>
                      <p className="text-xs text-muted-foreground">{p.totalSold} sold</p>
                    </div>
                    <p className="font-medium text-sm">${p.revenue.toFixed(2)}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-center py-8">No sales data yet</p>
            )}
          </div>

          {/* Recent Orders */}
          <div className="bg-card border rounded-xl p-6">
            <h2 className="font-serif text-xl font-bold mb-4">Recent Orders</h2>
            {(recentOrders as any[])?.length ? (
              <div className="space-y-3">
                {(recentOrders as any[]).slice(0, 5).map((o: any) => (
                  <div key={o.id} className="flex items-center gap-3">
                    <div className="flex-1">
                      <p className="text-sm font-medium">#{o.id} — {o.userName}</p>
                      <p className="text-xs text-muted-foreground">{new Date(o.createdAt).toLocaleDateString()}</p>
                    </div>
                    <Badge className={STATUS_COLORS[o.status] ?? ""}>{o.status}</Badge>
                    <p className="text-sm font-bold">${o.total.toFixed(2)}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-center py-8">No orders yet</p>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
