import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type UserLocation = {
  userLat: number;
  userLng: number;
};

const LOCATION_TTL_MS = 30 * 60 * 1000;

type LocationState = {
  location: UserLocation | null;
  locationUpdatedAt: number | null;
  isLocationChecked: boolean;
  setLocation: (location: UserLocation | null) => void;
  setLocationChecked: (isLocationChecked: boolean) => void;
  clearExpiredLocation: () => void;
};

function locationIsFresh(locationUpdatedAt: number | null) {
  return typeof locationUpdatedAt === "number" && Date.now() - locationUpdatedAt <= LOCATION_TTL_MS;
}

export const useLocationStore = create<LocationState>()(
  persist(
    (set, get) => ({
      location: null,
      locationUpdatedAt: null,
      isLocationChecked: false,
      setLocation: (location) => set({ location, locationUpdatedAt: location ? Date.now() : null, isLocationChecked: true }),
      setLocationChecked: (isLocationChecked) => set({ isLocationChecked }),
      clearExpiredLocation: () => {
        const state = get();
        if (state.location && !locationIsFresh(state.locationUpdatedAt)) {
          set({ location: null, locationUpdatedAt: null, isLocationChecked: false });
        }
      }
    }),
    {
      name: "bahiran-user-location",
      storage: createJSONStorage(() => localStorage),
      version: 1,
      migrate: (persisted) => {
        const state = persisted as Partial<LocationState> | undefined;
        const locationUpdatedAt = state?.locationUpdatedAt ?? (state?.location ? Date.now() : null);
        return {
          location: locationIsFresh(locationUpdatedAt) ? state?.location ?? null : null,
          locationUpdatedAt: locationIsFresh(locationUpdatedAt) ? locationUpdatedAt : null,
          isLocationChecked: locationIsFresh(locationUpdatedAt) ? Boolean(state?.isLocationChecked) : false
        };
      },
      onRehydrateStorage: () => (state) => {
        state?.clearExpiredLocation();
      },
      partialize: (state) => ({
        location: state.location,
        locationUpdatedAt: state.locationUpdatedAt,
        isLocationChecked: state.isLocationChecked
      })
    }
  )
);
