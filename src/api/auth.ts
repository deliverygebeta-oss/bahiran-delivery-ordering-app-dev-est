import { api } from "../lib/axios";
import { useAuthStore } from "../stores/authStore";
import type { AuthResponse, User } from "../types";

export type LoginPayload = {
  phone: string;
  password: string;
};

export type RegisterPayload = {
  name: string;
  phone: string;
  password: string;
  email?: string;
  registeredBy?: string;
};

export function login(payload: LoginPayload) {
  return api.post<AuthResponse>("/api/auth/user/login", payload).then((response) => {
    // console.log("POST /api/auth/user/login response:", response.data);
    return response.data;
  });
}

export function googleLogin(idToken: string) {
  return api.post<AuthResponse>("/api/auth/google", { idToken }).then((response) => response.data);
}

export function appleLogin(idToken: string, name?: string) {
  return api.post<AuthResponse>("/api/auth/apple", {
    idToken,
    ...(name ? { name } : {})
  }).then((response) => response.data);
}

export function register(payload: RegisterPayload) {
  return api.post<AuthResponse>("/api/auth/user/register", payload).then((response) => response.data);
}

export function refreshToken(refreshToken: string) {
  return api.post<AuthResponse>("/api/auth/refresh", { refreshToken }).then((response) => response.data);
}

export function logout() {
  // console.log("Logging out...");
  return api.post<{ message?: string }>("/api/auth/logout").then((response) => {
    // console.log(response.data);
    return response.data;
  });
}

export function getCurrentUser() {
  return api.get<User>("/api/auth/me").then((response) => response.data);
}

export function changePassword(payload: { currentPassword: string; newPassword: string }) {
  const token = useAuthStore.getState().accessToken;

  return api.post<{ message?: string }>('/api/auth/change-password', payload, {
    headers: {
      Authorization: token ? `Bearer ${token}` : undefined
    }
  }).then((response) => response.data);
}
