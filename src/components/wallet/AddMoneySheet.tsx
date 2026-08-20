import { Elements } from "@stripe/react-stripe-js";
import { AlertCircle, ArrowLeft, BadgeDollarSign, Loader2 } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { createDepositIntent, type DepositIntentResponse } from "../../api/wallet";
import { getStripePromise, getStripePublishableKey } from "../../lib/stripeConfig";
import { apiMessage, money, usdMoney } from "../../lib/utils";
import { useWalletStore } from "../../stores/walletStore";
import { BottomSheet } from "../ui/BottomSheet";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { StripeDepositForm } from "./StripeDepositForm";

type AddMoneySheetProps = {
  isOpen: boolean;
  onClose: () => void;
  onDepositsUnavailable: () => void;
};

function depositErrorMessage(error: unknown) {
  if (typeof error !== "object" || !error || !("response" in error)) {
    return apiMessage(error);
  }

  const response = (error as { response?: { status?: number; data?: { code?: string; message?: string; error?: string } } }).response;
  const status = response?.status;
  const code = response?.data?.code;

  if (status === 403 && code === "WALLET_DISPUTE_HOLD") {
    return "Wallet top-ups are currently disabled for this account. Please contact support.";
  }
  if (status === 404) {
    return "Unable to process this wallet deposit.";
  }
  if (status === 429) {
    return "Too many deposit attempts. Please wait a minute and try again.";
  }
  if (status === 503 && code === "DEPOSITS_UNAVAILABLE") {
    return "Wallet deposits are currently unavailable.";
  }
  if (status === 400) {
    return response?.data?.message || response?.data?.error || "Enter an amount between $1 and $500.";
  }

  return apiMessage(error);
}

export function AddMoneySheet({ isOpen, onClose, onDepositsUnavailable }: AddMoneySheetProps) {
  const [amount, setAmount] = useState("");
  const [amountError, setAmountError] = useState<string | null>(null);
  const [intent, setIntent] = useState<DepositIntentResponse | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const depositState = useWalletStore((state) => state.depositState);
  const setDepositState = useWalletStore((state) => state.setDepositState);
  const setActivePaymentIntentId = useWalletStore((state) => state.setActivePaymentIntentId);
  const resetDeposit = useWalletStore((state) => state.resetDeposit);
  const publishableKey = getStripePublishableKey();
  const stripePromise = useMemo(() => getStripePromise(), [publishableKey]);
  const amountUsd = Number(amount);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setAmount("");
    setAmountError(null);
    setIntent(null);
    setStatusMessage(null);
    resetDeposit();
  }, [isOpen, resetDeposit]);

  function validateAmount() {
    if (!Number.isFinite(amountUsd)) {
      return "Enter a valid USD amount.";
    }
    if (amountUsd < 1) {
      return "Minimum wallet top-up is $1.";
    }
    if (amountUsd > 500) {
      return "Maximum wallet top-up is $500.";
    }
    return null;
  }

  async function submitAmount(event: FormEvent) {
    event.preventDefault();

    const validationError = validateAmount();
    if (validationError) {
      setAmountError(validationError);
      return;
    }

    setAmountError(null);
    setStatusMessage(null);
    setDepositState("creating_intent");

    try {
      const nextIntent = await createDepositIntent(amountUsd);
      setIntent(nextIntent);
      setActivePaymentIntentId(nextIntent.paymentIntentId);
      setDepositState("awaiting_payment");
    } catch (error) {
      const message = depositErrorMessage(error);
      setAmountError(message);
      setDepositState("failed");
      if (message === "Wallet deposits are currently unavailable.") {
        onDepositsUnavailable();
      }
    }
  }

  function handlePaymentError(message: string) {
    setStatusMessage(message);
    toast.error(message);
  }

  function handlePaymentReceived(message?: string) {
    if (message) {
      setStatusMessage(message);
    }
  }

  const isCreating = depositState === "creating_intent";
  const canStart = Boolean(publishableKey && stripePromise);
  const canClose = depositState !== "confirming_payment" && depositState !== "crediting_wallet";

  return (
    <BottomSheet isOpen={isOpen} title="Add Money" onClose={canClose ? onClose : () => undefined}>
      {!canStart ? (
        <div className="rounded-2xl bg-cream-2 p-4 font-body text-sm font-semibold text-coffee-dark">
          Wallet deposits are currently unavailable.
        </div>
      ) : null}

      {canStart && !intent ? (
        <form className="space-y-5" onSubmit={submitAmount}>
          <Input
            label="USD amount"
            type="number"
            min="1"
            max="500"
            step="0.01"
            inputMode="decimal"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
              setAmountError(null);
            }}
            leftIcon={<BadgeDollarSign className="h-5 w-5" />}
            error={amountError}
            placeholder="10.00"
          />
          <p className="font-body text-sm leading-6 text-muted">Your card is charged in USD. Your wallet credit is issued in ETB after the backend confirms the deposit.</p>
          <Button fullWidth loading={isCreating}>
            {isCreating ? "Creating secure payment" : "Continue"}
          </Button>
        </form>
      ) : null}

      {canStart && intent ? (
        <div className="space-y-5">
          <button
            type="button"
            className="inline-flex items-center gap-2 font-body text-sm font-semibold text-coffee"
            onClick={() => {
              setIntent(null);
              setStatusMessage(null);
              resetDeposit();
            }}
            disabled={!canClose}
          >
            <ArrowLeft className="h-4 w-4" />
            Change amount
          </button>

          <div className="space-y-2 rounded-2xl bg-cream-2 p-4 font-body text-sm text-coffee-dark">
            <p className="font-semibold">Charged: {usdMoney(amountUsd)} USD</p>
            <p>Estimated wallet credit: {money(intent.estimatedEtb)}</p>
            <p className="text-muted">Exchange rate: 1 USD ≈ {intent.fxRate.toLocaleString("en-US")} ETB</p>
          </div>

          {statusMessage ? (
            <div className="flex gap-2 rounded-xl bg-gold/10 p-3 font-body text-sm text-coffee-dark">
              {depositState === "crediting_wallet" ? <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
              <p>{statusMessage}</p>
            </div>
          ) : null}

          <Elements stripe={stripePromise} options={{ clientSecret: intent.clientSecret }}>
            <StripeDepositForm paymentIntentId={intent.paymentIntentId} onReceived={handlePaymentReceived} onError={handlePaymentError} />
          </Elements>
        </div>
      ) : null}
    </BottomSheet>
  );
}
