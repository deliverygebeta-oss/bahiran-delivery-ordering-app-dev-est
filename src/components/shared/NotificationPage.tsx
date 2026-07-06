import { useMemo } from "react";
import { AnimatePresence, motion, type PanInfo } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronRight,
  Info,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  X,
  type LucideIcon,
} from "lucide-react";
import { type AppNotification } from "../../stores/notificationStore";

// NOTE: assumes AppNotification may optionally carry `type`, `read`, and
// `createdAt`. If those fields don't exist yet on your store type, add them
// there (or drop the bits below that reference them) — everything else
// works with just { id, title, message, orderId }.
type EnrichedNotification = AppNotification & {
  type?: "order" | "promo" | "system";
  read?: boolean;
  createdAt?: string | number | Date;
};

const SWIPE_DISMISS_THRESHOLD = -96;

type Category = "order" | "success" | "warning" | "promo" | "info";

// A curated, warm-neutral tint system — each category gets a soft tinted
// background paired with a deep, desaturated ink of the same hue, rather
// than default Tailwind emerald/rose/violet/sky/amber. Every pair shares
// the same lightness/chroma logic so they read as one family, not five
// unrelated swatches, and sit comfortably next to the app's gold/coffee
// brand colors.
const CATEGORY_STYLES: Record<
  Category,
  { label: string; Icon: LucideIcon; iconBg: string; iconText: string; badgeBg: string; badgeText: string }
> = {
  order: {
    label: "Order",
    Icon: UtensilsCrossed,
    iconBg: "bg-[#F1DAB8]",
    iconText: "text-[#8A5A2B]",
    badgeBg: "bg-[#FBF0E4]",
    badgeText: "text-[#8A5A2B]",
  },
  success: {
    label: "Success",
    Icon: CheckCircle2,
    iconBg: "bg-[#D6E9D3]",
    iconText: "text-[#2F6B3E]",
    badgeBg: "bg-[#EAF3EA]",
    badgeText: "text-[#2F6B3E]",
  },
  warning: {
    label: "Alert",
    Icon: AlertTriangle,
    iconBg: "bg-[#F5D2C4]",
    iconText: "text-[#B4472A]",
    badgeBg: "bg-[#FBEAE4]",
    badgeText: "text-[#B4472A]",
  },
  promo: {
    label: "Promo",
    Icon: Sparkles,
    iconBg: "bg-[#EAD3DE]",
    iconText: "text-[#8A3A5C]",
    badgeBg: "bg-[#F6ECF1]",
    badgeText: "text-[#8A3A5C]",
  },
  info: {
    label: "Info",
    Icon: Info,
    iconBg: "bg-[#D3E3EA]",
    iconText: "text-[#3E6B89]",
    badgeBg: "bg-[#EBF1F4]",
    badgeText: "text-[#3E6B89]",
  },
};

function relativeTime(input?: string | number | Date) {
  if (!input) return "";
  const date = new Date(input);
  const diffMin = Math.round((Date.now() - date.getTime()) / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.round(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function dayGroup(input?: string | number | Date) {
  if (!input) return "Earlier";
  const date = new Date(input);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((startOfToday.getTime() - startOfDate.getTime()) / 86400000);

  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return "This week";
  return "Earlier";
}

function notificationCategory(notification: EnrichedNotification): Category {
  if (notification.event?.includes("paymentFailed") || /failed|error/i.test(notification.title + notification.message)) {
    return "warning";
  }
  if (notification.event?.includes("paymentComplete") || /confirmed|completed|success/i.test(notification.title + notification.message)) {
    return "success";
  }
  if (notification.event?.includes("promo") || /offer|promo|discount|coupon/i.test(notification.title + notification.message)) {
    return "promo";
  }
  if (notification.event?.startsWith("order:") || /order/i.test(notification.title)) {
    return "order";
  }
  return "info";
}

function NotificationRow({
  notification,
  onOpen,
  onDismiss,
}: {
  notification: EnrichedNotification;
  onOpen: () => void;
  onDismiss: () => void;
}) {
  const unread = !notification.read;
  const category = notificationCategory(notification);
  const styles = CATEGORY_STYLES[category];
  const Icon = styles.Icon;
  // console.log([notification])

  const handleDragEnd = (_: PointerEvent | MouseEvent | TouchEvent, info: PanInfo) => {
    if (info.offset.x < SWIPE_DISMISS_THRESHOLD) onDismiss();
  };

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0, marginBottom: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="relative overflow-hidden border-b border-line/60"
    >
      {/* dismiss affordance revealed underneath on swipe */}
      <div className="absolute inset-0 flex items-center justify-end gap-2 bg-[#B4472A] px-5 text-white">
        <Trash2 className="h-[18px] w-[18px]" strokeWidth={2.25} />
      </div>

      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -120, right: 0 }}
        dragElastic={{ left: 0.4, right: 0 }}
        dragSnapToOrigin
        onDragEnd={handleDragEnd}
        className={`relative bg-white px-4 py-4 ${unread ? "bg-gold/5" : ""}`}
      >
        <button
          className="flex w-full items-start gap-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
          onClick={onOpen}
        >
          <span
            className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full transition-opacity ${styles.iconBg} ${styles.iconText} ${
              unread ? "" : "opacity-55"
            }`}
          >
            <Icon className="h-[18px] w-[18px]" strokeWidth={2.25} />
          </span>

          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span
                className={`font-body text-sm leading-5 ${
                  unread ? "font-extrabold text-coffee-dark" : "font-semibold text-coffee-dark/80"
                }`}
              >
                {notification.title}
              </span>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${styles.badgeBg} ${styles.badgeText}`}>
                {styles.label}
              </span>
              {unread ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-hidden /> : null}
            </span>

            {notification.message ? (
              <span className="mt-1 block font-body text-xs font-medium leading-5 text-muted">
                {notification.message}
              </span>
            ) : null}

            {notification.createdAt ? (
              <span className="mt-1.5 block font-body text-[11px] font-semibold text-muted/70">
                {relativeTime(notification.createdAt)}
              </span>
            ) : null}
          </span>

          {notification.orderId ? (
            <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted/60" aria-hidden />
          ) : null}
        </button>
      </motion.div>
    </motion.li>
  );
}

export function NotificationPage({
  notifications,
  markAllRead,
  markRead,
  dismiss,
  onClose,
}: {
  notifications: AppNotification[];
  markAllRead: () => void;
  markRead: (id: string) => void;
  dismiss: (id: string) => void;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const list = notifications as EnrichedNotification[];
  const unreadCount = list.filter((n) => !n.read).length;

  const groups = useMemo(() => {
    const order = ["Today", "Yesterday", "This week", "Earlier"];
    const map = new Map<string, EnrichedNotification[]>();
    for (const n of list) {
      const key = dayGroup(n.createdAt);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(n);
    }
    return order.filter((k) => map.has(k)).map((k) => ({ label: k, items: map.get(k)! }));
  }, [list]);

  return (
    <div className="mx-auto flex h-screen max-w-[480px] flex-col bg-white text-ink">
      <header className="sticky top-0 z-10 flex h-[54px] items-center justify-between border-b border-line/60 bg-white px-3">
        <div className="flex items-center gap-2">
          <button
            className="grid h-9 w-9 place-items-center rounded-full text-coffee focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
            onClick={onClose}
            aria-label="Close notifications"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-base font-bold text-coffee-dark">Notifications</h2>
            {unreadCount > 0 ? (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1.5 font-body text-[11px] font-bold text-white">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            ) : null}
          </div>
        </div>
        <button
          className="px-2 font-body text-xs font-bold text-coffee disabled:text-muted/40"
          onClick={markAllRead}
          disabled={unreadCount === 0}
        >
          Mark all read
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto pb-24 scrollbar-thin scrollbar-track-white scrollbar-thumb-line/60 ">
        {list.length ? (
          groups.map((group) => (
            <section key={group.label}>
              <h3 className="sticky top-0 bg-white/95 px-4 pb-1.5 pt-4 font-body text-[11px] font-bold uppercase tracking-wide text-muted/70 backdrop-blur">
                {group.label}
              </h3>
              <ul>
                <AnimatePresence initial={false}>
                  {group.items.map((notification) => (
                    <NotificationRow
                      key={notification.id}
                      notification={notification}
                      onOpen={() => {
                        markRead(notification.id);
                        onClose();
                        if (notification.orderId) {
                          navigate(`/orders/${notification.orderId}`);
                        }
                      }}
                      onDismiss={() => dismiss(notification.id)}
                    />
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          ))
        ) : (
          <div className="flex flex-col items-center px-4 py-20 text-center">
            <span className="mb-3 grid h-14 w-14 place-items-center rounded-full bg-line/30 text-muted">
              <Bell className="h-6 w-6" />
            </span>
            <p className="font-body text-sm font-bold text-coffee-dark">You're all caught up</p>
            <p className="mt-1 font-body text-xs font-medium text-muted">
              Order updates and offers will show up here.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
