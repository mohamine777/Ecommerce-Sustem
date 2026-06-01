import { useState } from "react";
import { useListProducts, useListCategories, useGetWishlist, useAddToCart, useAddToWishlist, useRemoveFromWishlist, getGetCartQueryKey, getGetWishlistQueryKey } from "@workspace/api-client-react";
import { ProductCard } from "@/components/product-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useSearch } from "wouter";

export default function Products() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const initialCategory = params.get("categoryId") ?? "";

  const [searchTerm, setSearchTerm] = useState("");
  const [category, setCategory] = useState(initialCategory);
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();

  const { data: categories } = useListCategories();
  const { data, isLoading } = useListProducts({
    search: searchTerm || undefined,
    categoryId: category ? parseInt(category) : undefined,
    sort: sort !== "newest" ? (sort as import("@workspace/api-client-react").ListProductsSort) : undefined,
    page,
    limit: 12,
  });
  const { data: wishlist } = useGetWishlist();

  const addToCart = useAddToCart();
  const addToWishlist = useAddToWishlist();
  const removeFromWishlist = useRemoveFromWishlist();

  const wishlistIds = new Set((wishlist as any)?.items?.map((i: any) => i.productId) || (wishlist as any)?.map?.((i: any) => i.productId) || []);

  const handleAddToCart = (productId: number) => {
    addToCart.mutate(
      { data: { productId, quantity: 1 } },
      {
        onSuccess: () => {
          toast({ title: "Added to cart" });
          queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() });
        },
        onError: () => toast({ title: "Error", description: "Could not add to cart", variant: "destructive" }),
      }
    );
  };

  const handleWishlist = (productId: number) => {
    if (!user) return;
    if (wishlistIds.has(productId)) {
      removeFromWishlist.mutate(
        { productId },
        { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetWishlistQueryKey() }) }
      );
    } else {
      addToWishlist.mutate(
        { data: { productId } },
        { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetWishlistQueryKey() }) }
      );
    }
  };

  const clearFilters = () => {
    setSearchTerm("");
    setCategory("");
    setSort("newest");
    setPage(1);
  };

  const hasFilters = searchTerm || category || sort !== "newest";

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b">
        <div className="container py-8">
          <h1 className="font-serif text-4xl font-bold mb-2">Collection</h1>
          <p className="text-muted-foreground">Discover our full range of premium products</p>
        </div>
      </div>

      <div className="container py-8">
        {/* Filter Bar */}
        <div className="flex flex-wrap gap-3 mb-8">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search products..."
              className="pl-9"
              value={searchTerm}
              onChange={e => { setSearchTerm(e.target.value); setPage(1); }}
            />
          </div>

          <Select value={category} onValueChange={v => { setCategory(v === "all" ? "" : v); setPage(1); }}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="All Categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories?.map(c => (
                <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={sort} onValueChange={v => { setSort(v); setPage(1); }}>
            <SelectTrigger className="w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest</SelectItem>
              <SelectItem value="price_asc">Price: Low to High</SelectItem>
              <SelectItem value="price_desc">Price: High to Low</SelectItem>
              <SelectItem value="popular">Most Popular</SelectItem>
            </SelectContent>
          </Select>

          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="h-4 w-4 mr-1" /> Clear
            </Button>
          )}
        </div>

        {/* Results info */}
        {data && (
          <p className="text-sm text-muted-foreground mb-6">
            Showing {data.products.length} of {data.total} products
          </p>
        )}

        {/* Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="rounded-lg bg-card animate-pulse aspect-[3/5]" />
            ))}
          </div>
        ) : data?.products.length === 0 ? (
          <div className="text-center py-24">
            <p className="text-2xl font-serif text-muted-foreground mb-4">No products found</p>
            <Button onClick={clearFilters}>Clear Filters</Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {data?.products.map(product => (
              <ProductCard
                key={product.id}
                product={product}
                onAddToCart={handleAddToCart}
                onAddToWishlist={() => handleWishlist(product.id)}
                isWishlisted={wishlistIds.has(product.id)}
              />
            ))}
          </div>
        )}

        {/* Pagination */}
        {data && data.totalPages > 1 && (
          <div className="flex justify-center gap-2 mt-12">
            <Button variant="outline" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Prev</Button>
            {Array.from({ length: data.totalPages }, (_, i) => i + 1).map(p => (
              <Button
                key={p}
                variant={p === page ? "default" : "outline"}
                size="sm"
                onClick={() => setPage(p)}
              >
                {p}
              </Button>
            ))}
            <Button variant="outline" disabled={page === data.totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div>
        )}
      </div>
    </div>
  );
}
