import { orderNotificationRule, shouldAnnounceOrderNotification } from "../services/orderNotificationPolicy";
import { useOrderStore } from "../stores/orderStore";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { openIncomingCallPush } from "../services/incomingCallPush";

const ORDER_CHANNEL_ID = "bahiran-order-updates-v2";
const VOICE_CALL_CHANNEL_ID = "voice_calls";
const ORDER_NOTIFICATION_SOUND = "bahiran_notification.wav";

let initPromise: Promise<boolean> | null = null;

function notificationId(seed: string) {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) | 0;
  }
  return Math.abs(hash || Date.now()) % 2147483647;
}

export async function initNativeNotifications() {
  if (!Capacitor.isNativePlatform()) {
    return false;
  }

  initPromise ??= (async () => {
    const permission = await LocalNotifications.checkPermissions();
    const display = permission.display === "prompt" ? await LocalNotifications.requestPermissions() : permission;

    await ensureOrderNotificationChannel();
    await ensureVoiceCallNotificationChannel();

    await LocalNotifications.addListener("localNotificationActionPerformed", (action) => {
      const orderId = action.notification.extra?.orderId;
      if (typeof orderId === "string" && orderId) {
        window.location.assign(`/orders/${orderId}`);
        return;
      }
      if (action.notification.extra?.type === "INCOMING_CALL") {
        openIncomingCallPush(action.notification.extra);
      }
    });

    return display.display === "granted";
  })().catch((error) => {
    // console.warn("[notifications] native setup failed", error);
    initPromise = null;
    return false;
  });

  return initPromise;
}

async function ensureVoiceCallNotificationChannel() {
  if (Capacitor.getPlatform() !== "android") {
    return;
  }

  const existingChannels = await LocalNotifications.listChannels().catch(() => ({ channels: [] }));
  const existingChannel = existingChannels.channels.find((channel) => channel.id === VOICE_CALL_CHANNEL_ID);

  if (existingChannel && existingChannel.vibration && (existingChannel.importance ?? 0) >= 4) {
    return;
  }

  if (existingChannel) {
    await LocalNotifications.deleteChannel({ id: VOICE_CALL_CHANNEL_ID }).catch(() => undefined);
  }

  await LocalNotifications.createChannel({
    id: VOICE_CALL_CHANNEL_ID,
    name: "Voice Calls",
    description: "Incoming Bahiran support voice calls.",
    importance: 5,
    visibility: 1,
    lights: true,
    lightColor: "#5c3d2e",
    vibration: true
  });
}

async function ensureOrderNotificationChannel() {
  if (Capacitor.getPlatform() !== "android") {
    return;
  }

  const existingChannels = await LocalNotifications.listChannels().catch(() => ({ channels: [] }));
  const existingChannel = existingChannels.channels.find((channel) => channel.id === ORDER_CHANNEL_ID);
  const soundIsConfigured = typeof existingChannel?.sound === "string" && existingChannel.sound.includes("bahiran_notification");

  if (existingChannel && existingChannel.vibration && soundIsConfigured && (existingChannel.importance ?? 0) >= 4) {
    return;
  }

  if (existingChannel) {
    await LocalNotifications.deleteChannel({ id: ORDER_CHANNEL_ID }).catch(() => undefined);
  }

  await LocalNotifications.createChannel({
      id: ORDER_CHANNEL_ID,
      name: "Order updates",
      description: "Updates about order status, drivers, payments, and delivery.",
      importance: 5,
      visibility: 1,
      lights: true,
      lightColor: "#5c3d2e",
      vibration: true,
      sound: ORDER_NOTIFICATION_SOUND
  });
}

export async function showNativeOrderNotification(options: {
  id: string;
  orderId?: string;
  event?: string;
  title: string;
  body?: string;
}) {
  if (!Capacitor.isNativePlatform()) {
    return;
  }

  const orderType = options.orderId ? useOrderStore.getState().ordersById[options.orderId]?.orderType : undefined;
  const rule = orderNotificationRule(options.event, orderType);
  if (!rule) return;

  const enabled = await initNativeNotifications();
  if (!enabled) {
    return;
  }

  if (!shouldAnnounceOrderNotification(options.orderId, rule, "native")) return;

  await LocalNotifications.schedule({
    notifications: [
      {
        id: notificationId(options.id),
        title: rule.title ?? options.title,
        body: options.body || "Open Bahiran Delivery for details.",
        largeBody: options.body,
        summaryText: "Bahiran Delivery",
        channelId: ORDER_CHANNEL_ID,
        group: "bahiran-order-updates",
        autoCancel: true,
        smallIcon: "notification_tab_icon",
        iconColor: "#5c3d2e",
        sound: ORDER_NOTIFICATION_SOUND,
        extra: {
          orderId: options.orderId,
          event: options.event
        }
      }
    ]
  }).catch((error) => {
    // console.warn("[notifications] native notification failed", error);
  });
}

export async function showNativeIncomingCallNotification(options: {
  id: string;
  callId?: string;
  callerName?: string;
}) {
  if (!Capacitor.isNativePlatform()) {
    return;
  }

  const enabled = await initNativeNotifications();
  if (!enabled) {
    return;
  }

  await LocalNotifications.schedule({
    notifications: [
      {
        id: notificationId(options.id),
        title: "Incoming voice call",
        body: options.callerName ? `${options.callerName} is calling` : "Bahiran support is calling",
        largeBody: options.callerName ? `${options.callerName} is calling` : "Bahiran support is calling",
        summaryText: "Bahiran Delivery",
        channelId: VOICE_CALL_CHANNEL_ID,
        autoCancel: true,
        smallIcon: "notification_tab_icon",
        iconColor: "#5c3d2e",
        extra: {
          type: "INCOMING_CALL",
          callId: options.callId
        }
      }
    ]
  }).catch((error) => {
    // console.warn("[notifications] native incoming call notification failed", error);
  });
}
