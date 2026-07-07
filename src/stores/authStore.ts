import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { User } from "../types";
import { useApiCacheStore } from "./apiCacheStore";

const REFRESH_KEY = "bahiran_refresh_token";
const ACCESS_KEY = "bahiran_access_token";
const USER_KEY = "bahiran_user";
const AUTH_KEY = "bahiran_is_authenticated";

type AuthState = {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  setTokens: (access: string, refresh: string) => void;
  setUser: (user: User) => void;
  setInitializing: (value: boolean) => void;
  hydrateStoredSession: () => { accessToken: string | null; refreshToken: string | null };
  logout: () => void;
};

function readStoredUser() {
  if (typeof localStorage === "undefined") {
    return null;
  }

  try {
    const rawUser = localStorage.getItem(USER_KEY);
    return rawUser ? (JSON.parse(rawUser) as User) : null;
  } catch {
    return null;
  }
}

function readStoredSession() {
  if (typeof localStorage === "undefined") {
    return { accessToken: null, refreshToken: null, user: null, isAuthenticated: false };
  }

  const accessToken = localStorage.getItem(ACCESS_KEY);
  const refreshToken = localStorage.getItem(REFRESH_KEY);
  const user = readStoredUser();
  const isAuthenticated = localStorage.getItem(AUTH_KEY) === "true" || Boolean(accessToken || refreshToken || user);

  return { accessToken, refreshToken, user, isAuthenticated };
}

function writeStoredUser(user: User | null) {
  if (typeof localStorage === "undefined") {
    return;
  }

  if (user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(USER_KEY);
  }
}

const storedSession = readStoredSession();

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: storedSession.user,
      accessToken: storedSession.accessToken,
      refreshToken: storedSession.refreshToken,
      isAuthenticated: storedSession.isAuthenticated,
      isInitializing: true,
      setTokens: (access, refresh) => {
        if (typeof localStorage !== "undefined") {
          localStorage.setItem(ACCESS_KEY, access);
          localStorage.setItem(REFRESH_KEY, refresh);
          localStorage.setItem(AUTH_KEY, "true");
        }
        set({ accessToken: access, refreshToken: refresh, isAuthenticated: true });
      },
      setUser: (user) => {
        writeStoredUser(user);
        if (typeof localStorage !== "undefined") {
          localStorage.setItem(AUTH_KEY, "true");
        }
        set({ user, isAuthenticated: true });
      },
      setInitializing: (isInitializing) => set({ isInitializing }),
      hydrateStoredSession: () => {
        const state = get();
        const stored = readStoredSession();
        const accessToken = state.accessToken || stored.accessToken;
        const refreshToken = state.refreshToken || stored.refreshToken;
        const user = state.user || stored.user;
        set({
          accessToken,
          refreshToken,
          user,
          isAuthenticated: Boolean(accessToken || refreshToken || user || stored.isAuthenticated)
        });
        return { accessToken, refreshToken };
      },
      logout: () => {
        if (typeof localStorage !== "undefined") {
          localStorage.removeItem(ACCESS_KEY);
          localStorage.removeItem(REFRESH_KEY);
          localStorage.removeItem(USER_KEY);
          localStorage.removeItem(AUTH_KEY);
        }
        useApiCacheStore.getState().clearApiCache();
        set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false, isInitializing: false });
      }
    }),
    {
      name: "bahiran-auth-session",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated
      })
    }
  )
);
