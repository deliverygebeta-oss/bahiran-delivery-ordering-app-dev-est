import { clearPendingPayment, readPendingPayment, usePaymentStore } from "./paymentStore";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Address, User } from "../types";
import { useApiCacheStore } from "./apiCacheStore";

const AUTH_STORAGE_KEY = "bahiran-auth-session";
const REFRESH_KEY = "bahiran_refresh_token";
const ACCESS_KEY = "bahiran_access_token";
const USER_KEY = "bahiran_user";
const AUTH_KEY = "bahiran_is_authenticated";
const LEGACY_AUTH_KEYS = [ACCESS_KEY, REFRESH_KEY, USER_KEY, AUTH_KEY];

type PersistedUser = Pick<User, "_id" | "name" | "phone"> &
  Partial<Pick<User, "email" | "address" | "defaultAddress" | "photo" | "walletBalance" | "actorType">>;

type PersistedAuthState = {
  user: PersistedUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
};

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
  logout: (options?: { preservePendingPayment?: boolean }) => void;
};

function readLegacyUser() {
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

function readLegacySession(): PersistedAuthState {
  if (typeof localStorage === "undefined") {
    return { accessToken: null, refreshToken: null, user: null, isAuthenticated: false };
  }

  const accessToken = localStorage.getItem(ACCESS_KEY);
  const refreshToken = localStorage.getItem(REFRESH_KEY);
  const user = sanitizeUserForPersistence(readLegacyUser());
  const isAuthenticated = localStorage.getItem(AUTH_KEY) === "true" || Boolean(accessToken || refreshToken || user);

  return { accessToken, refreshToken, user, isAuthenticated };
}

function defaultAddressFrom(user: User): Address | undefined {
  return user.defaultAddress ?? user.addresses?.find((address) => address.isDefault);
}

function sanitizeUserForPersistence(user: User | PersistedUser | null): PersistedUser | null {
  if (!user?._id || !user.name || !user.phone) {
    return null;
  }

  const fullUser = user as User;
  return {
    _id: user._id,
    name: user.name,
    phone: user.phone,
    ...(user.email ? { email: user.email } : {}),
    ...(user.address ? { address: user.address } : {}),
    ...(user.photo ? { photo: user.photo } : {}),
    ...(user.actorType ? { actorType: user.actorType } : {}),
    ...(typeof user.walletBalance === "number" ? { walletBalance: user.walletBalance } : {}),
    ...(defaultAddressFrom(fullUser) ? { defaultAddress: defaultAddressFrom(fullUser) } : {})
  };
}

function removeLegacyAuthKeys() {
  if (typeof localStorage === "undefined") {
    return;
  }

  for (const key of LEGACY_AUTH_KEYS) {
    localStorage.removeItem(key);
  }
}

export function cleanupLegacyAuthStorage() {
  removeLegacyAuthKeys();
}

function migrateAuthState(persisted: unknown, version: number): PersistedAuthState {
  const legacySession = readLegacySession();
  const persistedState =
    persisted && typeof persisted === "object" && "state" in persisted
      ? (persisted as { state?: Partial<PersistedAuthState> }).state
      : (persisted as Partial<PersistedAuthState> | undefined);

  if (version === 0) {
    const accessToken = persistedState?.accessToken ?? legacySession.accessToken;
    const refreshToken = persistedState?.refreshToken ?? legacySession.refreshToken;
    const user = sanitizeUserForPersistence((persistedState?.user as User | PersistedUser | null | undefined) ?? legacySession.user);
    return {
      accessToken: accessToken ?? null,
      refreshToken: refreshToken ?? null,
      user,
      isAuthenticated: Boolean(persistedState?.isAuthenticated ?? accessToken ?? refreshToken ?? user ?? legacySession.isAuthenticated)
    };
  }

  return {
    accessToken: persistedState?.accessToken ?? null,
    refreshToken: persistedState?.refreshToken ?? null,
    user: sanitizeUserForPersistence((persistedState?.user as User | PersistedUser | null | undefined) ?? null),
    isAuthenticated: Boolean(persistedState?.isAuthenticated)
  };
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isInitializing: true,
      setTokens: (access, refresh) => {
        set({ accessToken: access, refreshToken: refresh, isAuthenticated: true });
      },
      setUser: (user) => {
        set({ user, isAuthenticated: true });
      },
      setInitializing: (isInitializing) => set({ isInitializing }),
      hydrateStoredSession: () => {
        const state = get();
        const accessToken = state.accessToken;
        const refreshToken = state.refreshToken;
        set({ isAuthenticated: Boolean(accessToken || refreshToken || state.user || state.isAuthenticated) });
        return { accessToken, refreshToken };
      },
      logout: (options) => {
        if (!options?.preservePendingPayment) {
          const pending = readPendingPayment();
          if (pending) clearPendingPayment(pending.orderId, pending.txRef);
          usePaymentStore.getState().closeCheckout();
        }
        useApiCacheStore.getState().clearApiCache();
        set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false, isInitializing: false });
        if (typeof localStorage !== "undefined") {
          localStorage.removeItem(AUTH_STORAGE_KEY);
          removeLegacyAuthKeys();
        }
      }
    }),
    {
      name: AUTH_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      version: 1,
      migrate: migrateAuthState,
      partialize: (state) => ({
        user: sanitizeUserForPersistence(state.user),
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated
      })
    }
  )
);
