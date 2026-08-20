import { toast } from "sonner";
import { useWalletStore } from "../stores/walletStore";
import { onReliableSocket } from "./socket";

type WalletBalancePayload = {
  newBalance?: number;
  message?: string;
};

type RegisteredListener = () => void;

export function registerWalletSocketEvents() {
  const listeners: RegisteredListener[] = [];

  listeners.push(
    onReliableSocket<WalletBalancePayload>("wallet:depositConfirmed", (payload) => {
      if (typeof payload.newBalance === "number") {
        useWalletStore.getState().markDepositConfirmed(payload.newBalance);
      } else {
        useWalletStore.getState().setDepositState("credited");
        useWalletStore.getState().refreshTransactions();
      }
      toast.success("Money added to your wallet.");
    }),
    onReliableSocket<WalletBalancePayload>("wallet:depositFailed", (payload) => {
      useWalletStore.getState().markDepositFailed();
      toast.error(payload.message || "Unable to process this wallet deposit.");
    }),
    onReliableSocket<WalletBalancePayload>("wallet:depositReversed", (payload) => {
      if (typeof payload.newBalance === "number") {
        useWalletStore.getState().setBalance(payload.newBalance);
      }
      useWalletStore.getState().refreshTransactions();
      toast(payload.message || "A wallet deposit was reversed.");
    })
  );

  return () => {
    listeners.forEach((teardown) => teardown());
  };
}
