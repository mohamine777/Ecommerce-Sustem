import { useState } from "react";
import { useAdminListCoupons, useAdminCreateCoupon, useAdminUpdateCoupon, useAdminDeleteCoupon, getAdminListCouponsQueryKey } from "@workspace/api-client-react";
import { AdminLayout } from "@/components/admin-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, X, Tag, ToggleLeft, ToggleRight } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

type CouponForm = { code: string; discountPercent: string; maxUses: string; expiresAt: string; isActive: boolean };
const emptyForm = (): CouponForm => ({ code: "", discountPercent: "10", maxUses: "100", expiresAt: "", isActive: true });

export default function AdminCoupons() {
  const { data: coupons, isLoading } = useAdminListCoupons();
  const createCoupon = useAdminCreateCoupon();
  const updateCoupon = useAdminUpdateCoupon();
  const deleteCoupon = useAdminDeleteCoupon();

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<CouponForm>(emptyForm());

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getAdminListCouponsQueryKey() });
  const setField = (k: keyof CouponForm) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSubmit = () => {
    if (!form.code || !form.discountPercent) { toast({ title: "Code and discount required", variant: "destructive" }); return; }
    createCoupon.mutate(
      {
        data: {
          code: form.code, discountPercent: parseInt(form.discountPercent),
          maxUses: parseInt(form.maxUses) || 100,
          expiresAt: form.expiresAt || undefined, isActive: form.isActive,
        }
      },
      {
        onSuccess: () => { invalidate(); setShowForm(false); setForm(emptyForm()); toast({ title: "Coupon created" }); },
        onError: (e: any) => toast({ title: e?.response?.data?.error ?? "Error", variant: "destructive" }),
      }
    );
  };

  const handleToggle = (coupon: any) => {
    updateCoupon.mutate(
      { id: coupon.id, data: { isActive: !coupon.isActive } },
      { onSuccess: () => { invalidate(); toast({ title: coupon.isActive ? "Coupon disabled" : "Coupon enabled" }); } }
    );
  };

  const handleDelete = (id: number) => {
    if (!confirm("Delete this coupon?")) return;
    deleteCoupon.mutate({ id }, { onSuccess: () => { invalidate(); toast({ title: "Coupon deleted" }); } });
  };

  const couponsList: any[] = Array.isArray(coupons) ? coupons : [];

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="font-serif text-3xl font-bold">Coupons</h1>
            <p className="text-muted-foreground mt-1">{couponsList.length} coupons</p>
          </div>
          <Button onClick={() => setShowForm(true)}><Plus className="h-4 w-4 mr-2" />Create Coupon</Button>
        </div>

        {showForm && (
          <div className="bg-card border rounded-xl p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="font-semibold">New Coupon</h2>
              <button onClick={() => setShowForm(false)}><X className="h-5 w-5" /></button>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Code *</Label>
                <Input value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="SAVE20" />
              </div>
              <div className="space-y-2">
                <Label>Discount %</Label>
                <Input type="number" value={form.discountPercent} onChange={setField("discountPercent")} min="1" max="100" />
              </div>
              <div className="space-y-2">
                <Label>Max Uses</Label>
                <Input type="number" value={form.maxUses} onChange={setField("maxUses")} />
              </div>
              <div className="space-y-2">
                <Label>Expires At (optional)</Label>
                <Input type="date" value={form.expiresAt} onChange={setField("expiresAt")} />
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" id="active" checked={form.isActive} onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))} />
                <Label htmlFor="active">Active</Label>
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <Button onClick={handleSubmit} disabled={createCoupon.isPending}>Create Coupon</Button>
              <Button variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
            </div>
          </div>
        )}

        <div className="bg-card border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/30">
                <tr>
                  <th className="text-left p-4">Code</th>
                  <th className="text-right p-4">Discount</th>
                  <th className="text-right p-4">Uses</th>
                  <th className="text-left p-4">Expires</th>
                  <th className="text-left p-4">Status</th>
                  <th className="text-right p-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <tr key={i} className="border-b"><td colSpan={6} className="p-4"><div className="h-6 bg-muted animate-pulse rounded" /></td></tr>
                  ))
                ) : couponsList.map(c => (
                  <tr key={c.id} className="border-b hover:bg-muted/20">
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <Tag className="h-4 w-4 text-primary" />
                        <code className="font-mono font-bold">{c.code}</code>
                      </div>
                    </td>
                    <td className="p-4 text-right font-medium">{c.discountPercent}%</td>
                    <td className="p-4 text-right text-muted-foreground">{c.usedCount}/{c.maxUses}</td>
                    <td className="p-4 text-muted-foreground">{c.expiresAt ? new Date(c.expiresAt).toLocaleDateString() : "Never"}</td>
                    <td className="p-4">
                      <Badge className={c.isActive ? "bg-green-500/20 text-green-500" : "bg-muted text-muted-foreground"}>
                        {c.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="icon" onClick={() => handleToggle(c)}>
                          {c.isActive ? <ToggleRight className="h-4 w-4 text-green-500" /> : <ToggleLeft className="h-4 w-4 text-muted-foreground" />}
                        </Button>
                        <Button variant="ghost" size="icon" className="text-destructive" onClick={() => handleDelete(c.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
