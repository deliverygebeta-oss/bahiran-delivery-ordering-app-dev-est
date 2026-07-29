import { emitSocket, emitSocketWithAck } from "./socket";
import { useOrderStore } from "../stores/orderStore";

export type PlaceOrderPayload = {
  restaurantId: string;
  items: Array<{
    menuItemId: string;
    quantity: number;
  }>;
  orderType: "delivery" | "takeaway" | "dine_in";
  deliveryAddress?: {
    address: string;
    location: { lat: number; lng: number };
    addressId?: string;
  };
  tableNumber?: string;
  tipAmount?: number;
  preferredVehicleClass?: "motor" | "bicycle" | "car";
  couponCode?: string;
};

export type PlaceOrderAck = {
  success: boolean;
  orderId?: string;
  orderCode?: string;
  orderType?: "delivery" | "takeaway" | "dine_in";
  totalAmount?: number;
  feeBreakdown?: Record<string, number | string | undefined>;
  discountAmount?: number;
  code?: string;
  couponApplied?: {
    code: string;
    discountAmount: number;
  };
  error?: string;
};

export type IncreaseTipAck = {
  success: boolean;
  error?: string;
};

export function placeOrder(payload: PlaceOrderPayload) {
  return emitSocketWithAck<PlaceOrderAck, PlaceOrderPayload>("order:place", payload).then((ack) => {
    if (ack.success && ack.orderId) {
      useOrderStore.getState().upsertOrder({
        orderId: ack.orderId,
        status: "pending",
        orderCode: ack.orderCode,
        orderType: ack.orderType,
        totalAmount: ack.totalAmount,
        feeBreakdown: ack.feeBreakdown,
        discountAmount: ack.couponApplied?.discountAmount ?? ack.discountAmount,
        lastEvent: "order:place"
      });
    }
    return ack;
  });
}

export function cancelOrder(orderId: string) {
  return emitSocketWithAck<{ success: boolean; error?: string }, { orderId: string }>("order:cancel", { orderId });
}

export function increaseTip(orderId: string, newTipAmount: number) {
  return emitSocketWithAck<IncreaseTipAck, { orderId: string; newTipAmount: number }>("order:increaseTip", { orderId, newTipAmount });
}

export function submitRating(payload: { orderId: string; restaurantRating: number; driverRating?: number; comment?: string }) {
  emitSocket("order:submitRating", payload);
}

export function reportIssue(payload: { orderId: string; issue: string; requestRefund?: boolean }) {
  emitSocket("order:reportIssue", payload);
}
