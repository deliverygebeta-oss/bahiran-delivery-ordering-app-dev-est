import { Home, RefreshCw, WifiOff } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useRouteError } from "react-router-dom";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { isConnectionLoadError } from "../../lib/isConnectionLoadError";

const RELOAD_COOLDOWN_MS = 8000;

export function AppRouteErrorElement() {
  const error = useRouteError();
  return <AppRouteErrorFallback error={error} />;
}

export function AppRouteErrorFallback({ error }: { error?: unknown }) {
  const [offlineMessage, setOfflineMessage] = useState<string | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);

  const isConnectionError = useMemo(() => isConnectionLoadError(error), [error]);

  useEffect(() => {
    if (import.meta.env.DEV && error instanceof Error) {
      // console.error("[AppRouteErrorFallback]", error);
    }
  }, [error]);

  function handleRetry() {
    setIsRetrying(true);
    setOfflineMessage(null);

    if (typeof navigator !== "undefined" && navigator.onLine) {
      window.location.reload();
      return;
    }

    setOfflineMessage("Still offline. Please check your connection.");
    setTimeout(() => setIsRetrying(false), RELOAD_COOLDOWN_MS);
  }

  function handleGoHome() {
    window.location.assign("/");
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-cream px-5 py-8">
      <Card className="w-full max-w-[420px] space-y-5 p-6 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-amber-100 text-coffee">
          <WifiOff className="h-7 w-7" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-xl font-extrabold text-coffee-dark">Connection problem</h1>
          {isConnectionError ? (
            <>
              <p className="font-body text-sm leading-6 text-muted">
                Bahiran Delivery couldn't load this page. This usually happens when your connection is offline or unstable.
              </p>
              <p className="font-body text-sm leading-6 text-muted">
                Please check your mobile data or Wi-Fi connection, then try again.
              </p>
            </>
          ) : (
            <>
              <p className="font-body text-sm leading-6 text-muted">Something went wrong</p>
              <p className="font-body text-sm leading-6 text-muted">Please refresh the app and try again.</p>
            </>
          )}
        </div>

        {offlineMessage ? <p className="font-body text-sm font-semibold text-coffee">{offlineMessage}</p> : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <Button type="button" variant="secondary" onClick={handleRetry} disabled={isRetrying}>
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
          <Button type="button" onClick={handleGoHome}>
            <Home className="h-4 w-4" />
            Go Home
          </Button>
        </div>
      </Card>
    </div>
  );
}
