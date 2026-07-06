import { QRCodeSVG } from "qrcode.react";
import { CalendarDays, ReceiptText, MapPin } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { Order } from "../../types";
import { money } from "../../lib/utils";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { Skeleton } from "../ui/Skeleton";

type Tone = "success" | "danger" | "warning" | "neutral";

const statusTone = (status: string): Tone => {
  const normalized = status.toLowerCase();
  if (["delivered", "completed"].includes(normalized)) return "success";
  if (["cancelled", "failed", "rejected"].includes(normalized)) return "danger";
  if (["pending", "preparing", "on_the_way"].includes(normalized)) return "warning";
  return "neutral";
};

const toneClasses: Record<Tone, string> = {
  success: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  danger: "bg-red-50 text-red-700 ring-red-600/20",
  warning: "bg-amber-50 text-amber-700 ring-amber-600/20",
  neutral: "bg-cream-2 text-coffee ring-coffee/15",
};

const statusLabel = (status: string) =>
  status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

function StatusBadge({ status }: { status: string }) {
  if (!status) return null;
  const tone = statusTone(status);
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 font-body text-xs font-semibold ring-1 ring-inset ${toneClasses[tone]}`}
    >
      {statusLabel(status) === "Restaurant Accepted Request" ? "Accepted" : statusLabel(status)}
    </span>
  );
}

export function OrderCard({ order, handoffCode }: { order: Order; handoffCode?: string }) {
  const navigate = useNavigate();
  const restaurant = order.restaurant || order.restaurantId;
  const items = order.items || [];
  const itemCount = items.reduce((sum, item) => sum + (item.quantity || 1), 0);
  const itemSummary =
    items.map((item) => `${item.quantity}x ${item.menuItem?.name || item.name || "Item"}`).join(", ") ||
    "Order items";
  const date = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(
    new Date(order.createdAt)
  );
  const total = order.totalAmount ?? order.total ?? order.totalPrice ?? 0;
  const status = order.status || "";
  const isCompletedLike = ["completed", "delivered", "cancelled"].includes(status.toLowerCase());

  return (
    <Card className="space-y-4 p-5 transition-shadow duration-200 hover:shadow-md">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 gap-3">
          <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-cream-2 ring-1 ring-line/60">
            {restaurant?.logo ? (
              <img
                src={restaurant.logo}
                alt={`${restaurant.name} logo`}
                className="h-full w-full object-cover"
              />
            ) : (
              <ReceiptText className="h-6 w-6 text-coffee/60" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="truncate font-display text-lg font-bold leading-tight text-coffee-dark">
                {restaurant?.name || "Restaurant"}
              </h3>
              {order.orderCode && (
                <span className="shrink-0 font-body text-xs font-semibold tracking-wide text-muted">
                  #{order.orderCode}
                </span>
              )}
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-body text-sm text-[#333]">
              <span className="flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-muted" />
                {date}
              </span>
              <span className="rounded-md bg-cream-2 px-2 py-0.5 text-xs font-semibold capitalize text-coffee">
                {order.orderType?.replace("_", " ") || ""}
              </span>
            </div>

            {order.orderType === "delivery" && order.deliveryAddress && (
              <p className="mt-1 flex items-start gap-1.5 font-body text-xs text-muted">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span className="line-clamp-1">{order.deliveryAddress}</span>
              </p>
            )}

            {restaurant?.address && (
              <p className="mt-0.5 line-clamp-1 font-body text-xs text-muted">{restaurant.address}</p>
            )}
          </div>
        </div>

        <StatusBadge status={status} />
      </div>

      {/* Handoff code — the most important thing on the card when present */}
      {handoffCode ? (
        <div className="flex items-center gap-4 rounded-2xl border border-dashed border-coffee/40 bg-cream-2/50 p-4">
          <div className="shrink-0 rounded-lg border border-line bg-white p-2">
            <QRCodeSVG value={handoffCode} size={72} level="M" includeMargin={false} />
          </div>
          <div className="min-w-0">
            <p className="font-body text-xs font-semibold uppercase tracking-wide text-muted">
              Show this code
            </p>
            <p className="mt-0.5 font-display text-2xl font-bold tracking-[0.2em] text-coffee-dark">
              {handoffCode}
            </p>
          </div>
        </div>
      ) : null}

      {/* Items + total */}
      <div className="flex items-center justify-between gap-4 border-t border-line/50 pt-4">
        <div className="min-w-0">
          <p className="font-body text-xs font-semibold text-muted">
            {itemCount} {itemCount === 1 ? "item" : "items"}
          </p>
          <p className="line-clamp-2 font-body text-sm text-coffee-dark">{itemSummary}</p>
        </div>
        <p className="shrink-0 font-display text-xl font-bold text-coffee-dark">{money(total)}</p>
      </div>

      {/* Actions */}
      {!isCompletedLike ? (
        <div className="flex items-center gap-3 pt-1">
          <Button variant="secondary" className="flex-1" onClick={() => navigate(`/orders/${order._id}`)}>
            View Details
          </Button>
          {order.orderType === "delivery" && (
            <Button className="flex-1" onClick={() => navigate(`/orders/${order._id}`)}>
              Live Tracking
            </Button>
          )}
        </div>
      ) : null}
    </Card>
  );
}

export function OrderCardSkeleton() {
  return (
    <Card className="space-y-5 p-5">
      <div className="flex gap-3">
        <Skeleton className="h-14 w-14" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </div>
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-14 w-full" />
    </Card>
  );
}