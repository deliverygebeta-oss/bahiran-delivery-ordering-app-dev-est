import { create } from "zustand";
import type { FeeConfig } from "../types";
import { calculateDeliveryFee } from "../lib/utils";

type FeeState = {
  feeConfig: FeeConfig | null;
  deliveryDistanceKm: number | null;
  deliveryFee: number | null;
  vehicleClass: "car" | "motor" | "bicycle";
  setFeeConfig: (feeConfig: FeeConfig) => void;
  setDeliveryDistance: (distanceKm: number | null) => void;
  setVehicleClass: (vehicleClass: "car" | "motor" | "bicycle") => void;
  resetDeliveryData: () => void;
};

export const useFeeStore = create<FeeState>((set) => ({
  feeConfig: null,
  deliveryDistanceKm: null,
  deliveryFee: null,
  vehicleClass: "bicycle",
  setFeeConfig: (feeConfig) =>
    set((state) => ({
      feeConfig,
      deliveryFee:
        state.deliveryDistanceKm !== null
          ? calculateDeliveryFee(state.deliveryDistanceKm, state.vehicleClass, feeConfig)
          : state.deliveryFee
    })),
  setDeliveryDistance: (distanceKm) =>
    set((state) => ({
      deliveryDistanceKm: distanceKm,
      deliveryFee:
        distanceKm !== null && state.feeConfig
          ? calculateDeliveryFee(distanceKm, state.vehicleClass, state.feeConfig)
          : null
    })),
  setVehicleClass: (vehicleClass) =>
    set((state) => ({
      vehicleClass,
      deliveryFee:
        state.deliveryDistanceKm !== null && state.feeConfig
          ? calculateDeliveryFee(state.deliveryDistanceKm, vehicleClass, state.feeConfig)
          : state.deliveryFee
    })),
  resetDeliveryData: () =>
    set({ deliveryDistanceKm: null, deliveryFee: null })
}));
