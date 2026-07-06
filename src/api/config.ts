import { api } from "../lib/axios";
import type { FeeConfig } from "../types";

export async function getFeeConfig() {
  const response = await api.get<FeeConfig>("/api/config/fees");
  // console.log("Fee config response:", response);
  return response;
}

export async function getDeliveryDistance(originLat: number, originLng: number, destLat: number, destLng: number) {
  // console.log("Fetching delivery distance with params:", { originLat, originLng, destLat, destLng });
  const response = await api.get<{ distanceKm: number }>("/api/config/delivery-distance", {
    params: {
      originLat,
      originLng,
      destLat,
      destLng
    }
  });
  // console.log("Delivery distance response:", response);
  return response;
}
