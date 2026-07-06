import { useEffect, useState } from "react";
import { onReliableSocket } from "../services/socket";
import { getTrackingLocation, joinTracking, leaveTracking } from "../services/trackingSocket";
import type { LiveLocation } from "../stores/orderStore";

type TrackingSignal = "normal" | "stale" | "unreachable" | "disconnected";

export function useOrderTracking(orderId: string | undefined) {
  const [location, setLocation] = useState<LiveLocation | null>(null);
  const [signal, setSignal] = useState<TrackingSignal>("normal");
  const [isStale, setIsStale] = useState(false);

  useEffect(() => {
    if (!orderId) {
      return;
    }

    let active = true;

    function applyLocation(nextLocation: LiveLocation | null | undefined, nextIsStale?: boolean) {
      if (!active || !nextLocation) {
        return;
      }
      setLocation(nextLocation);
      setSignal("normal");
      setIsStale(Boolean(nextIsStale));
    }

    joinTracking(orderId)
      .then((ack) => {
        if (!active) {
          return;
        }
        if (!ack.success) {
          setSignal("unreachable");
          return;
        }
        applyLocation(ack.currentLocation, ack.isStale);
      })
      .catch(() => {
        if (active) {
          setSignal("unreachable");
        }
      });

    getTrackingLocation(orderId)
      .then((ack) => {
        if (!ack.success) {
          return;
        }
        applyLocation(ack.location, ack.isStale);
      })
      .catch(() => undefined);

    const offLocation = onReliableSocket<LiveLocation & { orderId?: string; currentLocation?: LiveLocation; isStale?: boolean }>("tracking:locationUpdate", (payload) => {
      if (payload.orderId && payload.orderId !== orderId) {
        return;
      }
      setLocation(payload.currentLocation || payload);
      setSignal("normal");
      setIsStale(Boolean(payload.isStale));
    });
    const offStarted = onReliableSocket<{ orderId?: string }>("tracking:started", (payload) => {
      if (!payload.orderId || payload.orderId === orderId) {
        joinTracking(orderId)
          .then((ack) => applyLocation(ack.currentLocation, ack.isStale))
          .catch(() => undefined);
      }
    });
    const offStale = onReliableSocket<{ orderId?: string }>("tracking:locationStale", (payload) => {
      if (!payload.orderId || payload.orderId === orderId) {
        setSignal("stale");
        setIsStale(true);
      }
    });
    const offUnreachable = onReliableSocket<{ orderId?: string }>("tracking:driverUnreachable", (payload) => {
      if (!payload.orderId || payload.orderId === orderId) {
        setSignal("unreachable");
      }
    });
    const offDisconnected = onReliableSocket<{ orderId?: string }>("tracking:driverDisconnected", (payload) => {
      if (!payload.orderId || payload.orderId === orderId) {
        setSignal("disconnected");
      }
    });

    return () => {
      active = false;
      offLocation();
      offStarted();
      offStale();
      offUnreachable();
      offDisconnected();
      leaveTracking(orderId);
    };
  }, [orderId]);

  return { location, signal, isStale };
}
