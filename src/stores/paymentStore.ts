import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { isPaymentOrderId } from "../lib/paymentEligibility";

export type PendingPayment = { orderId: string; txRef: string; method: "telebirr"; at: number };
export const PENDING_PAYMENT_KEY = "bahiran_chapa_pending";
export const PENDING_PAYMENT_TTL = 30 * 60 * 1000;

export function readPendingPayment(): PendingPayment | null {
  try {
    const raw = localStorage.getItem(PENDING_PAYMENT_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (!value || !isPaymentOrderId(value.orderId) || typeof value.txRef !== "string" || !value.txRef.trim() ||
      value.method !== "telebirr" || !Number.isFinite(value.at) || value.at > Date.now() || Date.now() - value.at >= PENDING_PAYMENT_TTL) {
      localStorage.removeItem(PENDING_PAYMENT_KEY);
      return null;
    }
    return value as PendingPayment;
  } catch {
    try { localStorage.removeItem(PENDING_PAYMENT_KEY); } catch { /* Storage may be disabled. */ }
    return null;
  }
}

export function savePendingPayment(value: PendingPayment, replaceReference?: string) {
  if (!isPaymentOrderId(value.orderId) || !value.txRef.trim() || !Number.isFinite(value.at)) {
    throw new Error("Invalid pending payment details.");
  }
  const current = readPendingPayment();
  const replacing = current?.orderId === value.orderId && current.txRef === replaceReference;
  if (current && (current.orderId !== value.orderId || (current.txRef !== value.txRef && !replacing))) {
    throw new Error("Another payment is awaiting confirmation. Verify it before starting a new payment.");
  }
  // A storage failure must stop navigation: otherwise payment cannot be recovered.
  const next = replacing ? { ...value, at: current!.at } : current ?? value;
  localStorage.setItem(PENDING_PAYMENT_KEY, JSON.stringify(next));
  usePaymentStore.setState({ pendingPayment: next });
}

export function clearPendingPayment(orderId: string, txRef?: string) {
  const current = readPendingPayment();
  if (current?.orderId !== orderId || (txRef && current.txRef !== txRef)) return;
  try { localStorage.removeItem(PENDING_PAYMENT_KEY); } catch { return; }
  usePaymentStore.setState({ pendingPayment: null });
}

type PaymentState = {
  pendingPayment: PendingPayment | null;
  checkoutUrl: string | null;
  checkoutOrderId: string | null;
  openCheckout: (url: string, orderId?: string) => void;
  closeCheckout: () => void;
};

export const usePaymentStore = create<PaymentState>()(
  persist(
    (set) => ({
      pendingPayment: readPendingPayment(),
      checkoutUrl: null,
      checkoutOrderId: null,
      openCheckout: (url, orderId) => set({ checkoutUrl: url, checkoutOrderId: orderId ?? null }),
      closeCheckout: () => set({ checkoutUrl: null, checkoutOrderId: null })
    }),
    {
      name: "bahiran-payment-checkout",
      partialize: (state) => ({ checkoutUrl: state.checkoutUrl, checkoutOrderId: state.checkoutOrderId }),
      storage: createJSONStorage(() => localStorage)
    }
  )
);
