import { useEffect } from "react";
import { refreshToken as refreshTokenRequest, getCurrentUser } from "../api/auth";
import { useAuthStore } from "../stores/authStore";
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

export function useSessionInit() {
  const hydrateRefreshToken = useAuthStore((state) => state.hydrateRefreshToken);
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

      const storedRefresh = hydrateRefreshToken();
      if (!storedRefresh) {
        setInitializing(false);
        return;
      }

      try {
        const auth = await refreshTokenRequest(storedRefresh);
        const access = auth.accessToken || auth.token;
        if (!access || !auth.refreshToken) {
          throw new Error("Missing refreshed tokens");
        }
        if (!active) {
          return;
        }
        setTokens(access, auth.refreshToken);
        setUser(auth.user || (await getCurrentUser()));
      } catch {
        if (active) {
          logout();
        }
      } finally {
        if (active) {
          setInitializing(false);
        }
      }
    }

    void init();
    return () => {
      active = false;
    };
  }, [hydrateRefreshToken, logout, setInitializing, setLocation, setLocationChecked, setTokens, setUser]);
}
