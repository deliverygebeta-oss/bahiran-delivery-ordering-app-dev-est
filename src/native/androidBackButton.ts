import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";

/**
 * Initializes Android hardware back button listener for Capacitor native app.
 * Behavior:
 * - If path is not "/", go back in history.
 * - If path is "/", exit the app.
 */
export function initAndroidBackButton() {
  if (!Capacitor.isNativePlatform()) {
    return;
  }

  App.addListener("backButton", () => {
    if (window.location.pathname !== "/") {
      window.history.back();
    } else {
      App.exitApp();
    }
  });
}
