import { AlertTriangle, Home, RefreshCw } from "lucide-react";
import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { isRouteErrorResponse, Link, useRouteError } from "react-router-dom";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";

function friendlyErrorMessage(error: unknown) {
  if (isRouteErrorResponse(error)) {
    if (error.status === 404) {
      return "We could not find that page.";
    }
    return error.statusText || "Something went wrong.";
  }

  if (error instanceof Error && import.meta.env.DEV) {
    // console.error("[AppErrorFallback]", error);
  }

  return "Something went wrong while loading this page.";
}

export function AppErrorFallback({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="grid min-h-[60dvh] place-items-center bg-cream px-5 py-8">
      <AnimatedErrorCard>
        <div className="space-y-2">
          <h1 className="font-display text-xl font-extrabold text-coffee-dark">We hit a small problem</h1>
          <p className="font-body text-sm leading-6 text-muted">
            {friendlyErrorMessage(undefined)} Please try again or return home.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Button type="button" variant="secondary" onClick={onRetry ?? (() => window.location.reload())}>
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
          <Button type="button" onClick={() => window.location.assign("/")}>
            <Home className="h-4 w-4" />
            Home
          </Button>
        </div>
      </AnimatedErrorCard>
    </div>
  );
}

export function RouteErrorFallback() {
  const error = useRouteError();

  if (error instanceof Error && import.meta.env.DEV) {
    // console.error("[RouteErrorFallback]", error);
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-cream px-5 py-8">
      <AnimatedErrorCard>
        <div className="space-y-2">
          <h1 className="font-display text-xl font-extrabold text-coffee-dark">We could not load this page</h1>
          <p className="font-body text-sm leading-6 text-muted">
            {friendlyErrorMessage(error)} Please try again or return home.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Button type="button" variant="secondary" onClick={() => window.location.reload()}>
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
          <Link
            to="/"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-coffee px-4 font-body text-sm font-semibold text-white shadow-soft transition active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            <Home className="h-4 w-4" />
            Home
          </Link>
        </div>
      </AnimatedErrorCard>
    </div>
  );
}

function AnimatedErrorCard({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.24, ease: "easeOut" }}
      className="w-full max-w-[420px]"
    >
      <Card className="space-y-5 p-6 text-center">
        <motion.div
          className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-red-50 text-red-700"
          animate={{ rotate: [0, -5, 5, 0], scale: [1, 1.04, 1] }}
          transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 1.8, ease: "easeInOut" }}
        >
          <AlertTriangle className="h-7 w-7" />
        </motion.div>
        {children}
      </Card>
    </motion.div>
  );
}
