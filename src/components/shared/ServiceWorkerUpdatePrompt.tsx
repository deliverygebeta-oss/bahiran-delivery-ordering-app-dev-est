import { RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { registerSW } from "virtual:pwa-register";

export function ServiceWorkerUpdatePrompt() {
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const updateServiceWorkerRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    updateServiceWorkerRef.current = registerSW({
      immediate: true,
      onNeedRefresh() {
        setNeedsRefresh(true);
      }
    });
  }, []);

  if (!needsRefresh) {
    return null;
  }

  return (
    <button
      type="button"
      className="fixed inset-x-4 bottom-20 z-[70] mx-auto flex max-w-[448px] items-center justify-center gap-2 rounded-2xl bg-coffee px-4 py-3 font-body text-sm font-bold text-white shadow-soft"
      onClick={() => {
        setNeedsRefresh(false);
        void updateServiceWorkerRef.current?.(true);
      }}
    >
      <RefreshCw className="h-4 w-4" />
      New version available. Tap to refresh.
    </button>
  );
}
