import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type PaymentState = {
  checkoutUrl: string | null;
  checkoutOrderId: string | null;
  openCheckout: (url: string, orderId?: string) => void;
  closeCheckout: () => void;
};

export const usePaymentStore = create<PaymentState>()(
  persist(
    (set) => ({
      checkoutUrl: null,
      checkoutOrderId: null,
      openCheckout: (url, orderId) => set({ checkoutUrl: url, checkoutOrderId: orderId ?? null }),
      closeCheckout: () => set({ checkoutUrl: null, checkoutOrderId: null })
    }),
    {
      name: "bahiran-payment-checkout",
      storage: createJSONStorage(() => localStorage)
    }
  )
);
