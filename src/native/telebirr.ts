import { Capacitor, registerPlugin } from "@capacitor/core";

export interface TelebirrPayPlugin {
  pay(options: { appId: string; shortCode: string; receiveCode: string }): Promise<{ code: number | string; message?: string }>;
}

export const TelebirrPay = registerPlugin<TelebirrPayPlugin>("TelebirrPay");
export function hasTelebirrPlugin() {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("TelebirrPay");
}
