import { ArrowDown } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { getWalletSummary, getWalletTransactions, type WalletTransaction } from "../api/wallet";
import { AddMoneySheet } from "../components/wallet/AddMoneySheet";
import { WalletBalanceCard } from "../components/wallet/WalletBalanceCard";
import { WalletTransactionList } from "../components/wallet/WalletTransactionList";
import { ErrorState } from "../components/shared/ErrorState";
import { LoginRequiredPrompt } from "../components/shared/LoginRequiredPrompt";
import { getStripePublishableKey } from "../lib/stripeConfig";
import { apiMessage } from "../lib/utils";
import { useAuthStore } from "../stores/authStore";
import { useWalletStore } from "../stores/walletStore";

export function WalletPage() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const balance = useWalletStore((state) => state.balance);
  const depositState = useWalletStore((state) => state.depositState);
  const setBalance = useWalletStore((state) => state.setBalance);
  const transactionsVersion = useWalletStore((state) => state.transactionsVersion);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [transactionsLoading, setTransactionsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [depositsAvailable, setDepositsAvailable] = useState(Boolean(getStripePublishableKey()));
  const activityRef = useRef<HTMLElement | null>(null);

  const loadWallet = useCallback(async () => {
    if (!accessToken) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const summary = await getWalletSummary();
      setBalance(summary.currentBalance);
    } catch (requestError) {
      setError(apiMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [accessToken, setBalance]);

  const loadTransactions = useCallback(async () => {
    if (!accessToken) {
      return;
    }

    setTransactionsLoading(true);
    try {
      const nextTransactions = await getWalletTransactions();
      setTransactions(nextTransactions);
    } catch (requestError) {
      toast.error(apiMessage(requestError));
    } finally {
      setTransactionsLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      return;
    }

    void loadWallet();
    void loadTransactions();
  }, [accessToken, isAuthenticated, loadTransactions, loadWallet]);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      return;
    }

    void loadTransactions();
  }, [accessToken, isAuthenticated, loadTransactions, transactionsVersion]);

  if (!isAuthenticated || !accessToken) {
    return (
      <LoginRequiredPrompt
        title="Log in to view your wallet"
        message="Your wallet balance and activity are available after you sign in."
      />
    );
  }

  if (user?.actorType && user.actorType !== "user") {
    return <ErrorState message="Wallet top-ups are available for customer accounts only." onRetry={loadWallet} />;
  }

  if (error && balance === null) {
    return <ErrorState message={error} onRetry={loadWallet} />;
  }

  return (
    <div className="space-y-6">
      <section className="space-y-1">
        <h1 className="font-display text-xl font-bold text-coffee-dark">Wallet</h1>
        <p className="font-body text-sm leading-6 text-coffee-dark">Add money with any card to receive ETB credit instantly.</p>
      </section>

      <WalletBalanceCard
        balance={balance}
        loading={loading}
        depositsAvailable={depositsAvailable}
        onAddMoney={() => setSheetOpen(true)}
        onHistory={() => activityRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
      />

      {depositState === "crediting_wallet" ? (
        <div className="rounded-2xl bg-gold/10 p-4 font-body text-sm font-semibold text-coffee-dark">
          Payment received — crediting your wallet...
        </div>
      ) : null}

      {depositState === "processing" ? (
        <div className="rounded-2xl bg-cream-2 p-4 font-body text-sm font-semibold text-coffee-dark">
          Payment is still processing.
        </div>
      ) : null}

      {depositState === "credited" ? (
        <div className="rounded-2xl bg-green-50 p-4 font-body text-sm font-semibold text-green-800">
          Money added to your wallet.
        </div>
      ) : null}

      {depositState === "failed" ? (
        <div className="rounded-2xl bg-red-50 p-4 font-body text-sm font-semibold text-red-700">
          Unable to process this wallet deposit.
        </div>
      ) : null}

      <section ref={activityRef} className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.14em] text-muted">Activity</h2>
          <button
            type="button"
            className="grid h-9 w-9 place-items-center rounded-full text-coffee-dark transition hover:bg-cream-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
            onClick={() => void loadTransactions()}
            aria-label="Refresh wallet activity"
          >
            <ArrowDown className={transactionsLoading ? "h-5 w-5 animate-bounce" : "h-5 w-5"} />
          </button>
        </div>
        <WalletTransactionList transactions={transactions} loading={transactionsLoading} />
      </section>

      <AddMoneySheet
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onDepositsUnavailable={() => setDepositsAvailable(false)}
      />
    </div>
  );
}
