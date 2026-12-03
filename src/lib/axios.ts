import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { toast } from "sonner";
import { useAuthStore } from "../stores/authStore";
import type { AuthResponse } from "../types";
import { Capacitor } from "@capacitor/core";

const isBrowserDev =
  !Capacitor.isNativePlatform() &&
  ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname);

const baseURL = isBrowserDev ? undefined : import.meta.env.VITE_API_BASE_URL;

export const api = axios.create({
  baseURL,
  headers: {
    "Content-Type": "application/json"
  }
});

let refreshPromise: Promise<AuthResponse> | null = null;

// All HTTP, session-init and socket refreshes share token rotation.
export function refreshSession(): Promise<AuthResponse> {
  if (refreshPromise) return refreshPromise;
  const token = useAuthStore.getState().refreshToken;
  if (!token) return Promise.reject(new Error("No refresh token available."));
  refreshPromise = (async () => {
    for (let attempt = 0; ; attempt++) {
      try { return await api.post<AuthResponse>("/api/auth/refresh", { refreshToken: token }); }
      catch (error) {
        const status = axios.isAxiosError(error) ? error.response?.status : undefined;
        const transient = axios.isAxiosError(error) && (!status || status === 429 || status >= 500);
        if (!transient || attempt >= 2 || useAuthStore.getState().refreshToken !== token) throw error;
        await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
      }
    }
  })().then(({ data }) => {
      const access = data.accessToken || data.token;
      if (!access) throw new Error("Refresh response did not include an access token.");
      if (useAuthStore.getState().refreshToken !== token) throw new Error("Session changed during refresh.");
      useAuthStore.getState().setTokens(access, data.refreshToken || token);
      return data;
    }).finally(() => { refreshPromise = null; });
  return refreshPromise;
}

function isAuthenticationRequest(url: string | undefined) {
  return Boolean(
    url?.includes("/api/auth/user/login") ||
      url?.includes("/api/auth/user/register") ||
      url?.includes("/api/auth/google") ||
      url?.includes("/api/auth/apple")
  );
}

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const isRefreshCall = original?.url?.includes("/api/auth/refresh");
    const isLoginAttempt = isAuthenticationRequest(original?.url);

    if (error.response?.status !== 401 || !original || original._retry || isRefreshCall || isLoginAttempt) {
      return Promise.reject(error);
    }

    original._retry = true;
    const refreshToken = useAuthStore.getState().refreshToken;

    if (!refreshToken) {
      useAuthStore.getState().logout({ preservePendingPayment: true });
      return Promise.reject(error);
    }

    try {
      const refreshed = await refreshSession();
      const access = refreshed.accessToken || refreshed.token;
      original.headers.Authorization = `Bearer ${access}`;
      return api(original);
    } catch (refreshError) {
      const status =
        typeof refreshError === "object" && refreshError && "response" in refreshError
          ? (refreshError as { response?: { status?: number } }).response?.status
          : undefined;
      if (status === 401 || status === 403) {
        useAuthStore.getState().logout({ preservePendingPayment: true });
        toast.error("Your session expired. Please sign in again.");
        window.location.assign("/login");
      }
      return Promise.reject(refreshError);
    }
  }
);
