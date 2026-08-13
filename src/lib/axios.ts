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
      useAuthStore.getState().logout();
      return Promise.reject(error);
    }

    try {
      refreshPromise ??= api.post<AuthResponse>("/api/auth/refresh", { refreshToken }).then((response) => response.data);
      const refreshed = await refreshPromise;
      refreshPromise = null;
      const access = refreshed.accessToken || refreshed.token;

      const nextRefreshToken = refreshed.refreshToken || refreshToken;
      if (!access || !nextRefreshToken) {
        throw new Error("Refresh response did not include tokens");
      }

      useAuthStore.getState().setTokens(access, nextRefreshToken);
      original.headers.Authorization = `Bearer ${access}`;
      return api(original);
    } catch (refreshError) {
      refreshPromise = null;
      const status =
        typeof refreshError === "object" && refreshError && "response" in refreshError
          ? (refreshError as { response?: { status?: number } }).response?.status
          : undefined;
      if (status === 401 || status === 403) {
        useAuthStore.getState().logout();
        toast.error("Your session expired. Please sign in again.");
        window.location.assign("/login");
      }
      return Promise.reject(refreshError);
    }
  }
);
