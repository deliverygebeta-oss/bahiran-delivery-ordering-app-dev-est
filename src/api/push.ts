import { api } from "../lib/axios";

export type UpdateFcmTokenPayload = {
  fcmToken: string;
  platform: "android" | "ios" | "web";
  deviceId?: string;
};

export async function updateFcmToken(payload: UpdateFcmTokenPayload) {
  return api.patch<{ message?: string }>("/api/auth/fcm-token", payload).then((response) => response.data);
}

export async function unregisterPushToken(payload: UpdateFcmTokenPayload) {
  return api.post<{ message?: string }>("/api/push/unregister", payload).then((response) => response.data);
}
