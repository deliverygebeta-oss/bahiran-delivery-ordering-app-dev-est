import { create } from "zustand";
import type { Order, Restaurant, RestaurantMenuItem, User } from "../types";

export type RestaurantsCacheEntry = {
  restaurants: Restaurant[];
  page: number;
  hasMore: boolean;
};

export type OrdersCacheEntry = {
  orders: Order[];
  total?: number;
};

export type MenuItemsCacheEntry = {
  items: RestaurantMenuItem[];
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

export const useApiCacheStore = create<ApiCacheState>((set, get) => ({
  restaurantsByKey: {},
  menuItemsByKey: {},
  ordersByKey: {},
  profile: null,
  getRestaurants: (key) => get().restaurantsByKey[key],
  setRestaurants: (key, entry) =>
    set((state) => ({
      restaurantsByKey: {
        ...state.restaurantsByKey,
        [key]: entry
      }
    })),
  getMenuItems: (key) => get().menuItemsByKey[key],
  setMenuItems: (key, entry) =>
    set((state) => ({
      menuItemsByKey: {
        ...state.menuItemsByKey,
        [key]: entry
      }
    })),
  getOrders: (key) => get().ordersByKey[key],
  setOrders: (key, entry) =>
    set((state) => ({
      ordersByKey: {
        ...state.ordersByKey,
        [key]: entry
      }
    })),
  setProfile: (profile) => set({ profile }),
  clearApiCache: () => set({ restaurantsByKey: {}, menuItemsByKey: {}, ordersByKey: {}, profile: null })
}));
