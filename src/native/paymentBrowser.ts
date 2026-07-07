import { Browser } from "@capacitor/browser";
import { Capacitor } from "@capacitor/core";

export async function openPaymentUrl(url: string) {
  if (Capacitor.isNativePlatform()) {
    await Browser.open({
      url,
      presentationStyle: "fullscreen",
      toolbarColor: "#5c3d2e"
    });
    return;
  }

  window.location.assign(url);
}

export async function closePaymentBrowser() {
  if (!Capacitor.isNativePlatform()) {
    return;
  }

  try {
    await Browser.close();
  } catch {
    // Browser.close can reject if no in-app browser is currently open.
  }
}
