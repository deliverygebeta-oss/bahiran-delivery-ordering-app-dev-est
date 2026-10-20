import { Bell, Search } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { useLocation, useNavigate, useOutlet } from "react-router-dom";
import { CartDrawer } from "./CartDrawer";
import { NavBar } from "./NavBar";
import { ExpandableInput } from "../ui/SearchInput";
import { useNotificationStore } from "../../stores/notificationStore";
import { NotificationPage } from "./NotificationPage";
import { PaymentReturnHandler } from "./PaymentReturnHandler";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const outlet = useOutlet();
  const { isOnline } = useNetworkStatus();
  const isLogin = location.pathname === "/login";
  const isRestaurantDetail = location.pathname.startsWith("/restaurants/");
  const isSearch = location.pathname === "/search";
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notifications = useNotificationStore((state) => state.notifications);
  const unreadCount = useNotificationStore((state) => state.unreadCount());
  const markRead = useNotificationStore((state) => state.markRead);
  const markAllRead = useNotificationStore((state) => state.markAllRead);
  const dismiss = useNotificationStore((state) => state.dismiss);

  if (isLogin) {
    return (
      <main className="min-h-dvh bg-red">
        {outlet}
      </main>
    );
  }

  return (
    <div className="min-h-dvh bg-white py-0 text-ink ">
      <PaymentReturnHandler />
      <AnimatePresence>
        {!isOnline ? (
          <motion.div
            key="offline-banner"
            initial={{ opacity: 0, scale: 0.5, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.5, y: -20 }}
            transition={{ type: "spring", stiffness: 400, damping: 22 }}
            className="fixed self-center justify-self-center top-[calc(var(--app-safe-top)+0.75rem)] z-50 -translate-x-1/2"
          >
            <div className="flex items-center gap-2 rounded-full bg-coffee px-4 py-2 font-body text-xs font-bold text-white shadow-lg shadow-black/20">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
              </span>
              You're offline
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
      {!isRestaurantDetail && !isSearch ? <header className="sticky top-0 z-40 border-b border-line/40 bg-cream/95 pt-[calc(var(--app-safe-top)+0.25rem)] shadow-sm shadow-coffee/5 backdrop-blur">
        <div className="mx-auto flex min-h-14 max-w-[480px] items-center justify-between px-5 py-1">
          <img src="\images\tab_icon(2).webp" alt="Bahiran Delivery" className="h-14 w-14 rounded-full object-contain" />
          {/* <h1 className="font-display text-xl text-start font-bold text-coffee-dark">Gebeta yechelal</h1> */}
          <div className="flex items-center gap-2">

            <ExpandableInput
              label="Search restaurants"
              placeholder="Search restaurants…"
              icon={<Search color="#562C12" className="h-[21px] w-[21px]" />}
              expandDirection="left"
              onOpen={() => navigate("/search")}
            // onChange={setSearch}
            />
            <div className="relative">
              <button className="relative grid h-10 w-10 place-items-center rounded-full text-coffee focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold" aria-label="Notifications" onClick={() => {
                setNotificationsOpen((open) => !open);
                markAllRead();
              }}>
                <Bell className="h-5 w-5" />
                {unreadCount > 0 ? (
                  <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-700 px-1 font-body text-[10px] font-bold leading-none text-white">
                    {unreadCount}
                  </span>
                ) : null}
              </button>
            </div>
          </div>
        </div>
      </header> : null}
      <main className={isRestaurantDetail || isSearch ? "mx-auto max-w-[480px] pb-28" : "mx-auto max-w-[480px] px-5 pb-28 pt-5"}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: isRestaurantDetail ? 28 : 12, scale: isRestaurantDetail ? 0.985 : 1 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: isRestaurantDetail ? -18 : -10, scale: isRestaurantDetail ? 0.99 : 1 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            {outlet}
          </motion.div>
        </AnimatePresence>
      </main>
      <AnimatePresence>
        {notificationsOpen ? (
          <motion.div
            className="fixed inset-0 z-50 bg-white pt-[var(--app-safe-top)]"
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 28 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          >
            <NotificationPage
              notifications={notifications}
              markAllRead={markAllRead}
              markRead={markRead}
              dismiss={dismiss}
              onClose={() => setNotificationsOpen(false)}
            />
          </motion.div>
        ) : null}
      </AnimatePresence>
      <NavBar />
      <CartDrawer />
    </div>
  );
}
