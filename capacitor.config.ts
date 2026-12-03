import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.bahirandelivery.app",
  appName: "Bahiran Delivery",
  webDir: "dist",
  plugins: {
    LocalNotifications: {
      smallIcon: "notification_tab_icon",
      iconColor: "#5c3d2e",
      sound: "bahiran_notification.wav"
    },
    SocialLogin: {
      providers: {
        google: true,
        facebook: false,
        apple: true,
        twitter: false
      }
    }
  },

  server: {
    url: "https://gbt.bahirandelivery.com/",
    androidScheme: "https",
    cleartext: false,
    // Only the hosted application and existing Chapa flow retain WebView bridge access.
    // Other provider URLs open externally; do not grant arbitrary checkout hosts the bridge.
    allowNavigation: [
      "gbt.bahirandelivery.com",
      "checkout.chapa.co",
      "*.chapa.co",
      "*.chapa.link"
    ]
  }
};

export default config;
