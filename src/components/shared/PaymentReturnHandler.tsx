import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { verifyPayment } from "../../services/paymentSocket";
import { pollWalletDepositStatus } from "../../services/walletDepositStatus";
import { useOrderStore } from "../../stores/orderStore";
import { usePaymentStore } from "../../stores/paymentStore";
import { useWalletStore } from "../../stores/walletStore";

const paymentReturnPaths = ["/payment/return", "/payment/callback", "/payment/success"];

function hasPaymentReturnSignal(pathname: string, params: URLSearchParams) {
  if (paymentReturnPaths.includes(pathname)) {
    return true;
  }

  const status = params.get("status") || params.get("payment_status") || params.get("paymentStatus");
  const hasReference = Boolean(params.get("tx_ref") || params.get("trx_ref") || params.get("reference") || params.get("transaction_id"));

  return hasReference || /^(success|completed|paid|failed|cancelled)$/i.test(status ?? "");
}

export function PaymentReturnHandler() {
  const location = useLocation();
  const navigate = useNavigate();
  const checkoutOrderId = usePaymentStore((state) => state.checkoutOrderId);
  const closeCheckout = usePaymentStore((state) => state.closeCheckout);
  const activeOrderId = useOrderStore((state) => state.activeOrderId);
  const setDepositState = useWalletStore((state) => state.setDepositState);
  const setActivePaymentIntentId = useWalletStore((state) => state.setActivePaymentIntentId);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const walletPaymentIntentId = params.get("payment_intent");

    if (walletPaymentIntentId) {
      const redirectStatus = params.get("redirect_status");
      setActivePaymentIntentId(walletPaymentIntentId);
      setDepositState(redirectStatus === "processing" ? "processing" : "crediting_wallet");

      params.delete("payment_intent");
      params.delete("payment_intent_client_secret");
      params.delete("redirect_status");

      const nextSearch = params.toString();
      const nextUrl = `${location.pathname}${nextSearch ? `?${nextSearch}` : ""}${location.hash}`;
      window.history.replaceState(window.history.state, "", nextUrl);
      void pollWalletDepositStatus(walletPaymentIntentId).then((result) => {
        if (result.credited) {
          toast.success("Money added to your wallet.");
        }
      });
      return;
    }

    if (!hasPaymentReturnSignal(location.pathname, params)) {
      return;
    }

    const orderId = params.get("orderId") || params.get("order_id") || checkoutOrderId || activeOrderId;
    if (!orderId) {
      navigate("/orders", { replace: true });
      return;
    }

    verifyPayment(orderId);
    closeCheckout();
    navigate(`/orders/${orderId}`, { replace: true });
  }, [activeOrderId, checkoutOrderId, closeCheckout, location.hash, location.pathname, location.search, navigate, setActivePaymentIntentId, setDepositState]);

  return null;
}
