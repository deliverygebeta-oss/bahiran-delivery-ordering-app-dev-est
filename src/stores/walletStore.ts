import { create } from "zustand";

export type WalletDepositState =
  | "idle"
  | "creating_intent"
  | "awaiting_payment"
  | "confirming_payment"
  | "crediting_wallet"
  | "processing"
  | "credited"
  | "failed";

type WalletState = {
  balance: number | null;
  depositState: WalletDepositState;
  activePaymentIntentId: string | null;
  transactionsVersion: number;
  setBalance: (balance: number) => void;
  setDepositState: (state: WalletDepositState) => void;
  setActivePaymentIntentId: (id: string | null) => void;
  markDepositConfirmed: (newBalance: number) => void;
  markDepositFailed: () => void;
  refreshTransactions: () => void;
  resetDeposit: () => void;
};

export const useWalletStore = create<WalletState>()((set) => ({
  balance: null,
  depositState: "idle",
  activePaymentIntentId: null,
  transactionsVersion: 0,
  setBalance: (balance) => set({ balance }),
  setDepositState: (depositState) => set({ depositState }),
  setActivePaymentIntentId: (activePaymentIntentId) => set({ activePaymentIntentId }),
  markDepositConfirmed: (newBalance) =>
    set((state) => ({
      balance: newBalance,
      depositState: "credited",
      activePaymentIntentId: null,
      transactionsVersion: state.transactionsVersion + 1
    })),
  markDepositFailed: () => set({ depositState: "failed", activePaymentIntentId: null }),
  refreshTransactions: () => set((state) => ({ transactionsVersion: state.transactionsVersion + 1 })),
  resetDeposit: () => set({ depositState: "idle", activePaymentIntentId: null })
}));
