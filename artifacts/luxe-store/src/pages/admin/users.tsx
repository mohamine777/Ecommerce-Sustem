import { useState } from "react";
import * as XLSX from "xlsx";
import { useAdminListUsers, useAdminCreateUser, useAdminDeleteUser, getAdminListUsersQueryKey } from "@workspace/api-client-react";
import { AdminLayout } from "@/components/admin-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, X, User, Download } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export default function AdminUsers() {
  const { data: users, isLoading } = useAdminListUsers();
  const createUser = useAdminCreateUser();
  const deleteUser = useAdminDeleteUser();

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ fullName: "", email: "", role: "user" });
  const [search, setSearch] = useState("");
  const [createdPassword, setCreatedPassword] = useState<string | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getAdminListUsersQueryKey() });
  const setField = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSubmit = () => {
    if (!form.fullName || !form.email) { toast({ title: "All fields required", variant: "destructive" }); return; }
    createUser.mutate(
      { data: { fullName: form.fullName, email: form.email, role: form.role as any } },
      {
        onSuccess: (data: any) => {
          invalidate();
          setCreatedPassword(data.generatedPassword);
          setForm({ fullName: "", email: "", role: "user" });
          toast({ title: "User created" });
        },
        onError: (e: any) => toast({ title: e?.response?.data?.error ?? "Error", variant: "destructive" }),
      }
    );
  };

  const handleDelete = (id: number) => {
    if (!confirm("Delete this user?")) return;
    deleteUser.mutate({ id }, { onSuccess: () => { invalidate(); toast({ title: "User deleted" }); } });
  };

  const handleExportExcel = () => {
    const rows = usersList.map(u => ({
      ID: u.id,
      "Full Name": u.fullName,
      Email: u.email,
      Role: u.role,
      Orders: u.orderCount,
      "Total Spent": u.totalSpent,
      "Created At": new Date(u.createdAt).toLocaleDateString(),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Users");
    XLSX.writeFile(wb, "users.xlsx");
  };

  const usersList: any[] = Array.isArray(users) ? users : [];
  const filtered = usersList.filter(u => u.fullName.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase()));

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="font-serif text-3xl font-bold">Users</h1>
            <p className="text-muted-foreground mt-1">{usersList.length} registered users</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleExportExcel}><Download className="h-4 w-4 mr-2" />Export Excel</Button>
            <Button onClick={() => { setShowForm(true); setCreatedPassword(null); }}><Plus className="h-4 w-4 mr-2" />Add User</Button>
          </div>
        </div>

        <Input placeholder="Search users..." value={search} onChange={e => setSearch(e.target.value)} className="max-w-sm" />

        {showForm && (
          <div className="bg-card border rounded-xl p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="font-semibold">Create User</h2>
              <button onClick={() => setShowForm(false)}><X className="h-5 w-5" /></button>
            </div>
            {createdPassword ? (
              <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4">
                <p className="font-semibold text-green-500 mb-2">User created successfully</p>
                <p className="text-sm text-muted-foreground">Generated password: <code className="text-foreground font-mono">{createdPassword}</code></p>
                <p className="text-xs text-muted-foreground mt-1">Please share this securely. The user will be prompted to change it on login.</p>
                <Button className="mt-3" onClick={() => { setShowForm(false); setCreatedPassword(null); }}>Done</Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Full Name</Label>
                    <Input value={form.fullName} onChange={setField("fullName")} placeholder="Jane Doe" />
                  </div>
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input value={form.email} onChange={setField("email")} placeholder="jane@example.com" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Role</Label>
                  <Select value={form.role} onValueChange={v => setForm(f => ({ ...f, role: v }))}>
                    <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="user">User</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex gap-2">
                  <Button onClick={handleSubmit} disabled={createUser.isPending}>Create User</Button>
                  <Button variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="bg-card border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/30">
                <tr>
                  <th className="text-left p-4">User</th>
                  <th className="text-left p-4">Role</th>
                  <th className="text-right p-4">Orders</th>
                  <th className="text-right p-4">Spent</th>
                  <th className="text-right p-4">Joined</th>
                  <th className="text-right p-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="border-b"><td colSpan={6} className="p-4"><div className="h-6 bg-muted animate-pulse rounded" /></td></tr>
                  ))
                ) : filtered.map(u => (
                  <tr key={u.id} className="border-b hover:bg-muted/20">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                          <User className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium">{u.fullName}</p>
                          <p className="text-muted-foreground text-xs">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4"><Badge variant={u.role === "admin" ? "default" : "secondary"}>{u.role}</Badge></td>
                    <td className="p-4 text-right">{u.orderCount}</td>
                    <td className="p-4 text-right">${u.totalSpent.toFixed(2)}</td>
                    <td className="p-4 text-right text-muted-foreground">{new Date(u.createdAt).toLocaleDateString()}</td>
                    <td className="p-4 text-right">
                      <Button variant="ghost" size="icon" className="text-destructive" onClick={() => handleDelete(u.id)}><Trash2 className="h-4 w-4" /></Button>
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
