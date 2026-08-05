import { Bike } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ManagedOrder } from "../../stores/orderStore";

type DriverSearchRadarProps = {
  order: ManagedOrder;
};

export function DriverSearchRadar({ order }: DriverSearchRadarProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsedSeconds((value) => value + 1);
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  const helperText = useMemo(() => {
    if (elapsedSeconds >= 120) {
      return "This is taking longer than usual. Please stay on this page while we continue searching.";
    }

    if (elapsedSeconds >= 60) {
      return "Still searching. Nearby drivers may be busy, but we’re still trying.";
    }

    return "We’re matching your order with an available driver. This usually takes a moment.";
  }, [elapsedSeconds]);

  const nearbyDriverCount = order.searchProgress?.driversFound;
  const driverCountText =
    typeof nearbyDriverCount === "number" && nearbyDriverCount > 0
      ? `${nearbyDriverCount} nearby driver${nearbyDriverCount === 1 ? "" : "s"} found`
      : "Checking nearby drivers…";

  return (
    <div
      className="overflow-hidden rounded-[24px] border border-[#f2e2c8] bg-gradient-to-br from-[#fff9f0] via-white to-[#fef6ea] p-4 shadow-[0_12px_32px_rgba(75,46,31,0.12)]"
      aria-live="polite"
      aria-label="Searching for nearby delivery drivers"
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(255,202,152,0.24),_transparent_64%)]" />
      <div className="relative flex items-start gap-3">
        <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
          <div className="absolute inset-0 rounded-full border border-[#e8c897] motion-safe:animate-pulse" />
          <div className="absolute inset-2 rounded-full border border-[#f0d4a8] motion-safe:animate-[spin_6s_linear_infinite]" />
          <div className="absolute inset-0 rounded-full border border-[#f2a851]/30" />
          <div className="absolute inset-0 rounded-full border border-[#f2a851]/20 scale-125 motion-safe:animate-ping" />
          <div className="relative grid h-10 w-10 place-items-center rounded-full bg-coffee text-white shadow-soft">
            <Bike className="h-5 w-5" />
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#ffca98] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[#5b351d]">
              <span className="h-2 w-2 rounded-full bg-[#4f7a2d] motion-safe:animate-pulse" />
              Searching
            </span>
          </div>

          <h3 className="mt-2 font-display text-base font-bold text-coffee-dark">
            Looking for delivery guys nearby
          </h3>
          <p className="mt-1 font-body text-sm leading-6 text-muted">{helperText}</p>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="font-body text-xs font-semibold text-coffee">Live status</span>
            <span className="rounded-full bg-white/80 px-2.5 py-1 font-body text-xs font-semibold text-coffee">
              {driverCountText}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
