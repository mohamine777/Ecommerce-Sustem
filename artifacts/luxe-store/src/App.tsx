import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { ThemeProvider } from "@/hooks/use-theme";
import { Navbar } from "@/components/navbar";
import NotFound from "@/pages/not-found";

import Home from "@/pages/home";
import Login from "@/pages/login";
import Signup from "@/pages/signup";
import Products from "@/pages/products";
import ProductDetail from "@/pages/product-detail";
import Cart from "@/pages/cart";
import Wishlist from "@/pages/wishlist";
import Orders from "@/pages/orders";
import Profile from "@/pages/profile";

import AdminDashboard from "@/pages/admin/dashboard";
import AdminProducts from "@/pages/admin/products";
import AdminCategories from "@/pages/admin/categories";
import AdminUsers from "@/pages/admin/users";
import AdminOrders from "@/pages/admin/orders";
import AdminCoupons from "@/pages/admin/coupons";

import { setAuthTokenGetter } from "@workspace/api-client-react";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
  },
});

function ProtectedRoute({ component: Component, adminOnly = false }: { component: React.ComponentType; adminOnly?: boolean }) {
  const { user, isAdmin } = useAuth();
  const [, setLocation] = useLocation();

  if (!user) {
    setLocation("/login");
    return null;
  }

  if (adminOnly && !isAdmin) {
    setLocation("/");
    return null;
  }

  return <Component />;
}

function TokenInjector({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  setAuthTokenGetter(() => token ?? null);
  return <>{children}</>;
}

function Router() {
  return (
    <div className="flex flex-col min-h-screen">
      <Navbar />
      <main className="flex-1">
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/products" component={Products} />
          <Route path="/products/:id" component={ProductDetail} />
          <Route path="/login" component={Login} />
          <Route path="/signup" component={Signup} />

          <Route path="/cart">
            <ProtectedRoute component={Cart} />
          </Route>
          <Route path="/wishlist">
            <ProtectedRoute component={Wishlist} />
          </Route>
          <Route path="/orders">
            <ProtectedRoute component={Orders} />
          </Route>
          <Route path="/profile">
            <ProtectedRoute component={Profile} />
          </Route>

          <Route path="/admin">
            <ProtectedRoute component={AdminDashboard} adminOnly={true} />
          </Route>
          <Route path="/admin/products">
            <ProtectedRoute component={AdminProducts} adminOnly={true} />
          </Route>
          <Route path="/admin/categories">
            <ProtectedRoute component={AdminCategories} adminOnly={true} />
          </Route>
          <Route path="/admin/users">
            <ProtectedRoute component={AdminUsers} adminOnly={true} />
          </Route>
          <Route path="/admin/orders">
            <ProtectedRoute component={AdminOrders} adminOnly={true} />
          </Route>
          <Route path="/admin/coupons">
            <ProtectedRoute component={AdminCoupons} adminOnly={true} />
          </Route>

          <Route component={NotFound} />
        </Switch>
      </main>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="dark" storageKey="luxe-theme">
        <AuthProvider>
          <TokenInjector>
            <TooltipProvider>
              <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
                <Router />
              </WouterRouter>
              <Toaster />
            </TooltipProvider>
          </TokenInjector>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
