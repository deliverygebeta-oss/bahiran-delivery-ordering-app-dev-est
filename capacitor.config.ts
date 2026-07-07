import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.gebetatech.bahirandelivery",
  appName: "Bahiran Delivery",
  webDir: "dist",
  bundledWebRuntime: false,
  plugins: {
    LocalNotifications: {
      smallIcon: "notification_tab_icon",
      iconColor: "#5c3d2e",
      sound: "bahiran_notification.wav"
    }
  },

  server: {
    url: "https://gbt.bahirandelivery.com/",
    androidScheme: "https",
    cleartext: false
  }
};

export default config;
