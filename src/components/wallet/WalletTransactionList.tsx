import { WalletCards } from "lucide-react";
import type { WalletTransaction } from "../../api/wallet";
import { money } from "../../lib/utils";
import { Card } from "../ui/Card";

type WalletTransactionListProps = {
  transactions: WalletTransaction[];
  loading?: boolean;
};

function transactionId(transaction: WalletTransaction, index: number) {
  return transaction._id || transaction.id || `${transaction.trigger ?? "wallet"}-${transaction.createdAt ?? index}`;
}

function title(transaction: WalletTransaction) {
  if (transaction.description) return transaction.description;
  if (transaction.message) return transaction.message;
  if (transaction.note) return transaction.note;
  if (transaction.trigger === "deposit") return "Wallet top-up";
  if (transaction.trigger === "deposit_reversal") return "Deposit reversal";
  return "Wallet transaction";
}

function amount(transaction: WalletTransaction) {
  const value = [transaction.netAmount, transaction.grossAmount, transaction.amountEtb, transaction.amount].find(
    (candidate) => typeof candidate === "number"
  );
  return typeof value === "number" ? `${transaction.type === "debit" ? "-" : "+"}${money(value)}` : null;
}

function dateLabel(value?: string) {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function WalletTransactionList({ transactions, loading }: WalletTransactionListProps) {
  if (loading) {
    return (
      <div className="space-y-3">
        <div className="h-20 animate-pulse rounded-[20px] bg-cream-3" />
        <div className="h-20 animate-pulse rounded-[20px] bg-cream-3" />
      </div>
    );
  }

  if (!transactions.length) {
    return (
      <Card className="grid min-h-56 place-items-center rounded-[18px] bg-white p-6 text-center shadow-[0_16px_34px_-26px_rgba(59,42,33,0.65)]">
        <div className="space-y-4">
          <div className="relative mx-auto grid h-20 w-20 place-items-center rounded-full bg-cream-2 text-coffee">
            <span className="absolute -left-1 top-4 h-3 w-3 rounded-full border border-gold bg-[#c9a47b]" />
            <span className="absolute right-2 top-1 h-3 w-3 rounded-full border border-gold bg-[#c9a47b]" />
            <span className="absolute left-5 top-0 text-gold">+</span>
            <span className="absolute right-0 top-9 text-gold">+</span>
            <WalletCards className="h-10 w-10" />
          </div>
          <div className="space-y-2">
            <h3 className="font-display text-xl font-bold text-coffee-dark">No wallet activity</h3>
            <p className="mx-auto max-w-56 font-body text-sm leading-6 text-muted">
              Wallet deposits and reversals will appear here.
            </p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {transactions.map((transaction, index) => (
        <Card key={transactionId(transaction, index)} className="flex items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="truncate font-body text-sm font-semibold text-coffee-dark">{title(transaction)}</p>
            {dateLabel(transaction.createdAt) ? <p className="font-body text-xs text-muted">{dateLabel(transaction.createdAt)}</p> : null}
          </div>
          {amount(transaction) ? (
            <p className={`shrink-0 font-body text-sm font-bold ${transaction.type === "debit" ? "text-red-700" : "text-green-700"}`}>
              {amount(transaction)}
            </p>
          ) : null}
        </Card>
      ))}
    </div>
  );
}
