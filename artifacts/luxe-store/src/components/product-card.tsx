import { Link } from "wouter";
import { Heart, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Product } from "@workspace/api-client-react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";

function getImageSrc(url?: string | null): string {
  if (!url) return "";
  if (url.startsWith("http")) return url;
  if (url.startsWith("/uploads/")) {
    const baseUrl = import.meta.env.VITE_API_URL?.replace("/api", "") || "";
    return `${baseUrl}${url}`;
  }
  return url;
}

interface ProductCardProps {
  product: Product;
  onAddToCart?: (productId: number) => void;
  onAddToWishlist?: (productId: number) => void;
  isWishlisted?: boolean;
}

export function ProductCard({ product, onAddToCart, onAddToWishlist, isWishlisted }: ProductCardProps) {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      setLocation("/login");
      return;
    }
    onAddToCart?.(product.id);
  };

  const handleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      setLocation("/login");
      return;
    }
    onAddToWishlist?.(product.id);
  };

  return (
    <Link href={`/products/${product.id}`}>
      <div className="group relative flex flex-col gap-4 bg-card rounded-lg overflow-hidden border transition-all hover:shadow-lg hover:-translate-y-1 hover:border-primary/50 cursor-pointer h-full">
        <div className="relative aspect-[3/4] overflow-hidden bg-muted">
          {product.imageUrl ? (
            <img
              src={getImageSrc(product.imageUrl)}
              alt={product.name}
              className="object-cover w-full h-full transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted-foreground">No image</div>
          )}
          
          {product.originalPrice && (
            <Badge className="absolute top-3 left-3 bg-destructive text-destructive-foreground">Sale</Badge>
          )}

          <Button
            variant="secondary"
            size="icon"
            className="absolute top-3 right-3 rounded-full opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all"
            onClick={handleWishlist}
          >
            <Heart className={`h-4 w-4 ${isWishlisted ? "fill-primary text-primary" : ""}`} />
          </Button>
        </div>

        <div className="p-4 flex flex-col flex-1 gap-2">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs text-muted-foreground mb-1">{product.categoryName}</p>
              <h3 className="font-serif font-medium text-lg leading-tight line-clamp-2">{product.name}</h3>
            </div>
          </div>
          
          <div className="mt-auto pt-2 flex items-center justify-between">
            <div className="flex items-baseline gap-2">
              <span className="font-medium text-lg">${product.price.toFixed(2)}</span>
              {product.originalPrice && (
                <span className="text-sm text-muted-foreground line-through">${product.originalPrice.toFixed(2)}</span>
              )}
            </div>
            
            <Button size="sm" className="rounded-full" onClick={handleAddToCart}>
              <ShoppingBag className="h-4 w-4 mr-2" /> Add
            </Button>
          </div>
        </div>
      </div>
    </Link>
  );
}
