import { useState } from "react";
import { useAdminListCategories, useAdminCreateCategory, useAdminUpdateCategory, useAdminDeleteCategory, getAdminListCategoriesQueryKey } from "@workspace/api-client-react";
import { AdminLayout } from "@/components/admin-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Pencil, Trash2, X, Image } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

type CatForm = { name: string; description: string; imageUrl: string };
const emptyForm = (): CatForm => ({ name: "", description: "", imageUrl: "" });

export default function AdminCategories() {
  const { data: categories, isLoading } = useAdminListCategories();
  const createCategory = useAdminCreateCategory();
  const updateCategory = useAdminUpdateCategory();
  const deleteCategory = useAdminDeleteCategory();

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<CatForm>(emptyForm());

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getAdminListCategoriesQueryKey() });
  const setField = (k: keyof CatForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  const openCreate = () => { setForm(emptyForm()); setEditId(null); setShowForm(true); };
  const openEdit = (c: any) => { setForm({ name: c.name, description: c.description ?? "", imageUrl: c.imageUrl ?? "" }); setEditId(c.id); setShowForm(true); };

  const handleSubmit = () => {
    if (!form.name) { toast({ title: "Name required", variant: "destructive" }); return; }
    const data = { name: form.name, description: form.description || undefined, imageUrl: form.imageUrl || undefined };
    if (editId) {
      updateCategory.mutate(
        { id: editId, data },
        { onSuccess: () => { invalidate(); setShowForm(false); toast({ title: "Category updated" }); } }
      );
    } else {
      createCategory.mutate(
        { data },
        { onSuccess: () => { invalidate(); setShowForm(false); toast({ title: "Category created" }); } }
      );
    }
  };

  const handleDelete = (id: number) => {
    if (!confirm("Delete this category? Products will be uncategorized.")) return;
    deleteCategory.mutate({ id }, { onSuccess: () => { invalidate(); toast({ title: "Category deleted" }); } });
  };

  const catsList: any[] = Array.isArray(categories) ? categories : [];

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="font-serif text-3xl font-bold">Categories</h1>
            <p className="text-muted-foreground mt-1">{catsList.length} categories</p>
          </div>
          <Button onClick={openCreate}><Plus className="h-4 w-4 mr-2" />Add Category</Button>
        </div>

        {showForm && (
          <div className="bg-card border rounded-xl p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="font-semibold">{editId ? "Edit Category" : "New Category"}</h2>
              <button onClick={() => setShowForm(false)}><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Name *</Label>
                <Input value={form.name} onChange={setField("name")} placeholder="Category name" />
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea value={form.description} onChange={setField("description")} rows={2} />
              </div>
              <div className="space-y-2">
                <Label>Image URL</Label>
                <Input value={form.imageUrl} onChange={setField("imageUrl")} placeholder="https://..." />
              </div>
              <div className="flex gap-2">
                <Button onClick={handleSubmit} disabled={createCategory.isPending || updateCategory.isPending}>
                  {editId ? "Update" : "Create"} Category
                </Button>
                <Button variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
              </div>
            </div>
          </div>
        )}

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {isLoading ? (
            Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-32 bg-card animate-pulse rounded-xl" />)
          ) : catsList.map(c => (
            <div key={c.id} className="bg-card border rounded-xl overflow-hidden group hover:border-primary/50 transition-colors">
              <div className="relative aspect-video">
                {c.imageUrl ? (
                  <img src={c.imageUrl} alt={c.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-muted flex items-center justify-center">
                    <Image className="h-8 w-8 text-muted-foreground opacity-30" />
                  </div>
                )}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                  <Button variant="secondary" size="icon" onClick={() => openEdit(c)}><Pencil className="h-4 w-4" /></Button>
                  <Button variant="destructive" size="icon" onClick={() => handleDelete(c.id)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
              <div className="p-4">
                <h3 className="font-serif font-semibold">{c.name}</h3>
                {c.description && <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{c.description}</p>}
                <p className="text-xs text-muted-foreground mt-2">{c.productCount} products</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AdminLayout>
  );
}
