import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.gebetatech.bahirandelivery",
  appName: "Bahiran Delivery",
  webDir: "dist",
  bundledWebRuntime: false,

  server: {
    url: "https://gbt.bahirandelivery.com/",
    androidScheme: "https",
    cleartext: false
  }
};

export default config;