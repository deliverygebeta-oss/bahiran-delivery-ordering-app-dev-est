import { api } from "../lib/axios";
import type { Address, User } from "../types";

export function getProfile() {
  return api.get<{ user: User }>("/api/users/profile").then((response) => response.data.user);
}

export function updateProfile(payload: Partial<Pick<User, "name" | "email" | "address" | "photo">>) {
  return api.patch<{ user: User }>("/api/users/profile", payload).then((response) => response.data.user);
}

export function addAddress(payload: Omit<Address, "_id"> & { setDefault?: boolean }) {
  return api.post<{ address: Address }>("/api/users/addresses", payload).then((response) => response.data.address);
}

export function updateAddress(id: string, payload: Partial<Omit<Address, "_id">>) {
  return api.patch<{ address: Address }>(`/api/users/addresses/${id}`, payload).then((response) => response.data.address);
}

export function deleteAddress(id: string) {
  return api.delete<{ message?: string }>(`/api/users/addresses/${id}`).then((response) => response.data);
}

export function requestAccountDeletion(reason?: string) {
  return api.post<{ message?: string }>("/api/account-deletion/request", { reason }).then((response) => response.data);
}
