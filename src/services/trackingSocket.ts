import { emitSocket, emitSocketWithAck } from "./socket";
import type { LiveLocation } from "../stores/orderStore";

type TrackingJoinAck = {
  success: boolean;
  currentLocation?: LiveLocation | null;
  isStale?: boolean;
  error?: string;
};

type TrackingLocationAck = {
  success: boolean;
  location?: LiveLocation | null;
  isStale?: boolean;
  error?: string;
};

export function joinTracking(orderId: string) {
  const payload = { orderId };
  // console.log("[tracking] tracking:join call", payload);
  return emitSocketWithAck<TrackingJoinAck, { orderId: string }>("tracking:join", payload)
    .then((response) => {
      // console.log("[tracking] tracking:join response", response);
      return response;
    })
    .catch((error) => {
      // console.log("[tracking] tracking:join error", error);
      throw error;
    });
}

export function leaveTracking(orderId: string) {
  const payload = { orderId };
  // console.log("[tracking] tracking:leave call", payload);
  emitSocket("tracking:leave", payload);
}

export function getTrackingLocation(orderId: string) {
  const payload = { orderId };
  // console.log("[tracking] tracking:getLocation call", payload);
  return emitSocketWithAck<TrackingLocationAck, { orderId: string }>("tracking:getLocation", payload)
    .then((response) => {
      // console.log("[tracking] tracking:getLocation response", response);
      return response;
    })
    .catch((error) => {
      // console.log("[tracking] tracking:getLocation error", error);
      throw error;
    });
}
