import { emitSocket, emitSocketWithAck, getSocket, connectSocket } from "./socket";
import { toast } from "sonner";
import { getOrderById } from "../api/orders";
import { useAuthStore } from "../stores/authStore";
import { useOrderStore } from "../stores/orderStore";
import { clearPendingPayment, readPendingPayment, usePaymentStore } from "../stores/paymentStore";
import { orderNotificationRule, shouldAnnounceOrderNotification } from "./orderNotificationPolicy";
import { isTelebirrInitializing } from "./telebirrPayment";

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
  if (isTelebirrInitializing() || readPendingPayment()) { toast.info("Verify your pending Telebirr payment first."); return; }
  emitSocket("payment:initiate", payload);
}

export function getPaymentMethods() {
  return emitSocketWithAck<PaymentMethodsResponse, Record<string, never>>("payment:methods", {});
}

export function payWithWallet(orderId: string) {
  if (isTelebirrInitializing() || readPendingPayment()) return Promise.reject(new Error("Verify your pending Telebirr payment first."));
  return emitSocketWithAck<WalletPaymentAck, { orderId: string }>("payment:payWithWallet", { orderId });
}

export type VerificationMode = "manual" | "silent-pending" | "quiet";
export type PaymentVerification = {
  success: boolean; alreadyPaid?: boolean; recovered?: boolean;
  status?: string; code?: string; error?: string; message?: string;
};

export function waitForPaymentSocket(timeoutMs = 8000): Promise<void> {
  if (!useAuthStore.getState().isAuthenticated) return Promise.reject(new Error("Please sign in to verify payment."));
  connectSocket();
  const socket = getSocket();
  if (socket.connected) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const ready = () => { clearTimeout(timer); socket.off("connect", ready); resolve(); };
    const timer = setTimeout(() => { socket.off("connect", ready); reject(new Error("Connection unavailable. Your payment will be checked when you reconnect.")); }, timeoutMs);
    socket.on("connect", ready);
  });
}

export async function refreshPaymentOrder(orderId: string) {
  const order = await getOrderById(orderId);
  useOrderStore.getState().reconcileCurrentStatus({ orderId, status: order.status, orderType: order.orderType, orderCode: order.orderCode });
  const deadline = order.paymentDeadline == null ? undefined : typeof order.paymentDeadline === "number" ? order.paymentDeadline : Date.parse(order.paymentDeadline);
  useOrderStore.getState().upsertOrder({ orderId, totalAmount: order.totalAmount ?? order.total,
    ...(deadline !== undefined && Number.isFinite(deadline) ? { paymentTimeoutDeadline: deadline } : {}) });
}

export async function confirmPayment(orderId: string, txRef?: string) {
  clearPendingPayment(orderId, txRef);
  if (usePaymentStore.getState().checkoutOrderId === orderId) usePaymentStore.getState().closeCheckout();
  // Reconcile from the backend; do not invent a cooking transition for a late payment.
  try { await refreshPaymentOrder(orderId); } catch { emitSocket("order:rejoin", orderId); }
}

const verificationFlights = new Map<string, Promise<PaymentVerification>>();
export function verifyPayment(orderId: string, txRef?: string, mode: VerificationMode = "manual"): Promise<PaymentVerification> {
  const current = verificationFlights.get(orderId);
  if (current) return current;
  const pending = readPendingPayment();
  // Manual checks deliberately omit txRef: the backend selects the current attempt.
  const reference = txRef;
  const referenceToClear = reference ?? (pending?.orderId === orderId ? pending.txRef : undefined);
  const task = (async () => {
    try {
      await waitForPaymentSocket();
      let result = await emitSocketWithAck<PaymentVerification>("payment:verify", { orderId, ...(reference ? { txRef: reference } : {}) });
      if (reference && result?.success === false && /reference does not match|TX_REF_MISMATCH/i.test(`${result.error ?? ""} ${result.code ?? ""}`)) {
        clearPendingPayment(orderId, reference);
        // One retry only, using the backend's current reference for this authenticated order.
        result = await emitSocketWithAck<PaymentVerification>("payment:verify", { orderId });
      }
      if (!result || typeof result.success !== "boolean") throw new Error("Invalid payment verification response.");
      if (result.success) {
        await confirmPayment(orderId, referenceToClear);
        if (mode !== "quiet" && shouldAnnounceOrderNotification(orderId, orderNotificationRule("order:paymentComplete")!, "in-app")) {
          toast.success(result.message || "Payment confirmed.");
        }
      } else {
        const state = `${result.code ?? ""} ${result.status ?? ""} ${result.error ?? ""}`;
        const stale = /mismatch|does not match|stale|ORDER_NOT_FOUND|order not found/i.test(state);
        if (stale && referenceToClear) clearPendingPayment(orderId, referenceToClear);
        if (/failed/i.test(state)) {
          const order = useOrderStore.getState().ordersById[orderId];
          if (order && ["driver_found", "payment_pending", "payment_failed", "restaurant_accepted_request"].includes(order.status)) {
            useOrderStore.getState().upsertOrder({ orderId, status: "payment_failed", lastEvent: "payment:verify" });
          }
        }
        if (mode !== "quiet") {
          const text = mode === "silent-pending" && /pending|not complete/i.test(state)
            ? "Payment is still processing. We'll confirm it as soon as it clears."
            : result.error || result.message || "Payment is still processing. Please check again shortly.";
          if (/failed/i.test(state) && mode === "manual") toast.error(text);
          else toast.info(text);
        }
      }
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to verify payment. Please retry.";
      if (mode !== "quiet") toast.info(message);
      return { success: false, status: "disconnected", message };
    } finally { verificationFlights.delete(orderId); }
  })();
  verificationFlights.set(orderId, task);
  return task;
}

export function markPaymentFailed(orderId: string, error: string) {
  emitSocket("payment:failed", { orderId, error });
}
