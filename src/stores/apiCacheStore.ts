import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Order, Restaurant, RestaurantMenuItem, User } from "../types";

export type RestaurantsCacheEntry = {
  restaurants: Restaurant[];
  page: number;
  hasMore: boolean;
  cachedAt?: number;
};

export type OrdersCacheEntry = {
  orders: Order[];
  total?: number;
  cachedAt?: number;
};

export type MenuItemsCacheEntry = {
  items: RestaurantMenuItem[];
  cachedAt?: number;
};

type ApiCacheState = {
  restaurantsByKey: Record<string, RestaurantsCacheEntry>;
  menuItemsByKey: Record<string, MenuItemsCacheEntry>;
  ordersByKey: Record<string, OrdersCacheEntry>;
  profile: User | null;
  getRestaurants: (key: string) => RestaurantsCacheEntry | undefined;
  setRestaurants: (key: string, entry: RestaurantsCacheEntry) => void;
  getMenuItems: (key: string) => MenuItemsCacheEntry | undefined;
  setMenuItems: (key: string, entry: MenuItemsCacheEntry) => void;
  getOrders: (key: string) => OrdersCacheEntry | undefined;
  setOrders: (key: string, entry: OrdersCacheEntry) => void;
  setProfile: (profile: User | null) => void;
  clearApiCache: () => void;
};

export const useApiCacheStore = create<ApiCacheState>()(
  persist(
    (set, get) => ({
      restaurantsByKey: {},
      menuItemsByKey: {},
      ordersByKey: {},
      profile: null,
      getRestaurants: (key) => get().restaurantsByKey[key],
      setRestaurants: (key, entry) =>
        set((state) => ({
          restaurantsByKey: {
            ...state.restaurantsByKey,
            [key]: { ...entry, cachedAt: Date.now() }
          }
        })),
      getMenuItems: (key) => get().menuItemsByKey[key],
      setMenuItems: (key, entry) =>
        set((state) => ({
          menuItemsByKey: {
            ...state.menuItemsByKey,
            [key]: { ...entry, cachedAt: Date.now() }
          }
        })),
      getOrders: (key) => get().ordersByKey[key],
      setOrders: (key, entry) =>
        set((state) => ({
          ordersByKey: {
            ...state.ordersByKey,
            [key]: { ...entry, cachedAt: Date.now() }
          }
        })),
      setProfile: (profile) => set({ profile }),
      clearApiCache: () => set({ restaurantsByKey: {}, menuItemsByKey: {}, ordersByKey: {}, profile: null })
    }),
    {
      name: "bahiran-api-cache",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        restaurantsByKey: state.restaurantsByKey,
        menuItemsByKey: state.menuItemsByKey,
        ordersByKey: state.ordersByKey,
        profile: state.profile
      })
    }
  )
);
