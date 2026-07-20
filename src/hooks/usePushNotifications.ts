import { useEffect } from "react";
import { useAuthStore } from "../stores/authStore";
import { initPushNotifications, stopPushNotifications } from "../native/pushNotifications";

export function usePushNotifications() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      void stopPushNotifications();
      return;
    }

    void initPushNotifications(accessToken);
    return () => {
      void stopPushNotifications();
    };
  }, [accessToken, isAuthenticated]);
}
