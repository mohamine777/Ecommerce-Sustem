import { useState } from "react";
import { useRoute, useLocation } from "wouter";
import { useGetProduct, useAddToCart, useAddToWishlist, useRemoveFromWishlist, useCreateReview, useGetWishlist, getGetCartQueryKey, getGetWishlistQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { ShoppingBag, Heart, Star, ArrowLeft, Package } from "lucide-react";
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

function StarRating({ value, onChange }: { value: number; onChange?: (v: number) => void }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map(s => (
        <Star
          key={s}
          className={`h-5 w-5 ${s <= value ? "fill-primary text-primary" : "text-muted-foreground"} ${onChange ? "cursor-pointer" : ""}`}
          onClick={() => onChange?.(s)}
        />
      ))}
    </div>
  );
}

export default function ProductDetail() {
  const [, params] = useRoute("/products/:id");
  const [, setLocation] = useLocation();
  const id = params?.id ? parseInt(params.id) : 0;

  const { data: product, isLoading } = useGetProduct(id);
  const { data: wishlist } = useGetWishlist();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [qty, setQty] = useState(1);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [showReviewForm, setShowReviewForm] = useState(false);

  const addToCart = useAddToCart();
  const addToWishlist = useAddToWishlist();
  const removeFromWishlist = useRemoveFromWishlist();
  const createReview = useCreateReview();

  const wishlistIds = new Set((wishlist as any)?.items?.map((i: any) => i.productId) || (wishlist as any)?.map?.((i: any) => i.productId) || []);
  const isWishlisted = wishlistIds.has(id);

  const handleAddToCart = () => {
    if (!user) { setLocation("/login"); return; }
    addToCart.mutate(
      { data: { productId: id, quantity: qty } },
      {
        onSuccess: () => {
          toast({ title: "Added to cart" });
          queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() });
        },
        onError: () => toast({ title: "Error", description: "Could not add to cart", variant: "destructive" }),
      }
    );
  };

  const handleWishlist = () => {
    if (!user) { setLocation("/login"); return; }
    if (isWishlisted) {
      removeFromWishlist.mutate(
        { productId: id },
        { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetWishlistQueryKey() }) }
      );
    } else {
      addToWishlist.mutate(
        { data: { productId: id } },
        { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetWishlistQueryKey() }) }
      );
    }
  };

  const handleReviewSubmit = () => {
    createReview.mutate(
      { data: { productId: id, rating, comment: comment || undefined } },
      {
        onSuccess: () => {
          toast({ title: "Review submitted" });
          setComment("");
          setRating(5);
          setShowReviewForm(false);
          queryClient.invalidateQueries({ queryKey: ["getProduct", id] });
        },
        onError: () => toast({ title: "Error", description: "Could not submit review", variant: "destructive" }),
      }
    );
  };

  if (isLoading) {
    return (
      <div className="container py-12">
        <div className="grid md:grid-cols-2 gap-12">
          <div className="aspect-square rounded-2xl bg-card animate-pulse" />
          <div className="space-y-4">
            <div className="h-8 bg-card animate-pulse rounded" />
            <div className="h-6 bg-card animate-pulse rounded w-1/2" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="container py-24 text-center">
        <p className="text-2xl font-serif text-muted-foreground">Product not found</p>
        <Button className="mt-4" onClick={() => setLocation("/products")}>Back to Collection</Button>
      </div>
    );
  }

  const reviews = (product as any).reviews ?? [];
  const avgRating = reviews.length > 0 ? reviews.reduce((a: number, r: any) => a + r.rating, 0) / reviews.length : null;
  const userHasReviewed = user && reviews.some((r: any) => r.userId === user.id);

  return (
    <div className="min-h-screen bg-background">
      <div className="container py-8">
        <Button variant="ghost" className="mb-6" onClick={() => setLocation("/products")}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Collection
        </Button>

        <div className="grid md:grid-cols-2 gap-12">
          {/* Image */}
          <div className="relative aspect-square rounded-2xl overflow-hidden bg-card">
            {product.imageUrl ? (
              <img src={getImageSrc(product.imageUrl)} alt={product.name} className="object-cover w-full h-full" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                <Package className="h-24 w-24 opacity-20" />
              </div>
            )}
            {product.originalPrice && (
              <Badge className="absolute top-4 left-4 bg-destructive text-destructive-foreground">Sale</Badge>
            )}
          </div>

          {/* Info */}
          <div className="flex flex-col gap-6">
            {product.categoryName && (
              <p className="text-sm uppercase tracking-widest text-primary font-medium">{product.categoryName}</p>
            )}
            <h1 className="font-serif text-4xl font-bold">{product.name}</h1>

            {avgRating !== null && (
              <div className="flex items-center gap-2">
                <StarRating value={Math.round(avgRating)} />
                <span className="text-sm text-muted-foreground">({reviews.length} reviews)</span>
              </div>
            )}

            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-bold">${product.price.toFixed(2)}</span>
              {product.originalPrice && (
                <span className="text-lg text-muted-foreground line-through">${product.originalPrice.toFixed(2)}</span>
              )}
            </div>

            {product.description && (
              <p className="text-muted-foreground leading-relaxed">{product.description}</p>
            )}

            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Package className="h-4 w-4" />
              {product.stock > 0 ? (
                <span className="text-green-500">{product.stock} in stock</span>
              ) : (
                <span className="text-destructive">Out of stock</span>
              )}
            </div>

            {/* Quantity + Actions */}
            <div className="flex items-center gap-3">
              <div className="flex items-center border rounded-full overflow-hidden">
                <button
                  className="px-4 py-2 hover:bg-muted transition-colors"
                  onClick={() => setQty(q => Math.max(1, q - 1))}
                >-</button>
                <span className="px-4 py-2 min-w-[2.5rem] text-center">{qty}</span>
                <button
                  className="px-4 py-2 hover:bg-muted transition-colors"
                  onClick={() => setQty(q => Math.min(product.stock, q + 1))}
                >+</button>
              </div>

              <Button
                size="lg"
                className="flex-1 rounded-full"
                disabled={product.stock === 0}
                onClick={handleAddToCart}
              >
                <ShoppingBag className="h-4 w-4 mr-2" />
                {product.stock === 0 ? "Out of Stock" : "Add to Cart"}
              </Button>

              <Button
                variant="outline"
                size="icon"
                className="rounded-full h-12 w-12"
                onClick={handleWishlist}
              >
                <Heart className={`h-5 w-5 ${isWishlisted ? "fill-primary text-primary" : ""}`} />
              </Button>
            </div>
          </div>
        </div>

        {/* Reviews */}
        <div className="mt-16 border-t pt-12">
          <div className="flex justify-between items-center mb-8">
            <h2 className="font-serif text-2xl font-bold">Customer Reviews</h2>
            {user && !userHasReviewed && (
              <Button onClick={() => setShowReviewForm(v => !v)}>
                {showReviewForm ? "Cancel" : "Write a Review"}
              </Button>
            )}
          </div>

          {showReviewForm && (
            <div className="bg-card p-6 rounded-xl mb-8 border">
              <h3 className="font-semibold mb-4">Your Review</h3>
              <div className="mb-4">
                <p className="text-sm text-muted-foreground mb-2">Rating</p>
                <StarRating value={rating} onChange={setRating} />
              </div>
              <Textarea
                placeholder="Share your experience..."
                value={comment}
                onChange={e => setComment(e.target.value)}
                rows={4}
                className="mb-4"
              />
              <Button onClick={handleReviewSubmit} disabled={createReview.isPending}>
                {createReview.isPending ? "Submitting..." : "Submit Review"}
              </Button>
            </div>
          )}

          {reviews.length === 0 ? (
            <p className="text-muted-foreground text-center py-12">No reviews yet. Be the first to review!</p>
          ) : (
            <div className="space-y-6">
              {reviews.map((review: any) => (
                <div key={review.id} className="border-b pb-6">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <p className="font-semibold">{review.userName}</p>
                      <StarRating value={review.rating} />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {new Date(review.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  {review.comment && <p className="text-muted-foreground mt-2">{review.comment}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
