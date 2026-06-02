import { useListProducts, useListCategories, useGetWishlist, useAddToCart, useAddToWishlist, getGetCartQueryKey } from "@workspace/api-client-react";
import { ProductCard } from "@/components/product-card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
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

export default function Home() {
  const { data: featuredProducts } = useListProducts({ featured: true, limit: 4 });
  const { data: bestsellingProducts } = useListProducts({ sort: "popular", limit: 4 });
  const { data: categories } = useListCategories();
  const { data: wishlist } = useGetWishlist();
  const { user } = useAuth();
  
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const addToCart = useAddToCart();
  const addToWishlist = useAddToWishlist();

  const wishlistIds = new Set((wishlist ?? []).map((item: { productId: number }) => item.productId));

  const handleAddToCart = (productId: number) => {
    addToCart.mutate(
      { data: { productId, quantity: 1 } },
      {
        onSuccess: () => {
          toast({ title: "Added to cart" });
          queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() });
        }
      }
    );
  };

  const handleAddToWishlist = (productId: number) => {
    addToWishlist.mutate(
      { data: { productId } },
      {
        onSuccess: () => {
          toast({ title: "Added to wishlist" });
          // Invalidate wishlist
        }
      }
    );
  };

  return (
    <div className="flex flex-col min-h-screen">
      {/* Hero */}
      <section className="relative h-[80vh] flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 bg-[#0A1628] z-0">
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 to-transparent z-10" />
          <img 
            src="https://images.unsplash.com/photo-1549439602-43ebca2327af?q=80&w=2070" 
            alt="Hero Background" 
            className="w-full h-full object-cover opacity-60 mix-blend-overlay"
          />
        </div>
        <div className="container relative z-20 text-white max-w-4xl mx-auto text-center px-4">
          <h1 className="font-serif text-5xl md:text-7xl font-bold mb-6 tracking-tight">Elegance in Every Detail</h1>
          <p className="text-xl md:text-2xl text-gray-300 mb-10 max-w-2xl mx-auto font-light">Discover our curated collection of premium essentials designed for the modern lifestyle.</p>
          <Link href="/products">
            <Button size="lg" className="bg-primary text-primary-foreground hover:bg-primary/90 text-lg px-8 py-6 rounded-full">
              Explore Collection <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Categories */}
      <section className="py-24 bg-background">
        <div className="container">
          <h2 className="font-serif text-3xl font-bold text-center mb-16">Curated Categories</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {categories?.slice(0, 3).map(category => {
              const imgSrc = getImageSrc(category.imageUrl);
              return (
                <Link key={category.id} href={`/products?categoryId=${category.id}`}>
                  <div className="group relative aspect-square overflow-hidden rounded-xl cursor-pointer">
                    {category.imageUrl ? (
                      <img src={imgSrc} alt={category.name} className="object-cover w-full h-full transition-transform duration-700 group-hover:scale-110" />
                    ) : (
                      <div className="w-full h-full bg-muted flex items-center justify-center text-muted-foreground">No image</div>
                    )}
                    <div className="absolute inset-0 bg-black/40 group-hover:bg-black/50 transition-colors" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <h3 className="text-white font-serif text-3xl font-medium tracking-wide">{category.name}</h3>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* New Arrivals */}
      <section className="py-24 bg-card">
        <div className="container">
          <div className="flex justify-between items-end mb-12">
            <div>
              <h2 className="font-serif text-3xl font-bold mb-2">New Arrivals</h2>
              <p className="text-muted-foreground">The latest additions to our collection.</p>
            </div>
            <Link href="/products">
              <Button variant="link" className="hidden md:flex">View All <ArrowRight className="ml-2 h-4 w-4" /></Button>
            </Link>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
            {featuredProducts?.products.map(product => (
              <ProductCard 
                key={product.id} 
                product={product} 
                onAddToCart={handleAddToCart}
                onAddToWishlist={handleAddToWishlist}
                isWishlisted={wishlistIds.has(product.id)}
              />
            ))}
          </div>
        </div>
      </section>

    </div>
  );
}
