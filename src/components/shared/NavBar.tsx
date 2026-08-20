import { Home, ReceiptText, ShoppingBag, User, Utensils, Wallet } from "lucide-react";
import { NavLink } from "react-router-dom";
import { useCartStore } from "../../stores/cartStore";
import { cn } from "../../lib/utils";

const links = [
  { to: "/", label: "Home", icon: Home },
  { to: "/foods", label: "Foods", icon: Utensils },
  { to: "/orders", label: "Orders", icon: ReceiptText },
  { to: "/profile", label: "Profile", icon: User },
];

export function NavBar() {
  const totalItems = useCartStore((state) => state.totalItems());
  const openCart = useCartStore((state) => state.openCart);
  const hasItems = totalItems > 0;

  return (
    <>
      <NavLink
        to="/wallet"
        className={({ isActive }) =>
          cn(
            "fixed bottom-[calc(env(safe-area-inset-bottom)+96px)] right-5 z-40 grid h-14 w-14 place-items-center rounded-full bg-coffee text-white shadow-[0_12px_28px_rgba(59,42,33,0.36)] transition active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold",
            isActive && "bg-coffee-dark ring-4 ring-gold/30"
          )
        }
        aria-label="Wallet"
        title="Wallet"
      >
        <Wallet className="h-6 w-6" />
      </NavLink>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line/30 bg-white/90 px-4 pb-[calc(env(safe-area-inset-bottom)+10px)] pt-2 backdrop-blur-md">
        <div className="mx-auto grid max-w-[480px] grid-cols-5 rounded-2xl bottom-2 items-end gap-1">
          {links.slice(0, 2).map((link) => (
            <NavItem key={link.to} {...link} />
          ))}

          {/* Cart FAB — floats above the bar */}
          <div className="flex flex-col items-center">
            <button
              className={cn(
                "relative -mt-4 flex h-[70px] w-[70px] -translate-y-2 items-center justify-center rounded-full shadow-[0_2px_12px_rgba(74,44,23,0.4)] transition-all active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold",
                hasItems
                  ? "bg-[#ffca98] text-coffee-dark ring-4 ring-[#ffca98]/35 shadow-[0_8px_24px_rgba(212,115,47,0.35)]"
                  : "bg-coffee text-white"
              )}
              onClick={openCart}
              aria-label="Open cart"
            >
              <ShoppingBag className={cn("h-[22px] w-[22px]", hasItems && "fill-coffee-dark/10")} />
              {hasItems && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-[#ffca98] px-1 font-body text-[10px] font-bold leading-none text-coffee">
                  {totalItems}
                </span>
              )}
            </button>
          </div>

          {links.slice(2).map((link) => (
            <NavItem key={link.to} {...link} />
          ))}
        </div>
      </nav>
    </>
  );
}

function NavItem({ to, label, icon: Icon }: (typeof links)[number]) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          "group flex min-h-[52px] flex-col items-center justify-center gap-1 font-body text-[10px] font-medium tracking-wide text-muted transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold",
          isActive && "text-coffee"
        )
      }
    >
      {({ isActive }) => (
        <>
          <span
            className={cn(
              "flex items-center justify-center rounded-full px-4 py-[5px] transition-colors",
              isActive ? "bg-coffee/10" : "group-hover:bg-black/5"
            )}
          >
            <Icon className="h-[22px] w-[22px]" />
          </span>
          <span>{label}</span>
        </>
      )}
    </NavLink>
  );
}
