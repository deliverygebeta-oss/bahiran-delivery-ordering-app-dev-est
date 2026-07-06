import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useOrderStore } from "../../stores/orderStore";
import { PaymentRequiredCard } from "./PaymentRequiredCard";

export function GlobalPaymentPrompt() {
  const ordersById = useOrderStore((state) => state.ordersById);
  const [dismissedPayment, setDismissedPayment] = useState<{ orderId: string; deadline?: number } | null>(null);
  const paymentOrder = useMemo(
    () =>
      Object.values(ordersById)
        .filter((order) => {
          const hasPaymentStatus = order.status === "driver_found" || order.status === "payment_pending" || order.status === "payment_failed";
          const hasActiveDeadline = typeof order.paymentTimeoutDeadline === "number" && order.paymentTimeoutDeadline > Date.now();
          const wasDismissed = dismissedPayment?.orderId === order.orderId && dismissedPayment.deadline === order.paymentTimeoutDeadline;
          return hasPaymentStatus && hasActiveDeadline && !wasDismissed;
        })
        .sort((a, b) => (a.paymentTimeoutDeadline ?? 0) - (b.paymentTimeoutDeadline ?? 0))[0],
    [dismissedPayment, ordersById]
  );

  useEffect(() => {
    if (!dismissedPayment) {
      return;
    }

    const dismissedOrder = ordersById[dismissedPayment.orderId];
    if (!dismissedOrder || !["driver_found", "payment_pending", "payment_failed"].includes(dismissedOrder.status)) {
      setDismissedPayment(null);
    }
  }, [dismissedPayment, ordersById]);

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
                onClick={() => setDismissedPayment({ orderId: paymentOrder.orderId, deadline: paymentOrder.paymentTimeoutDeadline })}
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
