import { Plus } from "lucide-react";
import { money } from "../../lib/utils";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";

type WalletBalanceCardProps = {
  balance: number | null;
  loading?: boolean;
  depositsAvailable: boolean;
  onAddMoney: () => void;
  onHistory: () => void;
};

export function WalletBalanceCard({ balance, loading, depositsAvailable, onAddMoney, onHistory }: WalletBalanceCardProps) {
  return (
    <Card className="relative overflow-hidden rounded-[18px] bg-coffee p-4 text-white shadow-[0_18px_34px_-24px_rgba(59,42,33,0.8)]">
      <div className="pointer-events-none absolute -right-8 -top-16 h-44 w-44 rounded-full border border-white/10" />
      <div className="pointer-events-none absolute right-3 top-2 h-28 w-28 rotate-45 rounded-[34px] border border-white/10" />
      <div className="pointer-events-none absolute -bottom-20 left-20 h-48 w-48 rounded-full border border-white/10" />
      <div className="relative space-y-5">
        <div className="space-y-2 my-4 mb-14">
          <p className="font-body text-xs font-bold uppercase tracking-[0.28em] text-white/70">Current balance</p>
          <p className="font-display text-[32px] font-bold leading-none text-white">{loading ? "Loading..." : money(balance ?? 0)}</p>
        </div>

        <div className="grid grid-cols-[1.25fr_0.95fr] gap-2">
          {depositsAvailable ? (
            <Button type="button" className="min-h-12 rounded-lg bg-gold text-coffee-dark hover:bg-[#c99562]" onClick={onAddMoney}>
              <Plus className="h-4 w-4" />
              Add Money
            </Button>
          ) : (
            <div className="rounded-lg bg-white/10 p-3 font-body text-sm font-semibold text-white">
              Wallet deposits are currently unavailable.
            </div>
          )}

          <Button type="button" variant="ghost" className="min-h-12 rounded-lg border border-gold/70 bg-transparent text-white hover:bg-white/10" onClick={onHistory}>
            History
          </Button>
        </div>
      </div>
    </Card>
  );
}
