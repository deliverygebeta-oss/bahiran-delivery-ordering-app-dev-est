import { useEffect } from "react";
import { disconnectSocket, connectSocket } from "../services/socket";
import { registerOrderSocketEvents } from "../services/orderSocketEvents";
import { useAuthStore } from "../stores/authStore";

export function useOrderSocket() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const accessToken = useAuthStore((state) => state.accessToken);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      disconnectSocket();
      return;
    }

    connectSocket();
    const teardown = registerOrderSocketEvents();

    return () => {
      teardown();
    };
  }, [accessToken, isAuthenticated]);
}
