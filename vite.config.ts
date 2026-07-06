import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
const apiTarget =
  env.VITE_API_BASE_URL || "https://app.bahirandelivery.com";

const proxyTarget = apiTarget
  .replace(/^http:\/\//, "https://")
  .replace(/\/$/, "");
  const proxy = {
    "/api": {
      target: proxyTarget,
      changeOrigin: true,
      secure: false
    }
  };

  const isCapacitor = env.VITE_CAPACITOR === "true";

  return {
    plugins: [
      react(),
      ...(!isCapacitor
        ? [
            VitePWA({
              registerType: "autoUpdate",
              includeAssets: ["pwa-192.svg", "pwa-512.svg"],
              manifestFilename: "manifest.webmanifest",
              workbox: {
                navigateFallback: "/index.html"
              }
            })
          ]
        : [])
    ],
    server: {
      proxy
    },
    preview: {
      proxy
    }
  };
});
