import { ArrowLeft, ExternalLink } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { openPaymentUrl } from "../native/paymentBrowser";
import { usePaymentStore } from "../stores/paymentStore";

function safePaymentUrl(value: string | null) {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function PaymentCheckoutPage() {
  const [searchParams] = useSearchParams();
  const checkoutUrl = usePaymentStore((state) => state.checkoutUrl);
  const checkoutOrderId = usePaymentStore((state) => state.checkoutOrderId);
  const [opened, setOpened] = useState(false);
  const orderId = searchParams.get("orderId") || checkoutOrderId;
  const paymentUrl = useMemo(() => safePaymentUrl(checkoutUrl), [checkoutUrl]);

  useEffect(() => {
    if (!paymentUrl || opened) {
      return;
    }

    setOpened(true);
    const timer = window.setTimeout(() => {
      void openPaymentUrl(paymentUrl);
    }, 650);

    return () => window.clearTimeout(timer);
  }, [opened, paymentUrl]);

  return (
    <div className="min-h-[70vh] space-y-5 pt-4">
      <Link to={orderId ? `/orders/${orderId}` : "/orders"} className="inline-flex items-center gap-2 font-body text-sm font-bold text-coffee">
        <ArrowLeft className="h-4 w-4" />
        Back to order
      </Link>

      <Card className="space-y-5 p-5 text-center">
        <div>
          <h1 className="font-display text-xl font-bold text-coffee-dark">Opening secure payment</h1>
          <p className="mt-2 font-body text-sm leading-6 text-muted">
            The payment page will open as a full page. After payment, it will return you to Bahiran Delivery.
          </p>
        </div>

        {paymentUrl ? (
          <>
            <div className="rounded-xl bg-cream-2 px-3 py-2 text-left font-body text-xs font-semibold text-muted">
              <p className="truncate">{paymentUrl}</p>
            </div>
            <Button fullWidth onClick={() => void openPaymentUrl(paymentUrl)}>
              <ExternalLink className="h-4 w-4" />
              Open Payment Page
            </Button>
          </>
        ) : (
          <div className="rounded-xl bg-red-50 p-3 font-body text-sm font-semibold text-red-700">
            Payment link is not available. Go back to your order and tap Pay now again.
          </div>
        )}
      </Card>
    </div>
  );
}
