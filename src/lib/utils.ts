import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function money(value: number | undefined) {
  return `ETB ${(value ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;
}

export function usdMoney(value: number | undefined) {
  return (value ?? 0).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2
  });
}

export function initials(name?: string) {
  return (name || "BD")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function apiMessage(error: unknown) {
  if (typeof error === "object" && error && "response" in error) {
    const response = (error as { response?: { data?: { error?: string; message?: string } } }).response;
    return response?.data?.error || response?.data?.message || "Something went wrong. Check your connection.";
  }
  return "Something went wrong. Check your connection.";
}

export function calculateDeliveryFee(
  distanceKm: number,
  vehicleClass: "car" | "motor" | "bicycle" = "motor",
  feeConfig?: {
    car: { base: number; perKm: number };
    motor: { base: number; perKm: number };
    bicycle: { base: number; perKm: number };
  }
) {
  const cfg = feeConfig || {
    motor: { base: 100, perKm: 15 },
    car: { base: 100, perKm: 15 },
    bicycle: { base: 50, perKm: 10 }
  };

  const vehicle = cfg[vehicleClass] || cfg.motor;

  return Number((vehicle.base + vehicle.perKm * distanceKm).toFixed(2));
}

export function normalizeList<T>(payload: T[] | Record<string, unknown>, keys: string[]): T[] {
  if (Array.isArray(payload)) {
    return payload;
  }

  for (const key of keys) {
    const value = payload[key];
    if (Array.isArray(value)) {
      return value as T[];
    }
  }

  return [];
}

export function restaurantLocationFrom(value: unknown) {
  if (!value || typeof value !== "object") {
    return null;
  }

  const record = value as Record<string, unknown>;
  const location = record.location && typeof record.location === "object" ? (record.location as Record<string, unknown>) : null;
  const coordinates = Array.isArray(location?.coordinates)
    ? location.coordinates
    : Array.isArray(record.coordinates)
      ? record.coordinates
      : null;
  const lat = Number(record.restaurantLat ?? record.lat ?? record.latitude ?? location?.lat ?? location?.latitude ?? coordinates?.[1]);
  const lng = Number(record.restaurantLng ?? record.lng ?? record.longitude ?? location?.lng ?? location?.longitude ?? coordinates?.[0]);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  return { userLat: lat, userLng: lng };
}
