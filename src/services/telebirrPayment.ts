import { Capacitor } from "@capacitor/core";
import { toast } from "sonner";
import { createTelebirrCheckout, createTelebirrInApp, paymentErrorMessage } from "../api/telebirr";
import { isOrderPayable } from "../lib/paymentEligibility";
import { hasTelebirrPlugin, TelebirrPay } from "../native/telebirr";
import { openPaymentUrl } from "../native/paymentBrowser";
import { useAuthStore } from "../stores/authStore";
import { type ManagedOrder, useOrderStore } from "../stores/orderStore";
import { clearPendingPayment, readPendingPayment, savePendingPayment, usePaymentStore } from "../stores/paymentStore";
import { confirmPayment, verifyPayment } from "./paymentSocket";

let initializing = false;
export function isTelebirrInitializing() { return initializing; }

// Intentionally not async: popup creation happens synchronously in the click gesture.
export function startTelebirrPayment(order: ManagedOrder): Promise<void> {
  if (initializing) return Promise.resolve();
  if (!useAuthStore.getState().isAuthenticated) return Promise.reject(new Error("Please sign in to pay."));
  if (!isOrderPayable(useOrderStore.getState().ordersById[order.orderId] ?? order)) return Promise.reject(new Error("This order is no longer payable."));
  if (readPendingPayment()) return Promise.reject(new Error("A payment is awaiting confirmation. Use I've completed payment before trying again."));
  initializing = true;
  const native = hasTelebirrPlugin();
  let popup: Window | null = null;
  if (!Capacitor.isNativePlatform()) {
    try { popup = window.open("", "_blank"); if (popup) popup.opener = null; } catch { /* Same-tab fallback below. */ }
  }
  let fallbackReference: string | undefined;
  const save = (txRef: string) => savePendingPayment({ orderId: order.orderId, txRef, method: "telebirr", at: Date.now() }, fallbackReference);
  return (async () => {
    try {
      if (native) {
        const data = await createTelebirrInApp(order.orderId);
        if ("alreadyPaid" in data) { await confirmPayment(order.orderId); return; }
        save(data.txRef);
        const result = await TelebirrPay.pay({ appId: data.appId, shortCode: data.shortCode, receiveCode: data.receiveCode });
        const code = Number(result.code);
        if (Number.isInteger(code) && code >= 0) { await verifyPayment(order.orderId, data.txRef, "silent-pending"); return; }
        if (code === -3) { clearPendingPayment(order.orderId, data.txRef); toast.info("Payment cancelled."); return; }
        if (code === -10 || code === -11) {
          // Keep recovery until web initialization succeeds; replace only this exact attempt.
          fallbackReference = data.txRef;
          toast.info("Telebirr app unavailable. Opening web checkout instead.");
        } else {
          throw new Error(result.message || (code === -2 ? "Telebirr rejected the payment parameters." : "Telebirr could not complete payment. Verify before trying again."));
        }
      }
      const data = await createTelebirrCheckout(order.orderId);
      if ("alreadyPaid" in data) { popup?.close(); await confirmPayment(order.orderId); return; }
      save(data.txRef);
      if (popup && !popup.closed) {
        popup.location.href = data.checkoutUrl;
        toast.info("Complete payment in the new tab, then tap I've completed payment.");
      }
      else await openPaymentUrl(data.checkoutUrl);
    } catch (error) {
      popup?.close();
      throw new Error(paymentErrorMessage(error));
    } finally { initializing = false; }
  })();
}

let recovery: Promise<void> | null = null;
export function resumePendingPayment(): Promise<void> {
  if (recovery) return recovery;
  const pending = readPendingPayment();
  usePaymentStore.setState({ pendingPayment: pending });
  if (!pending || !useAuthStore.getState().isAuthenticated) return Promise.resolve();
  recovery = verifyPayment(pending.orderId, pending.txRef, "quiet").then(() => {}).finally(() => { recovery = null; });
  return recovery;
}
