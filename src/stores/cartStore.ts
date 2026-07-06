import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CartItem } from "../types";

type CartState = {
  items: CartItem[];
  restaurantId: string | null;
  pendingSwitchItem: CartItem | null;
  isCartOpen: boolean;
  isSwitchModalOpen: boolean;
  addItem: (item: CartItem) => "added" | "needs-confirmation";
  confirmRestaurantSwitch: () => void;
  cancelRestaurantSwitch: () => void;
  removeItem: (itemId: string) => void;
  updateQuantity: (itemId: string, qty: number) => void;
  clearCart: () => void;
  openCart: () => void;
  closeCart: () => void;
  totalPrice: () => number;
  totalItems: () => number;
  packagingFee: () => number;
};

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      restaurantId: null,
      pendingSwitchItem: null,
      isCartOpen: false,
      isSwitchModalOpen: false,
      addItem: (item) => {
        const state = get();
        if (state.restaurantId && state.restaurantId !== item.restaurantId) {
          set({ pendingSwitchItem: item, isSwitchModalOpen: true });
          return "needs-confirmation";
        }

        const existing = state.items.find((entry) => entry.menuItem._id === item.menuItem._id);
        const items = existing
          ? state.items.map((entry) =>
              entry.menuItem._id === item.menuItem._id ? { ...entry, quantity: entry.quantity + item.quantity } : entry
            )
          : [...state.items, item];
        set({ items, restaurantId: item.restaurantId });
        return "added";
      },
      confirmRestaurantSwitch: () => {
        const item = get().pendingSwitchItem;
        if (!item) {
          return;
        }
        set({
          items: [item],
          restaurantId: item.restaurantId,
          pendingSwitchItem: null,
          isSwitchModalOpen: false,
          isCartOpen: true
        });
      },
      cancelRestaurantSwitch: () => set({ pendingSwitchItem: null, isSwitchModalOpen: false }),
      removeItem: (itemId) => {
        const items = get().items.filter((item) => item.menuItem._id !== itemId);
        set({ items, restaurantId: items[0]?.restaurantId ?? null });
      },
      updateQuantity: (itemId, qty) => {
        if (qty <= 0) {
          get().removeItem(itemId);
          return;
        }
        set({ items: get().items.map((item) => (item.menuItem._id === itemId ? { ...item, quantity: qty } : item)) });
      },
      clearCart: () => set({ items: [], restaurantId: null, pendingSwitchItem: null }),
      openCart: () => set({ isCartOpen: true }),
      closeCart: () => set({ isCartOpen: false }),
      totalPrice: () => get().items.reduce((sum, item) => sum + item.menuItem.price * item.quantity, 0),
      totalItems: () => get().items.reduce((sum, item) => sum + item.quantity, 0),
      packagingFee: () => get().items.find((item) => !item.menuItem.freePackaging)?.packagingFee ?? 0
    }),
    {
      name: "bahiran-cart",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        items: state.items,
        restaurantId: state.restaurantId
      })
    }
  )
);
