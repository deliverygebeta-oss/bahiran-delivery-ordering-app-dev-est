import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "leaflet/dist/leaflet.css";
import "./styles.css";
import { initAndroidBackButton } from "./native/androidBackButton";

initAndroidBackButton();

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
  console.warn("[App] failed to clean up old API cache", cleanupError);
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
