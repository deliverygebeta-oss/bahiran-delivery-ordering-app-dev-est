import { emitSocket } from "./socket";

export function initiatePayment(payload: { orderId: string; method?: string }) {
  emitSocket("payment:initiate", payload);
}

export function verifyPayment(orderId: string) {
  emitSocket("payment:verify", { orderId });
}

export function markPaymentFailed(orderId: string, error: string) {
  emitSocket("payment:failed", { orderId, error });
}
