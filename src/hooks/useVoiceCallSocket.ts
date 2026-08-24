import { useEffect, useRef } from "react";
import { disconnectVoiceCallSocket, connectVoiceCallSocket } from "../services/voiceCallSocket";
import { preflightMicrophonePermission, teardownVoiceCall } from "../services/voiceCallManager";
import { useAuthStore } from "../stores/authStore";
import { useVoiceCallStore } from "../stores/voiceCallStore";

export function useVoiceCallSocket() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const accessToken = useAuthStore((state) => state.accessToken);
  const preflightTokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      teardownVoiceCall({ emitHangup: true });
      disconnectVoiceCallSocket();
      useVoiceCallStore.getState().resetCall();
      preflightTokenRef.current = null;
      return;
    }

    const handleConnected = () => {
      if (preflightTokenRef.current === accessToken) {
        return;
      }
      preflightTokenRef.current = accessToken;
      void preflightMicrophonePermission();
    };

    window.addEventListener("bahiran:voice-socket-connected", handleConnected);
    connectVoiceCallSocket();

    return () => {
      window.removeEventListener("bahiran:voice-socket-connected", handleConnected);
    };
  }, [accessToken, isAuthenticated]);
}
