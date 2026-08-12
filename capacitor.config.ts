import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.bahirandelivery.app",
  appName: "Bahiran Delivery",
  webDir: "dist",
  bundledWebRuntime: false,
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
        apple: false,
        twitter: false
      }
    }
  },

  server: {
    url: "https://gbt.bahirandelivery.com/",
    androidScheme: "https",
    cleartext: false,
    allowNavigation: [
      "gbt.bahirandelivery.com",
      "*.bahirandelivery.com",
      "checkout.chapa.co",
      "*.chapa.co",
      "*.chapa.link",
      "*.telebirr.com",
      "*.ethiotelecom.et",
      "*.cbe.com.et",
      "*.mpesa.com",
      "*.safaricom.et",
      "*"
    ]
  }
};

export default config;
