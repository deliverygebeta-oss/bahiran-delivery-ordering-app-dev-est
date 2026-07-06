import { create } from "zustand";

type PaymentState = {
  checkoutUrl: string | null;
  openCheckout: (url: string) => void;
  closeCheckout: () => void;
};

export const usePaymentStore = create<PaymentState>((set) => ({
  checkoutUrl: null,
  openCheckout: (url) => set({ checkoutUrl: url }),
  closeCheckout: () => set({ checkoutUrl: null })
}));
