import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { verifyPayment } from "../../services/paymentSocket";
import { useOrderStore } from "../../stores/orderStore";
import { usePaymentStore } from "../../stores/paymentStore";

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

  useEffect(() => {
    const params = new URLSearchParams(location.search);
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
  }, [activeOrderId, checkoutOrderId, closeCheckout, location.pathname, location.search, navigate]);

  return null;
}
