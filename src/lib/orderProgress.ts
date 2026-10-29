import type { OrderLifecycleStatus } from "../stores/orderStore";

export const orderProgressSteps = [
  { id: "placed", label: "Order placed" },
  { id: "searching", label: "Looking for driver" },
  { id: "preparing", label: "Preparing" },
  { id: "completed", label: "Completed" },
] as const;

export type OrderProgressStage = (typeof orderProgressSteps)[number]["id"];

export function getOrderProgressStage(status: OrderLifecycleStatus, delivery: boolean, searching = false): OrderProgressStage | null {
  switch (status) {
    case "idle":
    case "cancelled":
      return null;
    case "pending":
      return delivery && searching ? "searching" : "placed";
    case "restaurant_accepted_request":
    case "driver_found":
    case "payment_pending":
    case "payment_failed":
      return delivery ? "searching" : "placed";
    case "cooking":
    case "ready_for_pickup":
    case "picked_up":
      return "preparing";
    case "delivered":
    case "completed":
      return "completed";
  }
}
