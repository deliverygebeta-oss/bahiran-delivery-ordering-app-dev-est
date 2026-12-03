import { useEffect } from "react";
import { refreshToken as refreshTokenRequest, getCurrentUser } from "../api/auth";
import { cleanupLegacyAuthStorage, useAuthStore } from "../stores/authStore";
import { useLocationStore, type UserLocation } from "../stores/locationStore";

function getBrowserLocation(): Promise<UserLocation | null> {
  if (!navigator.geolocation) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          userLat: position.coords.latitude,
          userLng: position.coords.longitude
        });
      },
      () => resolve(null),
      {
        enableHighAccuracy: true,
        timeout: 5000,
        maximumAge: 60000
      }
    );
  });
}

function responseStatus(error: unknown) {
  if (typeof error === "object" && error && "response" in error) {
    return (error as { response?: { status?: number } }).response?.status;
  }
  return undefined;
}

export function useSessionInit() {
  const hydrateStoredSession = useAuthStore((state) => state.hydrateStoredSession);
  const setInitializing = useAuthStore((state) => state.setInitializing);
  const setTokens = useAuthStore((state) => state.setTokens);
  const setUser = useAuthStore((state) => state.setUser);
  const logout = useAuthStore((state) => state.logout);
  const setLocation = useLocationStore((state) => state.setLocation);
  const setLocationChecked = useLocationStore((state) => state.setLocationChecked);

  useEffect(() => {
    let active = true;

    async function init() {
      const location = await getBrowserLocation();
      if (!active) {
        return;
      }
      setLocation(location);
      setLocationChecked(true);

      const { accessToken: storedAccess, refreshToken: storedRefresh } = hydrateStoredSession();
      if (!storedRefresh && !storedAccess) {
        cleanupLegacyAuthStorage();
        setInitializing(false);
        return;
      }

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        cleanupLegacyAuthStorage();
        setInitializing(false);
        return;
      }

      try {
        if (!storedRefresh) {
          setUser(await getCurrentUser());
          return;
        }

        const auth = await refreshTokenRequest(storedRefresh);
        const access = auth.accessToken || auth.token;
        const nextRefresh = auth.refreshToken || storedRefresh;
        if (!access || !nextRefresh) {
          throw new Error("Missing refreshed tokens");
        }
        if (!active) {
          return;
        }
        setTokens(access, nextRefresh);
        setUser(auth.user || (await getCurrentUser()));
      } catch (error) {
        if (active && storedAccess) {
          try {
            setUser(await getCurrentUser());
            return;
          } catch (profileError) {
            const status = responseStatus(profileError) ?? responseStatus(error);
            if (status === 401 || status === 403) {
              logout({ preservePendingPayment: true });
            }
            return;
          }
        } else if (active) {
          const status = responseStatus(error);
          if (status === 401 || status === 403) {
            logout({ preservePendingPayment: true });
          }
        }
      } finally {
        if (active) {
          cleanupLegacyAuthStorage();
          setInitializing(false);
        }
      }
    }

    void init();
    return () => {
      active = false;
    };
  }, [hydrateStoredSession, logout, setInitializing, setLocation, setLocationChecked, setTokens, setUser]);
}
