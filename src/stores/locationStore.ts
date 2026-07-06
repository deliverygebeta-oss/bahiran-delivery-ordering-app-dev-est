import { create } from "zustand";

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

export const useLocationStore = create<LocationState>((set) => ({
  location: null,
  isLocationChecked: false,
  setLocation: (location) => set({ location, isLocationChecked: true }),
  setLocationChecked: (isLocationChecked) => set({ isLocationChecked })
}));