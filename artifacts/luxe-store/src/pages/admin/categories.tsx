import { useState } from "react";
import { useAdminListCategories, useAdminCreateCategory, useAdminUpdateCategory, useAdminDeleteCategory, getAdminListCategoriesQueryKey, customFetch } from "@workspace/api-client-react";
import { AdminLayout } from "@/components/admin-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Pencil, Trash2, X, Image, Upload } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/hooks/use-auth";

type CatForm = { name: string; description: string; imageUrl: string };
const emptyForm = (): CatForm => ({ name: "", description: "", imageUrl: "" });

function getImageSrc(url?: string | null): string {
  if (!url) return "";
  if (url.startsWith("http")) return url;
  if (url.startsWith("/uploads/")) {
    const baseUrl = import.meta.env.VITE_API_URL?.replace("/api", "") || "";
    return `${baseUrl}${url}`;
  }
  return url;
}

export default function AdminCategories() {
  const { token } = useAuth();
  const { data: categories, isLoading } = useAdminListCategories();
  const createCategory = useAdminCreateCategory();
  const updateCategory = useAdminUpdateCategory();
  const deleteCategory = useAdminDeleteCategory();

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<CatForm>(emptyForm());
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileUpload = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file type", description: "Please upload an image file", variant: "destructive" });
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await customFetch<{ url: string }>("/api/admin/upload", {
        method: "POST",
        body: formData,
        headers: {
          Authorization: `Bearer ${token}`,
        },
        credentials: "include",
      });

      setForm(f => ({ ...f, imageUrl: res.url }));
      toast({ title: "Image uploaded successfully" });
    } catch (err: any) {
      console.error(err);
      toast({
        title: "Upload failed",
        description: err.message || "Something went wrong while uploading the image.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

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
                <Label>Category Image</Label>
                {isUploading ? (
                  <div className="border border-dashed rounded-xl aspect-video flex flex-col items-center justify-center bg-muted/30 gap-2 animate-pulse">
                    <Spinner className="h-8 w-8 text-primary" />
                    <p className="text-sm text-muted-foreground font-medium">Uploading image...</p>
                  </div>
                ) : form.imageUrl ? (
                  <div className="relative aspect-video rounded-xl overflow-hidden border group bg-muted/40">
                    <img src={getImageSrc(form.imageUrl)} alt="Category preview" className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col items-center justify-center gap-2">
                      <p className="text-xs text-white/80 font-mono truncate max-w-[80%] mb-1">{form.imageUrl}</p>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => setForm(f => ({ ...f, imageUrl: "" }))}
                        className="shadow-lg hover:scale-105 transition-transform"
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Remove Image
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => document.getElementById("category-image-input")?.click()}
                    className={`border-2 border-dashed rounded-xl aspect-video flex flex-col items-center justify-center cursor-pointer transition-all duration-200 group ${
                      isDragging
                        ? "border-primary bg-primary/5 scale-[0.99]"
                        : "border-muted-foreground/20 hover:border-primary/50 hover:bg-muted/30"
                    }`}
                  >
                    <input
                      id="category-image-input"
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <div className="p-3 bg-muted rounded-full mb-3 text-muted-foreground group-hover:text-primary group-hover:scale-110 transition-all duration-200">
                      <Upload className="h-6 w-6" />
                    </div>
                    <p className="text-sm font-medium group-hover:text-primary transition-colors">Click to upload or drag & drop</p>
                    <p className="text-xs text-muted-foreground mt-1">PNG, JPG, WEBP up to 5MB</p>
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <Button onClick={handleSubmit} disabled={createCategory.isPending || updateCategory.isPending || isUploading}>
                  {editId ? "Update" : "Create"} Category
                </Button>
                <Button variant="ghost" onClick={() => setShowForm(false)} disabled={isUploading}>Cancel</Button>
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
                  <img src={getImageSrc(c.imageUrl)} alt={c.name} className="w-full h-full object-cover" />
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
