import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.gebetatech.bahirandelivery",
  appName: "Bahiran Delivery",
  webDir: "dist",
  bundledWebRuntime: false,
  plugins: {
    LocalNotifications: {
      iconColor: "#5c3d2e",
      sound: "bahiran_notification.wav"
    }
  },
  server: {
    androidScheme: "https"
  }
};

export default config;
