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

    if (error.response?.status !== 401 || !original || original._retry || isRefreshCall) {
      return Promise.reject(error);
    }

    original._retry = true;
    const refreshToken = useAuthStore.getState().refreshToken || useAuthStore.getState().hydrateRefreshToken();

    if (!refreshToken) {
      useAuthStore.getState().logout();
      window.location.assign("/login");
      return Promise.reject(error);
    }

    try {
      refreshPromise ??= api.post<AuthResponse>("/api/auth/refresh", { refreshToken }).then((response) => response.data);
      const refreshed = await refreshPromise;
      refreshPromise = null;
      const access = refreshed.accessToken || refreshed.token;

      if (!access || !refreshed.refreshToken) {
        throw new Error("Refresh response did not include tokens");
      }

      useAuthStore.getState().setTokens(access, refreshed.refreshToken);
      original.headers.Authorization = `Bearer ${access}`;
      return api(original);
    } catch (refreshError) {
      refreshPromise = null;
      useAuthStore.getState().logout();
      toast.error("Your session expired. Please sign in again.");
      window.location.assign("/login");
      return Promise.reject(refreshError);
    }
  }
);
