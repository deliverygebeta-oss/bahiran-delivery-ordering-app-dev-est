import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { increaseTip } from "../../services/orderSocket";
import { type ManagedOrder, useOrderStore } from "../../stores/orderStore";

const tipOptions = [30, 50, 100];

export function GlobalDriverNotFoundPrompt() {
  const ordersById = useOrderStore((state) => state.ordersById);
  const upsertOrder = useOrderStore((state) => state.upsertOrder);
  const [pendingTip, setPendingTip] = useState<number | null>(null);
  const [dismissedPrompts, setDismissedPrompts] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem("dismissedDriverNotFoundPrompts");
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  });

  const driverNotFoundOrder = useMemo(
    () =>
      Object.values(ordersById)
        .filter((order) => {
          const wasDismissed = dismissedPrompts[order.orderId] === order.updatedAt;
          return order.lastEvent === "order:driverNotFound" && !wasDismissed;
        })
        .sort((a, b) => b.updatedAt - a.updatedAt)[0],
    [dismissedPrompts, ordersById]
  );

  function handleDismiss(order: ManagedOrder) {
    const next = { ...dismissedPrompts, [order.orderId]: order.updatedAt };
    setDismissedPrompts(next);
    try {
      localStorage.setItem("dismissedDriverNotFoundPrompts", JSON.stringify(next));
    } catch (e) {
      // ignore localStorage errors
    }
  }

  async function onIncreaseTip(order: ManagedOrder, newTipAmount: number) {
    try {
      setPendingTip(newTipAmount);
      const ack = await increaseTip(order.orderId, newTipAmount);
      if (!ack.success) {
        toast.error(ack.error || "Unable to restart driver search");
        return;
      }

      upsertOrder({
        orderId: order.orderId,
        status: "restaurant_accepted_request",
        feeBreakdown: {
          ...order.feeBreakdown,
          tipAmount: newTipAmount
        },
        searchProgress: undefined,
        cancellationReason: undefined,
        lastEvent: "order:driverSearchRestarted"
      });
      toast.success(newTipAmount > 0 ? "Searching again with new tip" : "Searching again");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to restart driver search");
    } finally {
      setPendingTip(null);
    }
  }

  return (
    <AnimatePresence>
      {driverNotFoundOrder ? (
        <motion.div
          className="fixed inset-x-0 bottom-24 z-[68] mx-auto w-full max-w-[480px] px-5"
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 18, scale: 0.98 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
          <section className="relative rounded-[20px] bg-cream p-5 shadow-ambient">
            <button
              type="button"
              className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-cream-2 text-coffee transition active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
              onClick={() => handleDismiss(driverNotFoundOrder)}
              aria-label="Close no drivers prompt"
            >
              <X className="h-8 w-8" />
            </button>
            <h2 className="pr-10 font-display text-base font-bold text-coffee-dark">No drivers available</h2>
            <p className="mt-3 font-body text-sm leading-5 text-muted">
              {driverNotFoundOrder.cancellationReason || "No drivers available in your area. Increase your tip to search again."}
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {tipOptions.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  className="min-h-12 rounded-xl bg-coffee px-3 font-body text-sm font-extrabold text-white transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
                  disabled={pendingTip !== null}
                  onClick={() => onIncreaseTip(driverNotFoundOrder, amount)}
                >
                  {pendingTip === amount ? "Searching..." : `${amount}birr`}
                </button>
              ))}
            </div>
          </section>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
