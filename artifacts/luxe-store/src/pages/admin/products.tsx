import { useRef, useState } from "react";
import * as XLSX from "xlsx";
import { useAdminListProducts, useAdminCreateProduct, useAdminUpdateProduct, useAdminDeleteProduct, useAdminListCategories, getAdminListProductsQueryKey } from "@workspace/api-client-react";
import { AdminLayout } from "@/components/admin-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Plus, Pencil, Trash2, X, Package, Download } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";

function getImageSrc(url?: string | null): string {
  if (!url) return "";
  if (url.startsWith("http")) return url;
  if (url.startsWith("/uploads/")) {
    const baseUrl = import.meta.env.VITE_API_URL?.replace("/api", "") || "";
    return `${baseUrl}${url}`;
  }
  return url;
}

type ProductForm = {
  name: string; description: string; price: string; originalPrice: string;
  stock: string; imageUrl: string; categoryId: string; isFeatured: boolean;
};

const emptyForm = (): ProductForm => ({ name: "", description: "", price: "", originalPrice: "", stock: "0", imageUrl: "", categoryId: "", isFeatured: false });

export default function AdminProducts() {
  const { token } = useAuth();
  const { data: products, isLoading } = useAdminListProducts();
  const { data: categories } = useAdminListCategories();
  const createProduct = useAdminCreateProduct();
  const updateProduct = useAdminUpdateProduct();
  const deleteProduct = useAdminDeleteProduct();

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyForm());
  const [search, setSearch] = useState("");
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getAdminListProductsQueryKey() });

  const setField = (k: keyof ProductForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  const openCreate = () => { setForm(emptyForm()); setEditId(null); setPreviewUrl(null); setShowForm(true); };
  const openEdit = (p: any) => {
    setForm({
      name: p.name, description: p.description ?? "", price: String(p.price),
      originalPrice: p.originalPrice ? String(p.originalPrice) : "",
      stock: String(p.stock), imageUrl: p.imageUrl ?? "", categoryId: p.categoryId ? String(p.categoryId) : "", isFeatured: p.isFeatured,
    });
    setPreviewUrl(null);
    setEditId(p.id); setShowForm(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPreviewUrl(URL.createObjectURL(file));
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/upload", { 
        method: "POST", 
        body: formData,
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (!res.ok) throw new Error("Upload failed");
      const { url } = await res.json() as { url: string };
      setForm(f => ({ ...f, imageUrl: url }));
    } catch {
      toast({ title: "Image upload failed", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = () => {
    if (!form.name || !form.price || !form.stock) {
      toast({ title: "Name, price, stock required", variant: "destructive" }); return;
    }
    const data = {
      name: form.name, description: form.description || undefined,
      price: parseFloat(form.price), originalPrice: form.originalPrice ? parseFloat(form.originalPrice) : undefined,
      stock: parseInt(form.stock), imageUrl: form.imageUrl || undefined,
      categoryId: form.categoryId ? parseInt(form.categoryId) : undefined, isFeatured: form.isFeatured,
    };
    if (editId) {
      updateProduct.mutate(
        { id: editId, data },
        { onSuccess: () => { invalidate(); setShowForm(false); toast({ title: "Product updated" }); }, onError: () => toast({ title: "Error", variant: "destructive" }) }
      );
    } else {
      createProduct.mutate(
        { data },
        { onSuccess: () => { invalidate(); setShowForm(false); toast({ title: "Product created" }); }, onError: () => toast({ title: "Error", variant: "destructive" }) }
      );
    }
  };

  const handleDelete = (id: number) => {
    if (!confirm("Delete this product?")) return;
    deleteProduct.mutate({ id }, { onSuccess: () => { invalidate(); toast({ title: "Product deleted" }); } });
  };

  const handleExportExcel = () => {
    const rows = filtered.map(p => ({
      ID: p.id,
      Name: p.name,
      Category: p.categoryName ?? "",
      Price: p.price,
      "Original Price": p.originalPrice ?? "",
      Stock: p.stock,
      Featured: p.isFeatured ? "Yes" : "No",
      "Created At": new Date(p.createdAt).toLocaleDateString(),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Products");
    XLSX.writeFile(wb, "products.xlsx");
  };

  const productsList: any[] = Array.isArray(products) ? products : [];
  const filtered = productsList.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="font-serif text-3xl font-bold">Products</h1>
            <p className="text-muted-foreground mt-1">{productsList.length} products total</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleExportExcel}><Download className="h-4 w-4 mr-2" />Export Excel</Button>
            <Button onClick={openCreate}><Plus className="h-4 w-4 mr-2" />Add Product</Button>
          </div>
        </div>

        <Input placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} className="max-w-sm" />

        {/* Form */}
        {showForm && (
          <div className="bg-card border rounded-xl p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="font-semibold">{editId ? "Edit Product" : "New Product"}</h2>
              <button onClick={() => setShowForm(false)}><X className="h-5 w-5" /></button>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2 sm:col-span-2">
                <Label>Name *</Label>
                <Input value={form.name} onChange={setField("name")} placeholder="Product name" />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>Description</Label>
                <Textarea value={form.description} onChange={setField("description")} rows={3} />
              </div>
              <div className="space-y-2">
                <Label>Price *</Label>
                <Input type="number" value={form.price} onChange={setField("price")} placeholder="0.00" />
              </div>
              <div className="space-y-2">
                <Label>Original Price (for sale badge)</Label>
                <Input type="number" value={form.originalPrice} onChange={setField("originalPrice")} placeholder="0.00" />
              </div>
              <div className="space-y-2">
                <Label>Stock *</Label>
                <Input type="number" value={form.stock} onChange={setField("stock")} />
              </div>
              <div className="space-y-2">
                <Label>Category</Label>
                <Select value={form.categoryId} onValueChange={v => setForm(f => ({ ...f, categoryId: v === "none" ? "" : v }))}>
                  <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {(categories as any[])?.map((c: any) => (
                      <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>Product Image</Label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <div className="flex items-center gap-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                  >
                    {uploading ? "Uploading…" : "Choose Image"}
                  </Button>
                  {(previewUrl || form.imageUrl) && (
                    <img
                      src={previewUrl ?? form.imageUrl}
                      alt="Preview"
                      className="w-16 h-16 rounded object-cover border"
                    />
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" id="featured" checked={form.isFeatured} onChange={e => setForm(f => ({ ...f, isFeatured: e.target.checked }))} />
                <Label htmlFor="featured">Featured product</Label>
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <Button onClick={handleSubmit} disabled={uploading || createProduct.isPending || updateProduct.isPending}>
                {editId ? "Update" : "Create"} Product
              </Button>
              <Button variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="bg-card border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/30">
                <tr>
                  <th className="text-left p-4">Product</th>
                  <th className="text-left p-4">Category</th>
                  <th className="text-right p-4">Price</th>
                  <th className="text-right p-4">Stock</th>
                  <th className="text-right p-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="border-b">
                      <td colSpan={5} className="p-4"><div className="h-6 bg-muted animate-pulse rounded" /></td>
                    </tr>
                  ))
                ) : filtered.map(p => (
                  <tr key={p.id} className="border-b hover:bg-muted/20 transition-colors">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        {p.imageUrl ? (
                          <img src={getImageSrc(p.imageUrl)} alt={p.name} className="w-10 h-10 rounded object-cover" />
                        ) : (
                          <div className="w-10 h-10 bg-muted rounded flex items-center justify-center"><Package className="h-4 w-4 text-muted-foreground" /></div>
                        )}
                        <div>
                          <p className="font-medium">{p.name}</p>
                          {p.isFeatured && <Badge className="text-xs">Featured</Badge>}
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-muted-foreground">{p.categoryName ?? "—"}</td>
                    <td className="p-4 text-right">
                      <p>${p.price.toFixed(2)}</p>
                      {p.originalPrice && <p className="text-xs text-muted-foreground line-through">${p.originalPrice.toFixed(2)}</p>}
                    </td>
                    <td className="p-4 text-right">
                      <span className={p.stock === 0 ? "text-destructive" : p.stock < 10 ? "text-yellow-500" : "text-green-500"}>
                        {p.stock}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(p)}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" className="text-destructive" onClick={() => handleDelete(p.id)}><Trash2 className="h-4 w-4" /></Button>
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
