import { usePaymentRecovery } from "./hooks/usePaymentRecovery";
import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { Navigate, RouterProvider, createBrowserRouter } from "react-router-dom";
import { Toaster } from "sonner";
import { AppShell } from "./components/shared/AppShell";
import { AppErrorBoundary } from "./components/shared/AppErrorBoundary";
import { AppRouteErrorElement } from "./components/shared/AppRouteErrorFallback";
import { useSessionInit } from "./hooks/useSessionInit";
import { useOrderSocket } from "./hooks/useOrderSocket";
import { useWalletSocket } from "./hooks/useWalletSocket";
import { useVoiceCallSocket } from "./hooks/useVoiceCallSocket";
import { useAuthStore } from "./stores/authStore";
import { SplashScreen } from "./pages/SplashScreen";
import { GlobalDriverNotFoundPrompt } from "./components/shared/GlobalDriverNotFoundPrompt";
import { GlobalPaymentPrompt } from "./components/shared/GlobalPaymentPrompt";
import { PullToRefresh } from "./components/shared/PullToRefresh";
import { ServiceWorkerUpdatePrompt } from "./components/shared/ServiceWorkerUpdatePrompt";
import { initNativeNotifications } from "./native/nativeNotifications";
import { usePushNotifications } from "./hooks/usePushNotifications";
import { VoiceCallOverlay } from "./components/voice/VoiceCallOverlay";

const HomePage = lazy(() => import("./pages/HomePage").then((module) => ({ default: module.HomePage })));
const LoginPage = lazy(() => import("./pages/LoginPage").then((module) => ({ default: module.LoginPage })));
const FoodListPage = lazy(() => import("./pages/FoodListPage").then((module) => ({ default: module.FoodListPage })));
const CheckoutPage = lazy(() => import("./pages/CheckoutPage").then((module) => ({ default: module.CheckoutPage })));
const OrderHistoryPage = lazy(() => import("./pages/OrderHistoryPage").then((module) => ({ default: module.OrderHistoryPage })));
const OrderStatusPage = lazy(() => import("./pages/OrderStatusPage").then((module) => ({ default: module.OrderStatusPage })));
const ProfilePage = lazy(() => import("./pages/ProfilePage").then((module) => ({ default: module.ProfilePage })));
const SearchPage = lazy(() => import("./pages/SearchPage").then((module) => ({ default: module.SearchPage })));
const PaymentCheckoutPage = lazy(() => import("./pages/PaymentCheckoutPage").then((module) => ({ default: module.PaymentCheckoutPage })));
const OfflinePage = lazy(() => import("./pages/OfflinePage").then((module) => ({ default: module.OfflinePage })));
const WalletPage = lazy(() => import("./pages/WalletPage").then((module) => ({ default: module.WalletPage })));

const router = createBrowserRouter([
  {
    element: <AppShell />,
    errorElement: <AppRouteErrorElement />,
    children: [
      { path: "/", element: <LazyRoute><HomePage /></LazyRoute> },
      { path: "/login", element: <LazyRoute><LoginRoute /></LazyRoute> },
      { path: "/foods", element: <LazyRoute><FoodListPage /></LazyRoute> },
      { path: "/restaurants/:id", element: <LazyRoute><FoodListPage /></LazyRoute> },
      { path: "/search", element: <LazyRoute><SearchPage /></LazyRoute> },
      { path: "/checkout", element: <LazyRoute><CheckoutPage /></LazyRoute> },
      { path: "/orders", element: <LazyRoute><OrderHistoryPage /></LazyRoute> },
      { path: "/orders/:orderId", element: <LazyRoute><OrderStatusPage /></LazyRoute> },
      { path: "/payment/checkout", element: <LazyRoute><PaymentCheckoutPage /></LazyRoute> },
      { path: "/pwa/user", element: <LazyRoute><OrderHistoryPage /></LazyRoute> },
      { path: "/payment/return", element: <LazyRoute><OrderHistoryPage /></LazyRoute> },
      { path: "/payment/callback", element: <LazyRoute><OrderHistoryPage /></LazyRoute> },
      { path: "/payment/success", element: <LazyRoute><OrderHistoryPage /></LazyRoute> },
      { path: "/wallet", element: <LazyRoute><WalletPage /></LazyRoute> },
      { path: "/profile", element: <LazyRoute><ProfilePage /></LazyRoute> },
      { path: "/offline", element: <LazyRoute><OfflinePage /></LazyRoute> },
      { path: "*", element: <Navigate to="/" replace /> }
    ]
  }
]);

function LazyRoute({ children }: { children: ReactNode }) {
  return <Suspense fallback={<RouteFallback />}>{children}</Suspense>;
}

function RouteFallback() {
  return (
    <div className="space-y-4">
      <div className="h-40 animate-pulse rounded-[24px] bg-cream-3" />
      <div className="h-16 animate-pulse rounded-2xl bg-cream-3" />
      <div className="h-28 animate-pulse rounded-[20px] bg-cream-3" />
    </div>
  );
}

function LoginRoute() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  return isAuthenticated ? <Navigate to="/" replace /> : <LoginPage />;
}

export function App() {
  const isInitializing = useAuthStore((state) => state.isInitializing);
  useSessionInit();
  useOrderSocket();
  usePaymentRecovery();
  useWalletSocket();
  useVoiceCallSocket();
  usePushNotifications();

  useEffect(() => {
    void initNativeNotifications();
  }, []);

  return (
    <AppErrorBoundary>
      {isInitializing ? <SplashScreen /> : <RouterProvider router={router} />}
      <PullToRefresh />
      <Toaster richColors position="top-center" toastOptions={{ className: "font-body" }} />
      <GlobalDriverNotFoundPrompt />
      <GlobalPaymentPrompt />
      <VoiceCallOverlay />
      <ServiceWorkerUpdatePrompt />
    </AppErrorBoundary>
  );
}
