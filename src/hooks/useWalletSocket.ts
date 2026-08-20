import { useEffect } from "react";
import { registerWalletSocketEvents } from "../services/walletSocket";
import { useAuthStore } from "../stores/authStore";

export function useWalletSocket() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const accessToken = useAuthStore((state) => state.accessToken);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      return;
    }

    return registerWalletSocketEvents();
  }, [accessToken, isAuthenticated]);
}
