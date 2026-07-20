import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CartItem } from "../types";

const MAX_CART_ITEMS = 7;
const MAX_ITEM_QUANTITY = 5;

type CartState = {
  items: CartItem[];
  restaurantId: string | null;
  pendingSwitchItem: CartItem | null;
  isCartOpen: boolean;
  isSwitchModalOpen: boolean;
  addItem: (item: CartItem) => "added" | "needs-confirmation" | "item-limit-reached" | "cart-limit-reached";
  confirmRestaurantSwitch: () => void;
  cancelRestaurantSwitch: () => void;
  removeItem: (itemId: string) => void;
  updateQuantity: (itemId: string, qty: number) => "success" | "item-limit-reached" | "cart-limit-reached" | "not-found";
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
        if (existing && existing.quantity + item.quantity > MAX_ITEM_QUANTITY) {
          return "item-limit-reached";
        }

        const currentTotal = state.totalItems();
        if (currentTotal + item.quantity > MAX_CART_ITEMS) {
          return "cart-limit-reached";
        }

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
        const state = get();
        if (qty <= 0) {
          state.removeItem(itemId);
          return "success";
        }

        const existingItem = state.items.find((item) => item.menuItem._id === itemId);
        if (!existingItem) {
          return "not-found";
        }

        if (qty > MAX_ITEM_QUANTITY) {
          return "item-limit-reached";
        }

        const newTotal = state.totalItems() - existingItem.quantity + qty;
        if (newTotal > MAX_CART_ITEMS) {
          return "cart-limit-reached";
        }

        set({ items: state.items.map((item) => (item.menuItem._id === itemId ? { ...item, quantity: qty } : item)) });
        return "success";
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
