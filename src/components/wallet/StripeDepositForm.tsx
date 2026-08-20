import { PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { AlertCircle, CreditCard } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "../ui/Button";
import { pollWalletDepositStatus } from "../../services/walletDepositStatus";
import { useWalletStore } from "../../stores/walletStore";

type StripeDepositFormProps = {
  paymentIntentId: string;
  onReceived: (message?: string) => void;
  onError: (message: string) => void;
};

export function StripeDepositForm({ paymentIntentId, onReceived, onError }: StripeDepositFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [message, setMessage] = useState<string | null>(null);
  const depositState = useWalletStore((state) => state.depositState);
  const setDepositState = useWalletStore((state) => state.setDepositState);
  const markDepositFailed = useWalletStore((state) => state.markDepositFailed);

  async function submitPayment() {
    if (!stripe || !elements) {
      return;
    }

    setMessage(null);
    setDepositState("confirming_payment");

    const { error, paymentIntent } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}/wallet`
      },
      redirect: "if_required"
    });

    if (error) {
      const nextMessage = error.message || "Unable to confirm this payment.";
      setMessage(nextMessage);
      markDepositFailed();
      onError(nextMessage);
      return;
    }

    if (paymentIntent?.status === "succeeded") {
      setDepositState("crediting_wallet");
      onReceived("Payment received — crediting your wallet...");
      const result = await pollWalletDepositStatus(paymentIntent.id || paymentIntentId);
      if (!result.credited) {
        onReceived("Your payment was received and is still being processed. Your wallet will update automatically.");
      } else {
        toast.success("Money added to your wallet.");
        onReceived("Money added to your wallet.");
      }
      return;
    }

    if (paymentIntent?.status === "processing") {
      setDepositState("processing");
      onReceived("Payment is processing. We'll update your wallet when it completes.");
      return;
    }

    if (paymentIntent?.status) {
      setDepositState("processing");
      onReceived("Payment is still processing.");
    }
  }

  const isBusy = depositState === "confirming_payment" || depositState === "crediting_wallet";

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-line/70 bg-white p-3">
        <PaymentElement />
      </div>
      {message ? (
        <div className="flex gap-2 rounded-xl bg-red-50 p-3 font-body text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{message}</p>
        </div>
      ) : null}
      <Button type="button" fullWidth loading={isBusy} disabled={!stripe || !elements || isBusy} onClick={submitPayment}>
        <CreditCard className="h-4 w-4" />
        Pay
      </Button>
    </div>
  );
}
