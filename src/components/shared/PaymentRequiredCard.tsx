import { CreditCard } from "lucide-react";
import { useEffect, useState } from "react";
import { initiatePayment, markPaymentFailed, verifyPayment } from "../../services/paymentSocket";
import type { ManagedOrder } from "../../stores/orderStore";
import { usePaymentStore } from "../../stores/paymentStore";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";

function formatCountdown(ms: number) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function PaymentRequiredCard({ order, framed = true }: { order: ManagedOrder; framed?: boolean }) {
  const [now, setNow] = useState(Date.now());
  const [isOpeningCheckout, setIsOpeningCheckout] = useState(false);
  const checkoutUrl = usePaymentStore((state) => state.checkoutUrl);
  const checkoutOrderId = usePaymentStore((state) => state.checkoutOrderId);
  const remainingMs = order.paymentTimeoutDeadline ? order.paymentTimeoutDeadline - now : undefined;
  const isExpired = typeof remainingMs === "number" && remainingMs <= 0;
  const Container = framed ? Card : "div";

  useEffect(() => {
    if (!order.paymentTimeoutDeadline || isExpired) {
      return;
    }

    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [isExpired, order.paymentTimeoutDeadline]);

  useEffect(() => {
    if (checkoutUrl && checkoutOrderId === order.orderId) {
      setIsOpeningCheckout(false);
    }
  }, [checkoutOrderId, checkoutUrl, order.orderId]);

  useEffect(() => {
    setIsOpeningCheckout(false);
  }, [order.orderId, order.status]);

  function onPayNow() {
    setIsOpeningCheckout(true);
    initiatePayment({ orderId: order.orderId });
  }

  return (
    <Container className="space-y-4 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-coffee-dark">Payment</h2>
          <p className="mt-1 font-body text-xs leading-5 text-muted">
            {isExpired ? "The payment window has expired." : "Driver confirmed. Complete payment before the timer ends."}
          </p>
        </div>
        {typeof remainingMs === "number" ? (
          <div className={`shrink-0 rounded-2xl px-3 py-2 text-center ${isExpired ? "bg-red-50 text-red-700" : "bg-coffee text-white"}`}>
            <p className="font-body text-[10px] font-bold uppercase">Time left</p>
            <p className="font-display text-lg font-extrabold leading-none">{formatCountdown(remainingMs)}</p>
          </div>
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button onClick={onPayNow} disabled={isExpired} loading={isOpeningCheckout}>
          <CreditCard className="h-4 w-4" />
          {isOpeningCheckout ? "Opening..." : "Pay now"}
        </Button>
        <Button variant="secondary" onClick={() => verifyPayment(order.orderId)} disabled={isOpeningCheckout}>
          Verify
        </Button>
      </div>
      {isOpeningCheckout ? (
        <p className="rounded-xl bg-cream-2 px-3 py-2 text-center font-body text-xs font-semibold text-muted">
          Preparing secure payment checkout...
        </p>
      ) : null}
      <Button fullWidth variant="ghost" onClick={() => markPaymentFailed(order.orderId, "User closed checkout")} disabled={isOpeningCheckout}>
        I closed checkout
      </Button>
    </Container>
  );
}
