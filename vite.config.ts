import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  const apiTarget = env.VITE_API_BASE_URL ;
  const proxyTarget = apiTarget.replace(/^http:\/\//, "https://").replace(/\/$/, "");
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
              includeAssets: [
                "pwa-192.svg",
                "pwa-512.svg",
                "images/bahiran_kid_no_background.webp",
                "images/tab_icon.webp",
                "images/notification_tab_icon.webp"
              ],
              manifestFilename: "manifest.webmanifest",
              workbox: {
                globPatterns: ["**/*.{js,css,html,svg,png,webp,ico,woff2}"],
                navigateFallback: "/index.html",
                cleanupOutdatedCaches: true,
                runtimeCaching: [
                  {
                    urlPattern: ({ request }) => request.mode === "navigate",
                    handler: "NetworkFirst",
                    options: {
                      cacheName: "bahiran-pages",
                      networkTimeoutSeconds: 4
                    }
                  },
                  {
                    urlPattern: ({ request }) => request.destination === "image",
                    handler: "CacheFirst",
                    options: {
                      cacheName: "bahiran-images",
                      expiration: {
                        maxEntries: 80,
                        maxAgeSeconds: 60 * 60 * 24 * 30
                      },
                      cacheableResponse: {
                        statuses: [0, 200]
                      }
                    }
                  },
                  {
                    urlPattern: ({ request }) =>
                      request.destination === "style" ||
                      request.destination === "script" ||
                      request.destination === "font" ||
                      request.destination === "manifest",
                    handler: "CacheFirst",
                    options: {
                      cacheName: "bahiran-static-assets",
                      expiration: {
                        maxEntries: 80,
                        maxAgeSeconds: 60 * 60 * 24 * 30
                      },
                      cacheableResponse: {
                        statuses: [0, 200]
                      }
                    }
                  },
                  {
                    urlPattern: ({ url, request }) => request.method === "GET" && url.pathname.startsWith("/api/"),
                    handler: "NetworkFirst",
                    options: {
                      cacheName: "bahiran-api-get",
                      networkTimeoutSeconds: 5,
                      expiration: {
                        maxEntries: 80,
                        maxAgeSeconds: 60 * 60 * 6
                      },
                      cacheableResponse: {
                        statuses: [0, 200]
                      }
                    }
                  }
                ]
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
