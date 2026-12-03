import { startTelebirrPayment } from "../../services/telebirrPayment";
import { isOrderPayable } from "../../lib/paymentEligibility";
import { CreditCard, Wallet } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getWalletSummary } from "../../api/wallet";
import { money } from "../../lib/utils";
import { getPaymentMethods, initiatePayment, payWithWallet, verifyPayment, type PaymentMethod } from "../../services/paymentSocket";
import type { ManagedOrder } from "../../stores/orderStore";
import { usePaymentStore } from "../../stores/paymentStore";
import { useWalletStore } from "../../stores/walletStore";
import { useSocketStore } from "../../stores/socketStore";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";

function formatCountdown(ms: number) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function PaymentRequiredCard({ order, framed = true }: { order: ManagedOrder; framed?: boolean }) {
  const actionLock = useRef(false);
  const [telebirrLoading, setTelebirrLoading] = useState(false);
  const [telebirrError, setTelebirrError] = useState<string | null>(null);
  const pendingPayment = usePaymentStore((state) => state.pendingPayment);
  const [now, setNow] = useState(Date.now());
  const [isOpeningCheckout, setIsOpeningCheckout] = useState(false);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [methodsLoading, setMethodsLoading] = useState(true);
  const connected = useSocketStore((state) => state.isConnected);
  const [walletLoading, setWalletLoading] = useState(true);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [walletPaymentMessage, setWalletPaymentMessage] = useState<string | null>(null);
  const [isPayingWithWallet, setIsPayingWithWallet] = useState(false);
  const [walletAttemptUncertain, setWalletAttemptUncertain] = useState(false);
  const checkoutUrl = usePaymentStore((state) => state.checkoutUrl);
  const checkoutOrderId = usePaymentStore((state) => state.checkoutOrderId);
  const walletBalance = useWalletStore((state) => state.balance);
  const setWalletBalance = useWalletStore((state) => state.setBalance);
  const remainingMs = order.paymentTimeoutDeadline ? order.paymentTimeoutDeadline - now : undefined;
  const isExpired = typeof remainingMs === "number" && remainingMs <= 0;
  const Container = framed ? Card : "div";
  const orderTotal = order.totalAmount;
  const walletMethod = useMemo(
    () => methods.find((method) => method.method === "wallet" && method.available),
    [methods]
  );
  const walletAvailable = Boolean(walletMethod);
  const hasKnownWalletBalance = typeof walletBalance === "number";
  const hasKnownOrderTotal = typeof orderTotal === "number";
  const hasEnoughWalletBalance =
    hasKnownWalletBalance &&
    (!hasKnownOrderTotal || walletBalance >= orderTotal);
  const amountNeeded =
    hasKnownWalletBalance && hasKnownOrderTotal
      ? Math.max(0, orderTotal - walletBalance)
      : null;
  const canUseWallet =
    walletAvailable &&
    !walletLoading &&
    !walletError &&
    hasEnoughWalletBalance &&
    !isExpired && !telebirrLoading && !pendingPayment && isOrderPayable(order) &&
    !isOpeningCheckout &&
    !isPayingWithWallet &&
    !walletAttemptUncertain;
  const isWalletActionLoading = methodsLoading || walletLoading || isPayingWithWallet;
  const canStartOtherPayment = !isExpired && !telebirrLoading && !pendingPayment && isOrderPayable(order) && !isOpeningCheckout && !isPayingWithWallet && !walletAttemptUncertain;

  const refreshWalletBalance = useCallback(async () => {
    setWalletLoading(true);
    setWalletError(null);
    try {
      const summary = await getWalletSummary();
      setWalletBalance(summary.currentBalance);
    } catch {
      setWalletError("Wallet balance is unavailable right now.");
    } finally {
      setWalletLoading(false);
    }
  }, [setWalletBalance]);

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
    setIsPayingWithWallet(false);
    setWalletAttemptUncertain(false);
    setWalletPaymentMessage(null);
  }, [order.orderId, order.status]);

  useEffect(() => {
    let active = true;
    setMethodsLoading(true);
    getPaymentMethods()
      .then((response) => {
        if (!active) return;
        setMethods(response.success ? response.methods.filter((method) => method.available) : []);
      })
      .catch(() => {
        if (active) {
          setMethods([]);
        }
      })
      .finally(() => {
        if (active) {
          setMethodsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [order.orderId, connected]);

  useEffect(() => {
    if (isExpired) {
      setWalletLoading(false);
      return;
    }

    void refreshWalletBalance();
  }, [isExpired, refreshWalletBalance, order.orderId]);

  async function onTelebirr() {
    if (!canStartOtherPayment || actionLock.current) return;
    actionLock.current = true;
    setTelebirrLoading(true);
    setTelebirrError(null);
    try { await startTelebirrPayment(order); }
    catch (error) { setTelebirrError(error instanceof Error ? error.message : "Unable to start payment."); }
    finally { actionLock.current = false; setTelebirrLoading(false); }
  }

  function onPayNow() {
    if (!canStartOtherPayment) {
      return;
    }
    setIsOpeningCheckout(true);
    initiatePayment({ orderId: order.orderId });
  }

  async function onPayWithWallet() {
    if (!canUseWallet) {
      return;
    }

    setIsPayingWithWallet(true);
    setWalletAttemptUncertain(false);
    setWalletPaymentMessage("Processing wallet payment...");

    try {
      const ack = await payWithWallet(order.orderId);
      if (!ack.success) {
        const message = walletPaymentFailureMessage(ack);
        setWalletPaymentMessage(message);
        setIsPayingWithWallet(false);
        await refreshWalletBalance();
        return;
      }

      setWalletPaymentMessage("Processing wallet payment...");
    } catch {
      setIsPayingWithWallet(false);
      setWalletAttemptUncertain(true);
      setWalletPaymentMessage("Payment confirmation was interrupted. Reconnect and verify the payment status.");
    }
  }

  return (
    <Container className="space-y-4 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-coffee-dark">Payment</h2>
          <p className="mt-1 font-body text-xs leading-5 text-muted">
            {isExpired ? "The payment window has expired." : "Your order is ready for payment. Complete payment before the deadline."}
          </p>
        </div>
        {typeof remainingMs === "number" ? (
          <div className={`shrink-0 rounded-2xl px-3 py-2 text-center ${isExpired ? "bg-red-50 text-red-700" : "bg-coffee text-white"}`}>
            <p className="font-body text-[10px] font-bold uppercase">Time left</p>
            <p className="font-display text-lg font-extrabold leading-none">{formatCountdown(remainingMs)}</p>
          </div>
        ) : null}
      </div>
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <p className="font-body text-xs font-bold uppercase tracking-wide text-muted">Choose payment method</p>
          {typeof orderTotal === "number" ? <p className="font-body text-xs font-bold text-coffee">Total {money(orderTotal)}</p> : null}
        </div>

        {methodsLoading ? (
          <p className="rounded-xl bg-cream-2 px-3 py-2 font-body text-xs font-semibold text-muted">Loading payment methods...</p>
        ) : null}

        {methods.some((method) => method.method === "telebirr" && method.available) ? (
          <Button fullWidth onClick={() => void onTelebirr()} disabled={!canStartOtherPayment} loading={telebirrLoading}>Pay with Telebirr</Button>
        ) : null}
        {telebirrError ? <p role="alert" className="font-body text-sm text-red-700">{telebirrError}</p> : null}
        {pendingPayment?.orderId === order.orderId ? <p className="font-body text-xs text-muted">Payment is awaiting backend confirmation. You can safely return here to verify.</p> : null}
        {pendingPayment && pendingPayment.orderId !== order.orderId ? (
          <a className="block font-body text-sm text-coffee underline" href={`/orders/${pendingPayment.orderId}`}>
            Verify the payment on your other order before starting a new payment.
          </a>
        ) : null}
        {walletAvailable ? (
          <div className="rounded-2xl border border-line/70 bg-white p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-body text-sm font-bold text-coffee-dark">
                  <Wallet className="h-4 w-4" />
                  {walletMethod?.label || "Wallet"}
                </p>
                <p className="mt-1 font-body text-xs font-semibold text-muted">
                  {walletLoading
                    ? "Loading wallet balance..."
                    : walletError
                      ? walletError
                      : `Balance: ${money(walletBalance ?? 0)}`}
                </p>
                {!walletLoading && !walletError && hasKnownOrderTotal && !hasEnoughWalletBalance ? (
                  <div className="mt-2 space-y-1">
                    <p className="font-body text-xs font-bold text-red-700">Insufficient wallet balance</p>
                    {amountNeeded !== null ? (
                      <p className="font-body text-xs font-semibold text-muted">Amount needed: {money(amountNeeded)}</p>
                    ) : null}
                    <button
                      type="button"
                      className="font-body text-xs font-bold text-coffee underline-offset-4 hover:underline"
                      onClick={() => window.location.assign("/wallet")}
                    >
                      Add money
                    </button>
                  </div>
                ) : null}
              </div>
              <Button
                type="button"
                size="sm"
                className="shrink-0"
                onClick={() => void onPayWithWallet()}
                disabled={!canUseWallet}
                loading={isWalletActionLoading}
              >
                Pay with Wallet
              </Button>
            </div>
            {walletPaymentMessage ? (
              <p className={`mt-3 rounded-xl px-3 py-2 font-body text-xs font-semibold ${walletAttemptUncertain ? "bg-gold/10 text-coffee-dark" : "bg-cream-2 text-muted"}`}>
                {walletPaymentMessage}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button onClick={onPayNow} disabled={!canStartOtherPayment} loading={isOpeningCheckout}>
          <CreditCard className="h-4 w-4" />
          {isOpeningCheckout ? "Opening..." : walletAvailable ? "Pay another way" : "Pay now"}
        </Button>
        <Button variant="secondary" onClick={() => verifyPayment(order.orderId)} disabled={isOpeningCheckout || isPayingWithWallet}>
          I've completed payment
        </Button>
      </div>
      {isOpeningCheckout ? (
        <p className="rounded-xl bg-cream-2 px-3 py-2 text-center font-body text-xs font-semibold text-muted">
          Preparing secure payment checkout...
        </p>
      ) : null}
    </Container>
  );
}

function walletPaymentFailureMessage(ack: { code?: string; message?: string; error?: string }) {
  const raw = ack.message || ack.error || "";
  const code = ack.code || "";

  if (/insufficient/i.test(code) || /insufficient/i.test(raw) || /balance/i.test(raw)) {
    return "Your wallet balance is not enough for this order.";
  }
  if (/expired/i.test(code) || /expired/i.test(raw) || /window/i.test(raw)) {
    return "Wallet payment is no longer available for this order.";
  }
  if (/already/i.test(code) || /already/i.test(raw)) {
    return "This order may already be paid. Please verify the payment status.";
  }

  return raw || "Unable to complete wallet payment. Please try another payment method.";
}
