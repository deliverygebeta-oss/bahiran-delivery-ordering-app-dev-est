import { Capacitor } from "@capacitor/core";
import {
  PushNotifications,
  type PushNotificationToken,
  type PushNotificationSchema,
  type ActionPerformed
} from "@capacitor/push-notifications";
import { updateFcmToken } from "../api/push";
import { openIncomingCallPush } from "../services/incomingCallPush";
import { showNativeIncomingCallNotification, showNativeOrderNotification } from "./nativeNotifications";

const FCM_TOKEN_KEY = "bahiran_fcm_token";
let listenerRemovers: Array<() => void> = [];
let registeredToken: string | null = null;

function readStoredFcmToken() {
  if (typeof localStorage === "undefined") {
    return null;
  }
  return localStorage.getItem(FCM_TOKEN_KEY);
}

function writeStoredFcmToken(token: string) {
  if (typeof localStorage === "undefined") {
    return;
  }
  localStorage.setItem(FCM_TOKEN_KEY, token);
}

function clearStoredFcmToken() {
  if (typeof localStorage === "undefined") {
    return;
  }
  localStorage.removeItem(FCM_TOKEN_KEY);
}

function clearPushNotificationListeners() {
  listenerRemovers.forEach((remove) => {
    try {
      remove();
    } catch {
      // ignore listener cleanup failures
    }
  });
  listenerRemovers = [];
  registeredToken = null;
}

function pushPlatform() {
  const platform = Capacitor.getPlatform();
  if (platform === "ios") {
    return "ios";
  }
  if (platform === "web") {
    return "web";
  }
  return "android";
}

function handlePushNotificationReceived(notification: PushNotificationSchema) {
  const data = notification.data as Record<string, unknown> | undefined;
  const orderId = typeof data?.orderId === "string" ? data.orderId : typeof data?.orderID === "string" ? data.orderID : undefined;
  const type = typeof data?.type === "string" ? data.type : undefined;
  const callId = typeof data?.callId === "string" ? data.callId : undefined;
  const callerName = typeof data?.callerName === "string" ? data.callerName : undefined;
  const title = notification.title || "Bahiran Delivery";
  const body = notification.body || (typeof data?.message === "string" ? data.message : "Open Bahiran Delivery for details.");

  if (type === "INCOMING_CALL") {
    // Android's CallMessagingService displays this even without a running WebView.
    if (Capacitor.getPlatform() === "android") return;
    void showNativeIncomingCallNotification({
      id: `call:${callId ?? notification.id ?? Date.now()}`,
      callId,
      callerName
    });
    return;
  }

  if (orderId) {
    void showNativeOrderNotification({
      id: `push:${notification.id ?? Date.now()}`,
      orderId,
      event: typeof data?.event === "string" ? data.event : type?.startsWith("order:") ? type : undefined,
      title,
      body
    });
  }
}

function handlePushNotificationActionPerformed(action: ActionPerformed) {
  // console.log("[push] action performed", action);
  const data = action.notification.data as Record<string, unknown> | undefined;
  const orderId = typeof data?.orderId === "string" ? data.orderId : typeof data?.orderID === "string" ? data.orderID : undefined;
  const type = typeof data?.type === "string" ? data.type : undefined;
  if (type === "INCOMING_CALL") {
    openIncomingCallPush(data);
    return;
  }
  if (orderId) {
    window.location.assign(`/orders/${encodeURIComponent(orderId)}`);
  }
}

export async function stopPushNotifications() {
  if (!Capacitor.isNativePlatform()) {
    return;
  }

  clearPushNotificationListeners();
  clearStoredFcmToken();
  if (typeof PushNotifications.removeAllListeners === "function") {
    try {
      await PushNotifications.removeAllListeners();
    } catch {
      // ignore
    }
  }
}

export async function ensureFcmTokenSent(accessToken: string) {
  if (!Capacitor.isNativePlatform() || !accessToken) {
    return false;
  }

  const token = readStoredFcmToken();
  if (!token) {
    return false;
  }

  try {
    await updateFcmToken({
      fcmToken: token,
      platform: pushPlatform()
    });
    return true;
  } catch (error) {
    // console.warn("[push] failed to resend stored FCM token", error);
    return false;
  }
}

export async function initPushNotifications(accessToken: string) {
  if (!Capacitor.isNativePlatform()) {
    return false;
  }

  if (!accessToken) {
    return false;
  }

  clearPushNotificationListeners();

  try {
    const currentPermissions = await PushNotifications.checkPermissions();
    const permissionResult = currentPermissions.receive === "prompt" ? await PushNotifications.requestPermissions() : currentPermissions;
    if (permissionResult.receive !== "granted") {
      return false;
    }

    const registrationListener = await PushNotifications.addListener("registration", async (token: PushNotificationToken) => {
      try {
        // console.log("[push] registration token", token.value);
        if (registeredToken === token.value) {
          return;
        }

        await updateFcmToken({
          fcmToken: token.value,
          platform: pushPlatform()
        });
        registeredToken = token.value;
        writeStoredFcmToken(token.value);
      } catch (error) {
        // console.warn("[push] failed to update FCM token", error);
      }
    });
    listenerRemovers.push(() => registrationListener.remove());

    const registrationErrorListener = await PushNotifications.addListener("registrationError", (error) => {
      // console.warn("[push] registration failed", error);
    });
    listenerRemovers.push(() => registrationErrorListener.remove());

    const receivedListener = await PushNotifications.addListener("pushNotificationReceived", (notification: PushNotificationSchema) => {
      handlePushNotificationReceived(notification);
    });
    listenerRemovers.push(() => receivedListener.remove());

    const actionListener = await PushNotifications.addListener("pushNotificationActionPerformed", (action: ActionPerformed) => {
      handlePushNotificationActionPerformed(action);
    });
    listenerRemovers.push(() => actionListener.remove());

    await PushNotifications.register();
    return true;
  } catch (error) {
    // console.warn("[push] initialization failed", error);
    clearPushNotificationListeners();
    return false;
  }
}
