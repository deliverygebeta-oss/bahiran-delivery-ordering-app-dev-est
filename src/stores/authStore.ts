import { create } from "zustand";
import type { User } from "../types";
import { useApiCacheStore } from "./apiCacheStore";

const REFRESH_KEY = "bahiran_refresh_token";

type AuthState = {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  setTokens: (access: string, refresh: string) => void;
  setUser: (user: User) => void;
  setInitializing: (value: boolean) => void;
  hydrateRefreshToken: () => string | null;
  logout: () => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  isAuthenticated: false,
  isInitializing: true,
  setTokens: (access, refresh) => {
    localStorage.setItem(REFRESH_KEY, refresh);
    set({ accessToken: access, refreshToken: refresh, isAuthenticated: true });
  },
  setUser: (user) => set({ user, isAuthenticated: true }),
  setInitializing: (isInitializing) => set({ isInitializing }),
  hydrateRefreshToken: () => {
    const refreshToken = localStorage.getItem(REFRESH_KEY);
    set({ refreshToken });
    return refreshToken;
  },
  logout: () => {
    localStorage.removeItem(REFRESH_KEY);
    useApiCacheStore.getState().clearApiCache();
    set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false, isInitializing: false });
  }
}));
