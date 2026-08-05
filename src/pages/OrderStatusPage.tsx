import L from "leaflet";
import { ArrowLeft, Bike, CheckCircle2, Clock, MessageSquareWarning, PackageCheck, Star, XCircle } from "lucide-react";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { getOrderById } from "../api/orders";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Modal } from "../components/ui/Modal";
import { PaymentRequiredCard } from "../components/shared/PaymentRequiredCard";
import { DriverSearchRadar } from "../components/orders/DriverSearchRadar";
import { money } from "../lib/utils";
import { cancelOrder, reportIssue, submitRating } from "../services/orderSocket";
import { useOrderTracking } from "../hooks/useOrderTracking";
import { type FeeBreakdown, type ManagedOrder, type OrderLifecycleStatus, useOrderStore } from "../stores/orderStore";

const statusLabels: Record<OrderLifecycleStatus, string> = {
  idle: "Ready to order",
  pending: "Waiting for restaurant",
  restaurant_accepted_request: "Restaurant confirmed",
  driver_found: "Driver found",
  payment_pending: "Payment pending",
  payment_failed: "Payment failed",
  cooking: "Cooking",
  ready_for_pickup: "Ready",
  picked_up: "On the way",
  delivered: "Delivered",
  completed: "Completed",
  cancelled: "Cancelled"
};

const timeline: OrderLifecycleStatus[] = ["pending", "restaurant_accepted_request", "driver_found", "payment_pending", "cooking", "ready_for_pickup", "picked_up", "delivered", "completed"];
const fallbackDeliveryLocation = { lat: -1.286389, lng: 36.817223 };
const driverMarkerIcon = L.divIcon({
  className: "",
  html: '<div style="display:grid;height:34px;width:34px;place-items:center;border-radius:9999px;border:3px solid white;background:#4b2e1f;color:white;box-shadow:0 10px 24px rgba(75,46,31,0.25);font-size:18px;line-height:1;">●</div>',
  iconAnchor: [17, 17],
  iconSize: [34, 34]
});

function isDeliveryOrder(order: ManagedOrder) {
  return Boolean(order.orderType === "delivery" || order.deliveryHandoffCode || order.deliverySummary || order.driverDetails);
}

function isSearchingForDriver(order: ManagedOrder) {
  if (!isDeliveryOrder(order)) {
    return false;
  }

  if (order.status === "restaurant_accepted_request") {
    return true;
  }

  return order.status === "pending" && Boolean(order.searchProgress);
}

function normalizeOrderStatus(status: string): OrderLifecycleStatus {
  if (status in statusLabels) {
    return status as OrderLifecycleStatus;
  }
  if (status === "restaurantAcceptedRequest") return "restaurant_accepted_request";
  if (status === "driverFound") return "driver_found";
  if (status === "paymentPending") return "payment_pending";
  if (status === "paymentFailed") return "payment_failed";
  if (status === "preparationDone" || status === "foodReady") return "ready_for_pickup";
  if (status === "driverPickedUp" || status === "pickedUp") return "picked_up";
  return "pending";
}

function toDeadlineMs(deadline: string | number | null | undefined) {
  if (deadline === null || deadline === undefined) {
    return undefined;
  }

  const numericDeadline = typeof deadline === "string" ? Number(deadline) : deadline;
  if (Number.isFinite(numericDeadline)) {
    return numericDeadline;
  }

  const parsedDeadline = Date.parse(String(deadline));
  return Number.isFinite(parsedDeadline) ? parsedDeadline : undefined;
}

export function OrderStatusPage() {
  const { orderId } = useParams();
  const order = useOrderStore((state) => (orderId ? state.ordersById[orderId] : undefined));
  const upsertOrder = useOrderStore((state) => state.upsertOrder);
  const ratingPromptOrderId = useOrderStore((state) => state.ratingPromptOrderId);
  const setRatingPrompt = useOrderStore((state) => state.setRatingPrompt);
  const [issue, setIssue] = useState("");
  const orderHasRequiredDetails = Boolean(order?.restaurantName && order.items?.length);
  const shouldLoadOrderDetails = Boolean(orderId && (!order || (!orderHasRequiredDetails && order.lastEvent !== "rest:orderDetail")));
  const [isLoadingOrder, setIsLoadingOrder] = useState(shouldLoadOrderDetails);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId || !shouldLoadOrderDetails) {
      setIsLoadingOrder(false);
      return;
    }

    let active = true;
    setIsLoadingOrder(true);
    setLoadError(null);
    getOrderById(orderId)
      .then((response) => {
        if (!active) return;
        upsertOrder({
          orderId: response._id,
          status: normalizeOrderStatus(response.status),
          orderCode: response.orderCode,
          orderType: response.orderType,
          restaurantName: response.restaurant?.name || response.restaurantId?.name,
          deliveryHandoffCode: response.deliveryHandoffCode || response.deliveryVerificationCode,
          takeawayPickupCode: response.takeawayPickupCode,
          items: response.items?.map((item) => ({
            name: item.name || item.menuItem?.name,
            price: item.price ?? item.menuItem?.price,
            quantity: item.quantity || 1
          })),
          createdAt: response.createdAt,
          totalAmount: response.totalAmount ?? response.total,
          ...(toDeadlineMs(response.paymentDeadline) ? { paymentTimeoutDeadline: toDeadlineMs(response.paymentDeadline) } : {}),
          feeBreakdown: {
            foodTotal: response.foodTotal,
            deliveryFee: response.deliveryFee,
            serviceFee: response.serviceFee,
            packagingFee: response.packagingFee,
            vatAmount: response.vatAmount,
            tipAmount: response.tipAmount,
            ...(response.feeBreakdown || {})
          },
          estimatedPrepTime: response.estimatedPrepTime,
          cancellationReason: response.cancellationReason || undefined,
          lastEvent: "rest:orderDetail"
        });
      })
      .catch((error) => {
        if (active) {
          setLoadError(error instanceof Error ? error.message : "Unable to load order.");
        }
      })
      .finally(() => {
        if (active) {
          setIsLoadingOrder(false);
        }
      });

    return () => {
      active = false;
    };
  }, [orderId, shouldLoadOrderDetails, upsertOrder]);

  if (isLoadingOrder) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-32 animate-pulse rounded-xl bg-cream-3" />
        <Card className="h-40 animate-pulse bg-cream-2" />
        <Card className="h-56 animate-pulse bg-cream-2" />
      </div>
    );
  }

  if (!orderId || !order) {
    return (
      <div className="space-y-5">
        <Link to="/orders" className="inline-flex items-center gap-2 font-body text-sm font-bold text-coffee">
          <ArrowLeft className="h-4 w-4" />
          Orders
        </Link>
        <Card className="p-5 text-center">
          <h1 className="font-display text-xl font-bold text-coffee-dark">Order not found</h1>
          <p className="mt-2 font-body text-sm text-muted">{loadError || "Open this page after placing an order."}</p>
        </Card>
      </div>
    );
  }

  const currentOrder = order;
  const canCancel = currentOrder.status === "pending" || currentOrder.status === "restaurant_accepted_request";

  async function onCancel() {
    try {
      const ack = await cancelOrder(currentOrder.orderId);
      if (!ack.success) {
        toast.error(ack.error || "Unable to cancel order");
        return;
      }
      toast.success("Order cancellation requested");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to cancel order");
    }
  }

  function onReportIssue() {
    if (!issue.trim()) {
      toast.error("Describe the issue first");
      return;
    }
    reportIssue({ orderId: currentOrder.orderId, issue: issue.trim(), requestRefund: false });
    setIssue("");
    toast.success("Issue reported");
  }

  return (
    <div className="space-y-5 pb-8">
      <header className="flex items-center justify-between">
        <Link to="/orders" className="grid h-10 w-10 place-items-center rounded-full bg-cream-2 text-coffee focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold" aria-label="Back">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="text-right">
          <h1 className="font-display text-xl font-bold text-coffee-dark">Order Status</h1>
        </div>
      </header>

      <HeroStatus order={order} />
      <OrderHistorySummary order={order} />
      {isSearchingForDriver(order) ? <DriverSearchMapCard order={order} /> : null}
      {!['picked_up', 'delivered', 'completed'].includes(order.status) ? <OrderTimeline order={order} /> : null}

      {order.driverDetails || (isDeliveryOrder(order) && (order.status === "driver_found" || order.status === "payment_pending" || order.status === "picked_up")) ? <DriverCard order={order} /> : null}
      {order.status === "driver_found" || order.status === "payment_pending" || order.status === "payment_failed" ? <PaymentRequiredCard order={order} /> : null}
      {order.status === "picked_up" ? <TrackingPanel order={order} /> : null}
      <CodePanel order={order} />
      <FeeBreakdownPanel feeBreakdown={order.feeBreakdown} totalAmount={order.totalAmount} />

      {/* {order.searchProgress ? (
        <Card className="p-4">
          <h2 className="font-display text-base font-bold text-coffee-dark">Driver Search</h2>
          <p className="mt-2 font-body text-sm text-muted">
            Wave {order.searchProgress.round ?? "-"} of {order.searchProgress.totalRounds ?? 4} - {order.searchProgress.driversFound ?? 0} drivers notified
          </p>
          {order.searchProgress.message ? <p className="mt-1 font-body text-xs text-muted">{order.searchProgress.message}</p> : null}
        </Card>
      ) : null} */}

      {canCancel ? (
        <Button fullWidth variant="secondary" onClick={onCancel}>
          <XCircle className="h-4 w-4" />
          Cancel Order
        </Button>
      ) : null}

      {["cooking", "ready_for_pickup", "picked_up", "delivered"].includes(order.status) ? (
        <Card className="space-y-3 p-4">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-coffee-dark">
            <MessageSquareWarning className="h-4 w-4" />
            Report an issue
          </h2>
          <textarea className="h-24 w-full resize-none rounded-xl border border-line p-3 font-body text-sm outline-none focus:border-gold" value={issue} onChange={(event) => setIssue(event.target.value)} placeholder="Tell us what went wrong" />
          <Button fullWidth variant="secondary" onClick={onReportIssue}>Send Issue</Button>
        </Card>
      ) : null}

      <RatingModal isOpen={ratingPromptOrderId === order.orderId || order.status === "delivered"} order={order} onClose={() => setRatingPrompt(null)} />
    </div>
  );
}

function OrderHistorySummary({ order }: { order: ManagedOrder }) {
  if (!order.restaurantName && !order.items?.length && !order.createdAt) {
    return null;
  }

  return (
    <Card className="space-y-4 p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold text-coffee-dark">Order History</h2>
          {order.restaurantName ? (
            <p className="mt-1 font-body text-sm font-semibold text-muted">Restaurant: {order.restaurantName}</p>
          ) : null}
        </div>
        {order.createdAt ? (
          <span className="shrink-0 font-body text-xs font-bold text-muted">
            {new Date(order.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
          </span>
        ) : null}
      </div>

      {order.items?.length ? (
        <div className="space-y-2">
          {order.items.map((item, index) => {
            const quantity = item.quantity || 1;
            const linePrice = typeof item.price === "number" ? item.price * quantity : undefined;
            return (
              <div key={`${item.name ?? "item"}-${index}`} className="flex items-center justify-between gap-3 rounded-xl bg-cream-2 px-3 py-2 font-body text-sm">
                <div className="min-w-0">
                  <p className="truncate font-bold text-coffee-dark">{item.name || "Food item"}</p>
                  <p className="text-xs font-semibold text-muted">Qty {quantity}</p>
                </div>
                {typeof linePrice === "number" ? <span className="shrink-0 font-bold text-coffee">{money(linePrice)}</span> : null}
              </div>
            );
          })}
        </div>
      ) : null}

      {order.cancellationReason ? (
        <p className="rounded-xl bg-blue-50 p-3 font-body text-xs font-semibold leading-5 text-blue-700">
          {order.cancellationReason}
        </p>
      ) : null}
    </Card>
  );
}

function HeroStatus({ order }: { order: ManagedOrder }) {
  const title = statusLabels[order.status];
  const isDelivery = isDeliveryOrder(order);
  const message = useMemo(() => {
    switch (order.status) {
      case "pending":
        return "Your order was sent to the restaurant.";
      case "restaurant_accepted_request":
        return isDelivery ? "Searching for a nearby driver." : "Please proceed to payment.";
      case "driver_found":
        return "Driver found. Please complete payment.";
      case "payment_failed":
        return "Payment failed. You can try again.";
      case "payment_pending":
        return "Complete the checkout and return to verify.";
      case "cooking":
        return "The restaurant is preparing your order.";
      case "ready_for_pickup":
        return isDelivery ? "Food is ready for pickup." : "Your order is ready.";
      case "picked_up":
        return "Driver has your food and is on the way.";
      case "delivered":
        return "Your order has arrived.";
      case "cancelled":
        return order.cancellationReason || "This order was cancelled.";
      default:
        return "Thank you for your order with Bahiran";
    }
  }, [isDelivery, order]);

  return (
    <Card className="overflow-hidden bg-coffee p-5 text-white">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-body text-xs font-bold uppercase tracking-wide text-[#ffca98]">{isDelivery ? "delivery" : order.orderType || "order"}</p>
          <h2 className="mt-2 font-display text-2xl font-bold">{title}</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {order.orderCode ? <span className="rounded-full bg-white/15 px-3 py-1 font-body text-xs font-bold text-white">Code {order.orderCode}</span> : null}
            <span className="rounded-full bg-white/15 px-3 py-1 font-body text-xs font-bold text-white">{order.status.replace(/_/g, " ")}</span>
          </div>
          <p className="mt-2 font-body text-sm leading-6 text-white/80">{message}</p>
        </div>
        <CheckCircle2 className="h-8 w-8 shrink-0 text-[#ffca98]" />
      </div>
    </Card>
  );
}

function DriverSearchMapCard({ order: _order }: { order: ManagedOrder }) {
  const mapElementRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!mapElementRef.current || mapRef.current) {
      return;
    }

    const map = L.map(mapElementRef.current, {
      attributionControl: false,
      scrollWheelZoom: false,
      zoomControl: false,
      dragging: true
    }).setView([fallbackDeliveryLocation.lat, fallbackDeliveryLocation.lng], 13);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19
    }).addTo(map);

    L.control.zoom({ position: "bottomright" }).addTo(map);
    mapRef.current = map;

    setTimeout(() => {
      map.invalidateSize();
    }, 0);

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  return (
    <Card className="overflow-hidden p-0">
      <div className="relative h-72 overflow-hidden bg-cream-3">
        <div
          ref={mapElementRef}
          className="absolute inset-0 z-0 h-full w-full"
          aria-label="Nearby driver search map"
        />

        {/* Soft dark overlay so radar is visible on the map */}
        <div className="pointer-events-none absolute inset-0 z-[400] bg-coffee/5" />

        {/* Radar pulse directly on the map */}
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 z-[410] grid h-44 w-44 -translate-x-1/2 -translate-y-1/2 place-items-center"
          aria-hidden="true"
        >
          <span className="absolute h-16 w-16 animate-ping rounded-full border-2 border-coffee/40 bg-coffee/10" />
          <span
            className="absolute h-28 w-28 animate-ping rounded-full border-2 border-coffee/30 bg-coffee/5"
            style={{ animationDelay: "350ms" }}
          />
          <span
            className="absolute h-40 w-40  animate-[ping_4s_linear_infinite] rounded-full border-2 border-coffee/20 bg-coffee/5"
            style={{ animationDelay: "700ms" }}
          />

          {/* rotating radar sweep */}
          <span className="absolute h-40 w-40 animate-[spin_4s_linear_infinite_reverse] rounded-full bg-[conic-gradient(from_0deg,rgba(75,46,31,0.35),transparent_45deg,transparent_360deg)] opacity-70" />

          {/* center point */}
          <span className="relative grid h-12 w-12 place-items-center rounded-full border-4 border-white bg-coffee text-white shadow-ambient">
            <Bike className="h-5 w-5" />
          </span>
        </div>

        {/* Small bottom label, not a card on top of the map */}
        <div className="pointer-events-none absolute inset-x-4 bottom-4 z-[420] rounded-full bg-white/90 px-4 py-2 text-center shadow-sm backdrop-blur">
          <p className="font-body text-xs font-bold text-coffee-dark">
            Looking for nearby delivery guys...
          </p>
        </div>
      </div>
    </Card>
  );
}

function OrderTimeline({ order }: { order: ManagedOrder }) {
  const currentIndex = Math.max(0, timeline.indexOf(order.status));
  const visibleTimeline = isDeliveryOrder(order) ? timeline : timeline.filter((status) => !["driver_found", "picked_up", "delivered"].includes(status));
  return (
    <Card className="p-4">
      <h2 className="font-display text-base font-bold text-coffee-dark">Timeline</h2>
      <div className="mt-4 space-y-3">
        {visibleTimeline.map((status, index) => {
          const active = status === order.status;
          const done = index <= currentIndex && order.status !== "cancelled";
          return (
            <div key={status} className="flex items-center gap-3">
              <span className={`grid h-7 w-7 place-items-center rounded-full ${done ? "bg-coffee text-white" : "bg-cream-2 text-muted"}`}>
                {active ? <Clock className="h-3.5 w-3.5" /> : <span className="h-2 w-2 rounded-full bg-current" />}
              </span>
              <span className={`font-body text-sm ${active ? "font-bold text-coffee-dark" : "text-muted"}`}>{statusLabels[status]}</span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function DriverCard({ order }: { order: ManagedOrder }) {
  const driver = order.driverDetails;
  const vehicleText = [driver?.vehicleLabel || driver?.vehicleType || driver?.vehicleClass, driver?.vehiclePlate].filter(Boolean).join(" - ");
  return (
    <Card className="flex items-center gap-3 p-4">
      <div className="grid h-14 w-14 place-items-center overflow-hidden rounded-full bg-cream-2 text-coffee">
        {driver?.photo ? <img src={driver.photo} alt={driver.driverName || driver.name || "Driver"} className="h-full w-full object-cover" /> : <Bike className="h-6 w-6" />}
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-base font-bold text-coffee-dark">{driver?.driverName || driver?.name || "Driver assigned"}</h2>
        <p className="font-body text-sm text-muted">{vehicleText || "Vehicle details will appear here."}</p>
        {driver?.phone ? <p className="mt-0.5 font-body text-xs font-semibold text-muted">{driver.phone}</p> : null}
      </div>
      {driver?.rating ? <span className="font-body text-sm font-bold text-coffee">{driver.rating.toFixed(1)}</span> : null}
    </Card>
  );
}

function TrackingPanel({ order }: { order: ManagedOrder }) {
  const isDelivery = isDeliveryOrder(order);
  const { location, signal, isStale } = useOrderTracking(isDelivery ? order.orderId : undefined);
  const mapElementRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!mapElementRef.current || mapRef.current) {
      return;
    }

    const map = L.map(mapElementRef.current, {
      attributionControl: false,
      scrollWheelZoom: false,
      zoomControl: false
    }).setView([fallbackDeliveryLocation.lat, fallbackDeliveryLocation.lng], 12);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19
    }).addTo(map);
    L.control.zoom({ position: "bottomright" }).addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || !location) {
      return;
    }

    const nextPosition: L.LatLngExpression = [location.lat, location.lng];
    if (!markerRef.current) {
      markerRef.current = L.marker(nextPosition, { icon: driverMarkerIcon }).addTo(mapRef.current).bindPopup("Delivery guy");
    } else {
      markerRef.current.setLatLng(nextPosition);
    }
    mapRef.current.setView(nextPosition, 15, { animate: true });
  }, [location]);

  if (!isDelivery) {
    return null;
  }
  // console.log(location);

  return (
    <Card className="overflow-hidden">
      <div className="relative h-56 bg-cream-3">
        <div ref={mapElementRef} className="h-full w-full" aria-label="Delivery driver live location map" />
        {!location ? (
          <div className="absolute inset-x-4 top-4 rounded-lg bg-white/95 px-3 py-2 font-body text-xs font-bold text-coffee shadow-ambient">
            Waiting for driver location...
          </div>
        ) : null}
      </div>
      <div className="p-4">
        <h2 className="font-display text-base font-bold text-coffee-dark">Live Tracking</h2>
        {/* <p className="mt-1 font-body text-sm text-muted">
          {  location ? `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}` : "Waiting for driver location..."}
        </p> */}
        <p className="mt-1 font-body text-xs font-semibold text-coffee">{isStale ? "Last known location" : signal}</p>
      </div>
    </Card>
  );
}

function CodePanel({ order }: { order: ManagedOrder }) {
  const isDelivery = isDeliveryOrder(order);
  const code = isDelivery ? order.deliveryHandoffCode : order.takeawayPickupCode;
  // console.log("CodePanel order:", order);
  if (!code) {
    return null;
  }
  return (
    <Card className="p-5 text-center">
      <p className="font-body text-xs font-bold  uppercase tracking-wide text-muted">{isDelivery ? "Delivery handoff code" : "Pickup code"}</p>
      <p className="mt-2 font-display text-4xl px-3 py-1 flex self-center justify-self-center w-fit border-4 border-dashed  border-coffee rounded-xl  text-center font-bold tracking-widest text-coffee-dark">{code}</p>
      <p className="mt-2 font-body text-sm text-muted">{isDelivery ? "Show this to your driver." : "Show this at the counter."}</p>
    </Card>
  );
}

function FeeBreakdownPanel({ feeBreakdown, totalAmount }: { feeBreakdown?: FeeBreakdown; totalAmount?: number }) {
  const visibleFeeEntries = feeBreakdown
    ? Object.entries(feeBreakdown).filter(([, value]) => {
        if (typeof value === "number") {
          return value !== 0;
        }

        if (typeof value === "string") {
          const numericValue = Number(value);
          return Number.isNaN(numericValue) ? value.trim() !== "" : numericValue !== 0;
        }

        return Boolean(value);
      })
    : [];

  if (!visibleFeeEntries.length && typeof totalAmount !== "number") {
    return null;
  }
  return (
    <Card className="space-y-3 p-4">
      <h2 className="font-display text-base font-bold text-coffee-dark">Fee Breakdown</h2>
      {visibleFeeEntries.map(([key, value]) => (
        <div key={key} className="flex justify-between gap-4 font-body text-sm text-muted">
          <span>{key.replace(/([A-Z])/g, " $1")}</span>
          <span className="font-semibold text-coffee-dark">{typeof value === "number" ? money(value) : value}</span>
        </div>
      ))}
      {typeof totalAmount === "number" ? (
        <div className="flex justify-between border-t border-line pt-3 font-display text-lg font-bold text-coffee-dark">
          <span>Total</span>
          <span>{money(totalAmount)}</span>
        </div>
      ) : null}
    </Card>
  );
}

function RatingModal({ isOpen, order, onClose }: { isOpen: boolean; order: ManagedOrder; onClose: () => void }) {
  const [restaurantRating, setRestaurantRating] = useState(0);
  const [driverRating, setDriverRating] = useState(0);
  const [comment, setComment] = useState("");
  const isDelivery = isDeliveryOrder(order);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!restaurantRating || (isDelivery && !driverRating)) {
      toast.error("Select a rating first");
      return;
    }
    submitRating({
      orderId: order.orderId,
      restaurantRating,
      driverRating: isDelivery ? driverRating : undefined,
      comment: comment.trim() || undefined
    });
    onClose();
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Rate Your Order">
      <form className="space-y-5" onSubmit={submit}>
        <StarPicker label="Restaurant" value={restaurantRating} onChange={setRestaurantRating} />
        {isDelivery ? <StarPicker label="Driver" value={driverRating} onChange={setDriverRating} /> : null}
        <textarea className="h-28 w-full resize-none rounded-xl border border-line bg-cream-2 p-3 font-body text-sm outline-none focus:border-gold" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Write your review here (optional)..." />
        <Button fullWidth>Submit Review</Button>
        <Button type="button" fullWidth variant="ghost" onClick={onClose}>Skip</Button>
      </form>
    </Modal>
  );
}

function StarPicker({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <div>
      <p className="mb-2 font-body text-sm font-bold text-coffee-dark">{label}</p>
      <div className="flex justify-center gap-2">
        {[1, 2, 3, 4, 5].map((rating) => (
          <button key={rating} type="button" className="text-coffee transition-transform active:scale-90" onClick={() => onChange(rating)} aria-label={`${label} ${rating} stars`}>
            <Star className={`h-8 w-8 ${rating <= value ? "fill-coffee text-coffee" : "text-line"}`} />
          </button>
        ))}
      </div>
    </div>
  );
}
