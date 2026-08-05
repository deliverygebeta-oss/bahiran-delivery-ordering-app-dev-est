import { AlertTriangle, Home, RefreshCw, ShoppingBag, Store } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { type OrdersCacheEntry, type RestaurantsCacheEntry, useApiCacheStore } from "../stores/apiCacheStore";
import { type ManagedOrder, useOrderStore } from "../stores/orderStore";
import type { Order, Restaurant } from "../types";

function formatCachedAt(timestamp?: number) {
  if (!timestamp) {
    return null;
  }

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(timestamp));
}

function uniqueRestaurants(entries: Record<string, RestaurantsCacheEntry>) {
  const seen = new Set<string>();
  const restaurants: Restaurant[] = [];
  let latestCachedAt: number | undefined;

  for (const entry of Object.values(entries)) {
    latestCachedAt = Math.max(latestCachedAt ?? 0, entry.cachedAt ?? 0) || latestCachedAt;
    for (const restaurant of entry.restaurants) {
      if (seen.has(restaurant._id)) {
        continue;
      }
      seen.add(restaurant._id);
      restaurants.push(restaurant);
    }
  }

  return { restaurants, latestCachedAt };
}

function uniqueOrders(
  apiOrdersByKey: Record<string, OrdersCacheEntry>,
  managedOrdersById: Record<string, ManagedOrder>
) {
  const seen = new Set<string>();
  const orders: Array<Pick<Order, "_id" | "status" | "createdAt" | "totalAmount" | "total" | "restaurant"> & { restaurantName?: string }> = [];
  let latestCachedAt: number | undefined;

  for (const entry of Object.values(apiOrdersByKey)) {
    latestCachedAt = Math.max(latestCachedAt ?? 0, entry.cachedAt ?? 0) || latestCachedAt;
    for (const order of entry.orders) {
      if (seen.has(order._id)) {
        continue;
      }
      seen.add(order._id);
      orders.push(order);
    }
  }

  for (const order of Object.values(managedOrdersById)) {
    if (seen.has(order.orderId)) {
      continue;
    }
    seen.add(order.orderId);
    latestCachedAt = Math.max(latestCachedAt ?? 0, order.updatedAt ?? 0) || latestCachedAt;
    orders.push({
      _id: order.orderId,
      status: order.status,
      createdAt: order.createdAt ?? new Date(order.updatedAt).toISOString(),
      totalAmount: order.totalAmount,
      restaurantName: order.restaurantName
    });
  }

  return { orders, latestCachedAt };
}

export function OfflinePage() {
  const navigate = useNavigate();
  const restaurantsByKey = useApiCacheStore((state) => state.restaurantsByKey);
  const ordersByKey = useApiCacheStore((state) => state.ordersByKey);
  const ordersById = useOrderStore((state) => state.ordersById);
  const { restaurants, latestCachedAt: restaurantsCachedAt } = uniqueRestaurants(restaurantsByKey);
  const { orders, latestCachedAt: ordersCachedAt } = uniqueOrders(ordersByKey, ordersById);
  const hasRestaurants = restaurants.length > 0;
  const hasOrders = orders.length > 0;

  function tryAgain() {
    if (typeof navigator !== "undefined" && navigator.onLine) {
      navigate("/", { replace: true });
      window.location.reload();
      return;
    }

    toast.error("Still offline. Please check your connection.");
  }

  return (
    <div className="min-h-[calc(100dvh-7rem)] space-y-5 pb-6">
      <section className="rounded-[28px] bg-cream-2 px-5 py-7 text-center">
        <img
          src="/images/bahiran_kid_no_background.webp"
          alt="Bahiran Delivery"
          className="mx-auto h-28 w-28 object-contain"
        />
        <p className="mt-3 font-body text-xs font-bold uppercase tracking-wide text-coffee">Bahiran Delivery</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-coffee-dark">Connection issue</h1>
        <p className="mx-auto mt-3 max-w-sm font-body text-sm leading-6 text-muted">
          You're seeing this page because Bahiran Delivery couldn't connect to the internet or load the requested page. Please check your connection and try again.
        </p>
        <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-3 py-2 font-body text-xs font-semibold text-coffee">
          <AlertTriangle className="h-4 w-4" />
          Some saved information may be outdated.
        </p>
      </section>

      <div className="grid gap-3">
        <Button fullWidth onClick={tryAgain}>
          <RefreshCw className="h-4 w-4" />
          Try Again
        </Button>
        <Button fullWidth variant="secondary" onClick={() => navigate("/")}>
          <Home className="h-4 w-4" />
          Go Home
        </Button>
        {hasOrders ? (
          <Button fullWidth variant="secondary" onClick={() => navigate("/orders")}>
            <ShoppingBag className="h-4 w-4" />
            View Saved Orders
          </Button>
        ) : null}
        {hasRestaurants ? (
          <Button fullWidth variant="secondary" onClick={() => navigate("/")}>
            <Store className="h-4 w-4" />
            View Saved Restaurants
          </Button>
        ) : null}
      </div>

      {hasRestaurants ? (
        <Card className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-base font-bold text-coffee-dark">Saved restaurants</h2>
            {restaurantsCachedAt ? (
              <span className="font-body text-[11px] font-semibold text-muted">Last updated: {formatCachedAt(restaurantsCachedAt)}</span>
            ) : null}
          </div>
          <p className="font-body text-xs text-muted">Availability and prices may be outdated.</p>
          <div className="space-y-2">
            {restaurants.slice(0, 3).map((restaurant) => (
              <Link key={restaurant._id} to={`/restaurants/${restaurant._id}`} className="flex items-center justify-between rounded-xl bg-cream-2 px-3 py-2">
                <span className="truncate font-body text-sm font-semibold text-coffee-dark">{restaurant.name}</span>
                <span className="font-body text-xs text-muted">Saved</span>
              </Link>
            ))}
          </div>
        </Card>
      ) : null}

      {hasOrders ? (
        <Card className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-base font-bold text-coffee-dark">Saved orders</h2>
            {ordersCachedAt ? <span className="font-body text-[11px] font-semibold text-muted">Last updated: {formatCachedAt(ordersCachedAt)}</span> : null}
          </div>
          <div className="space-y-2">
            {orders.slice(0, 3).map((order) => (
              <Link key={order._id} to={`/orders/${order._id}`} className="flex items-center justify-between rounded-xl bg-cream-2 px-3 py-2">
                <span className="truncate font-body text-sm font-semibold text-coffee-dark">
                  {order.restaurant?.name || order.restaurantName || "Saved order"}
                </span>
                <span className="font-body text-xs font-semibold capitalize text-muted">{order.status.replace(/_/g, " ")}</span>
              </Link>
            ))}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
