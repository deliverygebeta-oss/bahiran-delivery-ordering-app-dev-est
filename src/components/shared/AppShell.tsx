import { Bell, Search, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { useLocation, useNavigate, useOutlet } from "react-router-dom";
import { CartDrawer } from "./CartDrawer";
import { NavBar } from "./NavBar";
import { ExpandableInput } from "../ui/SearchInput";
import { useNotificationStore } from "../../stores/notificationStore";
import { NotificationPage } from "./NotificationPage";
import { PaymentReturnHandler } from "./PaymentReturnHandler";

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const outlet = useOutlet();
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
      {!isRestaurantDetail && !isSearch ? <header className="sticky h-14 top-0 z-40 border-b border-line/40 bg-cream/95 backdrop-blur">
        <div className="mx-auto flex max-w-[480px] items-center justify-between px-5 py-0">
          <img src="https://res.cloudinary.com/dlgr9lhaq/image/upload/v1782559810/brown_logo_no_background_rrypzj.png" alt="Bahiran Delivery" className=" h-16 w-16 rounded-full py-0" />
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
            className="fixed inset-0 z-50 bg-white"
            initial={{ opacity: 0, y: 36 }}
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
