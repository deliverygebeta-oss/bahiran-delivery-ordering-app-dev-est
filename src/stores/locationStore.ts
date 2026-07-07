import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type UserLocation = {
  userLat: number;
  userLng: number;
};

type LocationState = {
  location: UserLocation | null;
  isLocationChecked: boolean;
  setLocation: (location: UserLocation | null) => void;
  setLocationChecked: (isLocationChecked: boolean) => void;
};

export const useLocationStore = create<LocationState>()(
  persist(
    (set) => ({
      location: null,
      isLocationChecked: false,
      setLocation: (location) => set({ location, isLocationChecked: true }),
      setLocationChecked: (isLocationChecked) => set({ isLocationChecked })
    }),
    {
      name: "bahiran-user-location",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        location: state.location,
        isLocationChecked: state.isLocationChecked
      })
    }
  )
);
