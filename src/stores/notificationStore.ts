import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type AppNotification = {
  id: string;
  orderId?: string;
  title: string;
  message?: string;
  event?: string;
  createdAt: number;
  read: boolean;
};

type NotificationState = {
  notifications: AppNotification[];
  addNotification: (notification: Omit<AppNotification, "id" | "createdAt" | "read"> & { id?: string; createdAt?: number }) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  dismiss: (id: string) => void;
  clear: () => void;
  unreadCount: () => number;
};

export const useNotificationStore = create<NotificationState>()(
  persist(
    (set, get) => ({
      notifications: [],
      addNotification: (notification) =>
        set((state) => {
          const id = notification.id || `${notification.event || "notification"}:${notification.orderId || "global"}:${Date.now()}`;
          const duplicateById = state.notifications.some((entry) => entry.id === id);

          if (!notification.orderId && duplicateById) {
            return state;
          }

          const existingOrderNotification = notification.orderId
            ? state.notifications.find((entry) => entry.orderId === notification.orderId)
            : undefined;
          const nextNotification = {
            ...notification,
            id: existingOrderNotification?.id ?? id,
            createdAt: notification.createdAt ?? Date.now(),
            read: false
          };

          return {
            notifications: [
              nextNotification,
              ...state.notifications.filter((entry) =>
                notification.orderId ? entry.orderId !== notification.orderId : entry.id !== id
              )
            ].slice(0, 80)
          };
        }),
      markRead: (id) => set((state) => ({ notifications: state.notifications.map((entry) => (entry.id === id ? { ...entry, read: true } : entry)) })),
      markAllRead: () => set((state) => ({ notifications: state.notifications.map((entry) => ({ ...entry, read: true })) })),
      dismiss: (id) => set((state) => ({ notifications: state.notifications.filter((entry) => entry.id !== id) })),
      clear: () => set({ notifications: [] }),
      unreadCount: () => get().notifications.filter((entry) => !entry.read).length
    }),
    {
      name: "bahiran-notifications",
      storage: createJSONStorage(() => localStorage)
    }
  )
);
