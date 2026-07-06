import React from "react";
import { Modal } from "./Modal";
import { usePaymentStore } from "../../stores/paymentStore";

export function PaymentWebView() {
  const checkoutUrl = usePaymentStore((s) => s.checkoutUrl);
  const close = usePaymentStore((s) => s.closeCheckout);

  return (
    <Modal isOpen={!!checkoutUrl} onClose={close} title="Complete Payment">
      {checkoutUrl ? (
        <div className="w-full h-[75vh] bg-white">
          {/* TODO: On native Capacitor Android platform, iframes might fail or get blocked by Chapa/banks.
              Consider using `@capacitor/browser` to open the checkoutUrl in a secure InAppBrowser/system browser. */}
          <iframe
            src={checkoutUrl}
            title="Payment checkout"
            className="w-full h-full border-0"
            sandbox="allow-forms allow-scripts allow-same-origin allow-popups"
          />
        </div>
      ) : null}
    </Modal>
  );
}

export default PaymentWebView;
