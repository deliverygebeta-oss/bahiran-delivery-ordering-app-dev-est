import { useEffect } from "react";
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { resumePendingPayment } from "../services/telebirrPayment";
import { useAuthStore } from "../stores/authStore";
import { useSocketStore } from "../stores/socketStore";
import { PENDING_PAYMENT_TTL, savePendingPayment, usePaymentStore } from "../stores/paymentStore";
import { isPaymentOrderId } from "../lib/paymentEligibility";

export function usePaymentRecovery() {
  useEffect(() => {
    // Capture before session initialization can redirect an expired session to sign-in.
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get("orderId");
    const txRef = params.get("txRef");
    if (isPaymentOrderId(orderId) && txRef) {
      try { savePendingPayment({ orderId, txRef, method: "telebirr", at: Date.now() }); }
      catch { /* The return handler explains conflicts/storage failures once mounted. */ }
    }
  }, []);
  const token = useAuthStore((state) => state.accessToken);
  const initializing = useAuthStore((state) => state.isInitializing);
  const connected = useSocketStore((state) => state.isConnected);
  const pending = usePaymentStore((state) => state.pendingPayment);
  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(() => { void resumePendingPayment(); }, Math.max(0, pending.at + PENDING_PAYMENT_TTL - Date.now()));
    return () => window.clearTimeout(timer);
  }, [pending]);
  useEffect(() => {
    if (initializing || !token) return;
    const resume = () => { void resumePendingPayment(); };
    const visible = () => { if (document.visibilityState === "visible") resume(); };
    resume();
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("online", resume);
    const nativeListener = Capacitor.isNativePlatform() ? App.addListener("appStateChange", ({ isActive }) => { if (isActive) resume(); }) : null;
    return () => {
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("online", resume);
      void nativeListener?.then((listener) => listener.remove()).catch(() => {});
    };
  }, [token, initializing, connected]);
}
