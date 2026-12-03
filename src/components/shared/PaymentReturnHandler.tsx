import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { verifyPayment } from "../../services/paymentSocket";
import { pollWalletDepositStatus } from "../../services/walletDepositStatus";
import { useOrderStore } from "../../stores/orderStore";
import { savePendingPayment, usePaymentStore } from "../../stores/paymentStore";
import { isPaymentOrderId } from "../../lib/paymentEligibility";
import { resumePendingPayment } from "../../services/telebirrPayment";
import { useAuthStore } from "../../stores/authStore";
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
  const consumed = useRef<string | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const checkoutOrderId = usePaymentStore((state) => state.checkoutOrderId);
  const closeCheckout = usePaymentStore((state) => state.closeCheckout);
  const activeOrderId = useOrderStore((state) => state.activeOrderId);
  const setDepositState = useWalletStore((state) => state.setDepositState);
  const setActivePaymentIntentId = useWalletStore((state) => state.setActivePaymentIntentId);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const signal = `${location.pathname}${location.search}`;
    if (consumed.current === signal) return;
    const telebirrRef = params.get("txRef");
    if (telebirrRef) {
      consumed.current = signal;
      const id = params.get("orderId");
      if (!isPaymentOrderId(id)) { toast.error("Invalid payment return order ID."); return; }
      try {
        savePendingPayment({ orderId: id, txRef: telebirrRef, method: "telebirr", at: Date.now() });
        if (useAuthStore.getState().isAuthenticated) void verifyPayment(id, telebirrRef, "silent-pending");
        else { toast.info("Please sign in to verify payment."); void resumePendingPayment(); }
      } catch (error) {
        toast.info(error instanceof Error ? error.message : "Unable to restore payment.");
      }
      params.delete("orderId");
      params.delete("txRef");
      for (const key of ["status", "payment_status", "paymentStatus"]) params.delete(key);
      const search = params.toString();
      navigate(`/orders/${id}${search ? `?${search}` : ""}${location.hash}`, { replace: true });
      return;
    }
    const walletPaymentIntentId = params.get("payment_intent");

    if (walletPaymentIntentId) {
      consumed.current = signal;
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
