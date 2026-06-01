import { useGetWishlist, useRemoveFromWishlist, useAddToCart, getGetCartQueryKey, getGetWishlistQueryKey } from "@workspace/api-client-react";
import { ProductCard } from "@/components/product-card";
import { Button } from "@/components/ui/button";
import { Heart } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";

export default function Wishlist() {
  const { data, isLoading } = useGetWishlist();
  const removeFromWishlist = useRemoveFromWishlist();
  const addToCart = useAddToCart();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const items: any[] = Array.isArray(data) ? data : (data as any)?.items ?? [];

  const handleRemove = (productId: number) => {
    removeFromWishlist.mutate(
      { productId },
      { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetWishlistQueryKey() }) }
    );
  };

  const handleAddToCart = (productId: number) => {
    addToCart.mutate(
      { data: { productId, quantity: 1 } },
      {
        onSuccess: () => {
          toast({ title: "Added to cart" });
          queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() });
        },
        onError: () => toast({ title: "Error", variant: "destructive" }),
      }
    );
  };

  if (isLoading) {
    return <div className="container py-12"><div className="grid grid-cols-4 gap-6">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="animate-pulse aspect-[3/4] bg-card rounded-xl" />)}</div></div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container py-8">
        <div className="flex items-center gap-3 mb-8">
          <Heart className="h-6 w-6 text-primary" />
          <h1 className="font-serif text-4xl font-bold">Wishlist</h1>
          <span className="text-muted-foreground">({items.length})</span>
        </div>

        {items.length === 0 ? (
          <div className="text-center py-24">
            <Heart className="h-16 w-16 mx-auto text-muted-foreground mb-6 opacity-20" />
            <h2 className="font-serif text-3xl font-bold mb-4">Your wishlist is empty</h2>
            <p className="text-muted-foreground mb-8">Save items you love for later.</p>
            <Button onClick={() => setLocation("/products")}>Explore Collection</Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {items.map((item: any) => (
              <ProductCard
                key={item.id}
                product={item.product ?? item}
                onAddToCart={handleAddToCart}
                onAddToWishlist={() => handleRemove(item.productId ?? item.id)}
                isWishlisted={true}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
