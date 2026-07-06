import { useMemo, useState } from "react";
import { EmptyState } from "../components/shared/EmptyState";
import { ErrorState } from "../components/shared/ErrorState";
import { OrderCard, OrderCardSkeleton } from "../components/shared/OrderCard";
import { useOrders } from "../hooks/useOrders";
import { useOrderStore } from "../stores/orderStore";
import type { Order } from "../types";

export function OrderHistoryPage() {
  const [activeTab, setActiveTab] = useState<"active" | "completed">("active");
  const query = useMemo(() => ({ limit: 20, skip: 0 }), []);
  const { orders, isLoading, error, refetch } = useOrders(query);
  const visibleOrders = orders.filter((order) => {
    const status = order.status.toLowerCase();
    return activeTab === "active" ? !["completed", "delivered", "cancelled"].includes(status) : ["completed", "delivered"].includes(status);
  });

  return (
    <div className="space-y-7">
      <section className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl font-bold text-coffee-dark">Order History</h2>
          <p className="mt-2 font-body text-base text-muted">Review and reorder your favorite meals</p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isLoading}
          className="rounded-full border border-line bg-white px-3 py-2 font-body text-sm font-semibold text-coffee transition hover:bg-cream-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? "Refreshing..." : "Refresh"}
        </button>
      </section>
      <div className="grid grid-cols-2 rounded-[22px] bg-cream-3 p-1">
        <button className={`h-14 rounded-[18px] font-body text-sm font-bold ${activeTab === "active" ? "bg-white text-coffee-dark shadow-soft" : "text-coffee"}`} onClick={() => setActiveTab("active")}>
          Active Orders
        </button>
        <button className={`h-14 rounded-[18px] font-body text-sm font-bold ${activeTab === "completed" ? "bg-white text-coffee-dark shadow-soft" : "text-coffee"}`} onClick={() => setActiveTab("completed")}>
          Completed
        </button>
      </div>
      {isLoading ? (
        <div className="space-y-4">{Array.from({ length: 4 }, (_, index) => <OrderCardSkeleton key={index} />)}</div>
      ) : error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : visibleOrders.length ? (
        <div className="space-y-4">{visibleOrders.map((order) => <OrderHistoryItem key={order._id} order={order} />)}</div>
      ) : (
        <EmptyState title="No orders here" message={activeTab === "active" ? "Active orders will appear once a restaurant accepts your order." : "Completed meals will show up here."} />
      )}
    </div>
  );
}

function OrderHistoryItem({ order }: { order: Order }) {
  const storedOrder = useOrderStore((state) => state.ordersById[order._id]);
  const handoffCode = order.deliveryHandoffCode || order.deliveryVerificationCode || storedOrder?.deliveryHandoffCode;

  return <OrderCard order={order} handoffCode={handoffCode} />;
}
