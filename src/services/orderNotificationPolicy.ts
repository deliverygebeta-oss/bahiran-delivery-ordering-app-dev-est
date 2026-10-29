import type { OrderType } from "../stores/orderStore";

type NotificationRule = { key: string; title?: string };

// Keep the detailed order state, but announce only customer-facing milestones.
export function orderNotificationRule(event?: string, orderType?: OrderType): NotificationRule | null {
  switch (event) {
    case "order:created":
      return { key: "placed", title: "Order placed" };
    case "order:restaurantAcceptedRequest":
    case "order:driverSearchRestarted":
      return orderType === "delivery" ? { key: "searching", title: "Looking for driver" } : null;
    case "order:driverFound":
    case "order:driverConfirmed":
    case "order:paymentUnlocked":
    case "order:awaitingUserPayment":
    case "order:proceedToPayment":
      return { key: "payment-required", title: "Payment required" };
    case "order:paymentComplete":
    case "order:cookingStarted":
      return { key: "preparing", title: "Preparing" };
    case "order:preparationDone":
    case "order:foodReady":
      return orderType === "takeaway" ? { key: "pickup-ready", title: "Ready for pickup" } : null;
    case "order:delivered":
    case "order:completed":
    case "order:customerHandoffVerified":
      return { key: "completed", title: "Completed" };
    case "order:sentToRestaurant":
    case "order:pickedUp":
    case "order:driverPickedUp":
    case "order:ratingPrompt":
      return null;
    default:
      // Failures, refunds, and other actionable messages are still delivered.
      return { key: event ?? "unknown" };
  }
}

// Separate channels let a socket update populate the inbox even if a push
// already displayed the native alert. Native push/socket duplicates share a key.
export function createOrderNotificationGate() {
  const seen = new Map<string, number>();
  return (orderId: string | undefined, rule: NotificationRule, channel: "in-app" | "native", now = Date.now()) => {
    if (!orderId || rule.key === "unknown") return true;
    const key = `${channel}:${orderId}:${rule.key}`;
    const previous = seen.get(key);
    const milestone = ["placed", "searching", "payment-required", "preparing", "pickup-ready", "completed"].includes(rule.key);
    const quietPeriod = milestone ? 24 * 60 * 60 * 1000 : 10_000;
    if (previous !== undefined && now - previous < quietPeriod) return false;
    seen.delete(key);
    seen.set(key, now);
    if (seen.size > 1000) seen.delete(seen.keys().next().value!);
    return true;
  };
}

export const shouldAnnounceOrderNotification = createOrderNotificationGate();
