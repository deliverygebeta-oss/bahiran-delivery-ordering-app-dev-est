import type { ManagedOrder } from "../stores/orderStore";

export function hasPayableStatus(order: ManagedOrder) {
  return ["driver_found", "payment_pending", "payment_failed"].includes(order.status) ||
    (order.status === "restaurant_accepted_request" &&
      (order.orderType === "takeaway" || order.orderType === "dine_in"));
}

export function isOrderPayable(order: ManagedOrder, now = Date.now()) {
  return hasPayableStatus(order) &&
    (order.paymentTimeoutDeadline === undefined || order.paymentTimeoutDeadline > now);
}

export function isPaymentOrderId(value: unknown): value is string {
  return typeof value === "string" && /^[a-f\d]{24}$/i.test(value);
}
