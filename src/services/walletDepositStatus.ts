import { getDepositStatus } from "../api/wallet";
import { useWalletStore } from "../stores/walletStore";

const POLL_ATTEMPTS = 5;
const POLL_DELAY_MS = 1500;

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export async function pollWalletDepositStatus(paymentIntentId: string, attempts = POLL_ATTEMPTS) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const status = await getDepositStatus(paymentIntentId);

    if (status.credited === true && typeof status.newBalance === "number") {
      useWalletStore.getState().markDepositConfirmed(status.newBalance);
      return { credited: true, status };
    }

    if (attempt < attempts - 1) {
      await wait(POLL_DELAY_MS);
    }
  }

  return { credited: false };
}
