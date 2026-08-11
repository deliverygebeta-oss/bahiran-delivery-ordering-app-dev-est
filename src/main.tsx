import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "leaflet/dist/leaflet.css";
import "./styles.css";
import { initAndroidBackButton } from "./native/androidBackButton";
import { isConnectionLoadError } from "./lib/isConnectionLoadError";

const CONNECTION_RELOAD_COOLDOWN_MS = 10000;
let lastConnectionFallbackAt = 0;

initAndroidBackButton();

function showConnectionFallback() {
  const now = Date.now();
  if (now - lastConnectionFallbackAt < CONNECTION_RELOAD_COOLDOWN_MS) {
    return;
  }

  lastConnectionFallbackAt = now;
  window.dispatchEvent(new CustomEvent("bahiran:connection-load-error"));
}

window.addEventListener("vite:preloadError", (event) => {
  event.preventDefault();
  showConnectionFallback();
});

window.addEventListener("unhandledrejection", (event) => {
  if (isConnectionLoadError(event.reason)) {
    event.preventDefault();
    showConnectionFallback();
  }
});

const OLD_API_CACHE_KEY = "bahiran-api-cache";
const API_CACHE_CLEANUP_GUARD_KEY = "bahiran-api-cache-cleanup-v2";

try {
  if (typeof window !== "undefined" && window.localStorage) {
    if (!localStorage.getItem(API_CACHE_CLEANUP_GUARD_KEY)) {
      localStorage.removeItem(OLD_API_CACHE_KEY);
      localStorage.setItem(API_CACHE_CLEANUP_GUARD_KEY, "1");
    }
  }
} catch (cleanupError) {
  // console.warn("[App] failed to clean up old API cache", cleanupError);
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
