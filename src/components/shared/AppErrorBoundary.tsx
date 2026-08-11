import { Component, type ErrorInfo, type ReactNode } from "react";
import { AppRouteErrorFallback } from "./AppRouteErrorFallback";
import { isConnectionLoadError } from "../../lib/isConnectionLoadError";

type AppErrorBoundaryState = {
  hasError: boolean;
  isConnectionError: boolean;
};

export class AppErrorBoundary extends Component<{ children: ReactNode }, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = {
    hasError: false,
    isConnectionError: false
  };

  static getDerivedStateFromError() {
    return { hasError: true, isConnectionError: false };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    if (import.meta.env.DEV) {
      // console.error("[AppErrorBoundary]", error, errorInfo);
    }

    if (isConnectionLoadError(error)) {
      this.setState({ hasError: true, isConnectionError: true });
    }
  }

  componentDidMount() {
    window.addEventListener("bahiran:connection-load-error", this.handleConnectionError);
  }

  componentWillUnmount() {
    window.removeEventListener("bahiran:connection-load-error", this.handleConnectionError);
  }

  private handleConnectionError = () => {
    this.setState({ hasError: true, isConnectionError: true });
  };

  render() {
    if (this.state.hasError) {
      return <AppRouteErrorFallback />;
    }

    return this.props.children;
  }
}
