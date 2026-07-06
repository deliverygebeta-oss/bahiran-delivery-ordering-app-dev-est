import { RotateCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const REFRESH_DISTANCE = 86;
const MAX_PULL_DISTANCE = 118;

function isInteractiveTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return Boolean(target.closest("input, textarea, select, button, [contenteditable='true']"));
}

export function PullToRefresh() {
  const startYRef = useRef(0);
  const pullingRef = useRef(false);
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    function onTouchStart(event: TouchEvent) {
      if (refreshing || isInteractiveTarget(event.target) || window.scrollY > 0) {
        pullingRef.current = false;
        return;
      }

      startYRef.current = event.touches[0]?.clientY ?? 0;
      pullingRef.current = true;
    }

    function onTouchMove(event: TouchEvent) {
      if (!pullingRef.current || refreshing) {
        return;
      }

      const currentY = event.touches[0]?.clientY ?? 0;
      const dragDistance = currentY - startYRef.current;

      if (dragDistance <= 0 || window.scrollY > 0) {
        setPullDistance(0);
        pullingRef.current = false;
        return;
      }

      const dampedDistance = Math.min(MAX_PULL_DISTANCE, dragDistance * 0.55);
      setPullDistance(dampedDistance);

      if (dampedDistance > 8) {
        event.preventDefault();
      }
    }

    function onTouchEnd() {
      if (!pullingRef.current) {
        return;
      }

      pullingRef.current = false;

      if (pullDistance >= REFRESH_DISTANCE) {
        setRefreshing(true);
        setPullDistance(REFRESH_DISTANCE);
        window.setTimeout(() => window.location.reload(), 160);
        return;
      }

      setPullDistance(0);
    }

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd);
    window.addEventListener("touchcancel", onTouchEnd);

    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [pullDistance, refreshing]);

  const visible = pullDistance > 0 || refreshing;
  const progress = Math.min(1, pullDistance / REFRESH_DISTANCE);

  return (
    <div
      className="pointer-events-none fixed left-0 right-0 top-0 z-[90] flex justify-center transition-opacity duration-150"
      style={{
        opacity: visible ? 1 : 0,
        transform: `translateY(${Math.max(8, pullDistance - 54)}px)`
      }}
      aria-hidden
    >
      <div className="flex h-11 min-w-11 items-center justify-center rounded-full border border-line/70 bg-white px-3 text-coffee shadow-soft">
        <RotateCw
          className={`h-5 w-5 ${refreshing ? "animate-spin" : ""}`}
          style={{ transform: refreshing ? undefined : `rotate(${progress * 220}deg)` }}
        />
        {refreshing ? <span className="ml-2 font-body text-xs font-bold">Refreshing</span> : null}
      </div>
    </div>
  );
}
