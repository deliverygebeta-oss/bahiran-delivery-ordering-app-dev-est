import { hasPayableStatus } from "../../lib/paymentEligibility";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useMemo, useState } from "react";
import { useOrderStore } from "../../stores/orderStore";
import { useAuthStore } from "../../stores/authStore";
import { PaymentRequiredCard } from "./PaymentRequiredCard";

const DISMISSED_PAYMENT_PROMPTS_KEY = "dismissedPaymentPrompts";

function readDismissedPaymentPrompts() {
  if (typeof window === "undefined") {
    return {} as Record<string, number>;
  }

  try {
    const raw = window.localStorage.getItem(DISMISSED_PAYMENT_PROMPTS_KEY);
    if (!raw) {
      return {} as Record<string, number>;
    }

    const parsed = JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, number>) : ({} as Record<string, number>);
  } catch {
    return {} as Record<string, number>;
  }
}

export function GlobalPaymentPrompt() {
  const authenticated = useAuthStore((state) => state.isAuthenticated && !state.isInitializing);
  const ordersById = useOrderStore((state) => state.ordersById);
  const [dismissedPayments, setDismissedPayments] = useState<Record<string, number>>(() => readDismissedPaymentPrompts());
  const paymentOrder = useMemo(
    () =>
      (authenticated ? Object.values(ordersById) : [])
        .filter((order) => {
          const hasPaymentStatus = hasPayableStatus(order);
          const hasActiveDeadline = order.paymentTimeoutDeadline === undefined || order.paymentTimeoutDeadline > Date.now();
          const wasDismissed = order.orderId in dismissedPayments &&
            (order.paymentTimeoutDeadline === undefined || dismissedPayments[order.orderId] === order.paymentTimeoutDeadline);
          return hasPaymentStatus && hasActiveDeadline && !wasDismissed;
        })
        .sort((a, b) => (a.paymentTimeoutDeadline ?? 0) - (b.paymentTimeoutDeadline ?? 0))[0],
    [authenticated, dismissedPayments, ordersById]
  );

  function handleDismiss(orderId: string, deadline?: number) {
    const next = { ...dismissedPayments, [orderId]: deadline ?? Date.now() };
    setDismissedPayments(next);

    try {
      window.localStorage.setItem(DISMISSED_PAYMENT_PROMPTS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }

  return (
    <AnimatePresence>
      {paymentOrder ? (
        <motion.div
          className="fixed inset-0 z-[70] grid place-items-center bg-coffee-dark/35 p-5 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="w-full max-w-sm rounded-[24px] bg-white p-3 shadow-ambient"
            initial={{ opacity: 0, y: 26, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex justify-end px-1 pb-1">
              <button
                className="grid h-9 w-9 place-items-center rounded-full bg-cream-2 text-coffee focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
                type="button"
                onClick={() => handleDismiss(paymentOrder.orderId, paymentOrder.paymentTimeoutDeadline)}
                aria-label="Close payment prompt"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <PaymentRequiredCard order={paymentOrder} framed={false} />
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
