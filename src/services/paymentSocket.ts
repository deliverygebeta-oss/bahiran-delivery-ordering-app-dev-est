import { emitSocket, emitSocketWithAck } from "./socket";

export type PaymentMethodKind = "internal" | "redirect" | "client_secret";

export type PaymentMethod = {
  method: string;
  kind: PaymentMethodKind | string;
  label: string;
  currency?: string;
  description?: string;
  available: boolean;
};

export type PaymentMethodsResponse = {
  success: boolean;
  methods: PaymentMethod[];
  default?: string;
  error?: string;
};

export type WalletPaymentAck = {
  success: boolean;
  error?: string;
  message?: string;
  code?: string;
};

export function initiatePayment(payload: { orderId: string; method?: string }) {
  emitSocket("payment:initiate", payload);
}

export function getPaymentMethods() {
  return emitSocketWithAck<PaymentMethodsResponse, Record<string, never>>("payment:methods", {});
}

export function payWithWallet(orderId: string) {
  return emitSocketWithAck<WalletPaymentAck, { orderId: string }>("payment:payWithWallet", { orderId });
}

export function verifyPayment(orderId: string) {
  emitSocket("payment:verify", { orderId });
}

export function markPaymentFailed(orderId: string, error: string) {
  emitSocket("payment:failed", { orderId, error });
}
