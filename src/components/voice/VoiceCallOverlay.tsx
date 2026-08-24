import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Mic, MicOff, Phone, PhoneOff, X } from "lucide-react";
import { Button } from "../ui/Button";
import { useVoiceCallStore } from "../../stores/voiceCallStore";
import {
  acceptVoiceCall,
  hangupVoiceCall,
  rejectVoiceCall,
  setVoiceCallRemoteAudioElement,
  toggleMute
} from "../../services/voiceCallManager";

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${remainder.toString().padStart(2, "0")}`;
}

export function VoiceCallOverlay() {
  const status = useVoiceCallStore((state) => state.status);
  const callId = useVoiceCallStore((state) => state.callId);
  const callerName = useVoiceCallStore((state) => state.callerName);
  const error = useVoiceCallStore((state) => state.error);
  const muted = useVoiceCallStore((state) => state.muted);
  const resetCall = useVoiceCallStore((state) => state.resetCall);
  const setError = useVoiceCallStore((state) => state.setError);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [connectedSeconds, setConnectedSeconds] = useState(0);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    setVoiceCallRemoteAudioElement(audioRef.current);
    return () => setVoiceCallRemoteAudioElement(null);
  }, []);

  useEffect(() => {
    if (status !== "connected") {
      setConnectedSeconds(0);
      return;
    }
    const interval = window.setInterval(() => {
      setConnectedSeconds((seconds) => seconds + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [status]);

  const isVisible = status !== "idle" || Boolean(error);
  const displayName = callerName || "Bahiran support";

  async function handleAccept() {
    if (!callId) {
      return;
    }
    setAccepting(true);
    try {
      await acceptVoiceCall(callId);
    } finally {
      setAccepting(false);
    }
  }

  function handleDecline() {
    if (callId) {
      rejectVoiceCall(callId);
    } else {
      resetCall();
    }
  }

  function handleHangup() {
    if (callId) {
      hangupVoiceCall(callId);
    } else {
      resetCall();
    }
  }

  function dismissError() {
    setError("");
    resetCall();
  }

  return (
    <>
      <audio ref={audioRef} autoPlay playsInline />
      <AnimatePresence>
        {isVisible ? (
          <motion.div
            className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/35 px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-[calc(env(safe-area-inset-top)+1rem)] backdrop-blur-sm sm:items-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            aria-live="polite"
          >
            <motion.section
              className="w-full max-w-[430px] rounded-[24px] border border-line/70 bg-white p-5 text-ink shadow-ambient"
              initial={{ opacity: 0, y: 28, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.98 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              role="dialog"
              aria-modal="true"
              aria-label={error ? "Voice call message" : "Voice call"}
            >
              {error ? (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-display text-lg font-bold text-coffee-dark">Voice call unavailable</p>
                      <p className="mt-2 font-body text-sm leading-6 text-muted">{error}</p>
                    </div>
                    <button
                      type="button"
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-coffee hover:bg-cream-2"
                      onClick={dismissError}
                      aria-label="Dismiss voice call message"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                  <Button type="button" fullWidth onClick={dismissError}>
                    Dismiss
                  </Button>
                </div>
              ) : null}

              {!error && status === "ringing" ? (
                <div className="space-y-5 text-center">
                  <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-cream">
                    <span className="relative grid h-14 w-14 place-items-center rounded-full bg-coffee text-white">
                      <span className="absolute inset-0 animate-ping rounded-full bg-coffee/30" />
                      <Phone className="relative h-7 w-7" />
                    </span>
                  </div>
                  <div>
                    <p className="font-display text-2xl font-bold text-coffee-dark">Incoming voice call</p>
                    <p className="mt-1 font-body text-sm text-muted">{displayName} is calling</p>
                    <p className="mt-1 font-body text-xs font-semibold uppercase tracking-[0.14em] text-coffee-soft">
                      Bahiran support is calling
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Button type="button" variant="destructive" onClick={handleDecline}>
                      <PhoneOff className="h-4 w-4" />
                      Decline
                    </Button>
                    <Button type="button" onClick={handleAccept} loading={accepting}>
                      <Phone className="h-4 w-4" />
                      Accept
                    </Button>
                  </div>
                </div>
              ) : null}

              {!error && status === "connecting" ? (
                <div className="space-y-5 text-center">
                  <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-cream text-coffee">
                    <Phone className="h-7 w-7 animate-pulse" />
                  </div>
                  <div>
                    <p className="font-display text-xl font-bold text-coffee-dark">Connecting...</p>
                    <p className="mt-1 font-body text-sm text-muted">Setting up a secure voice call with Bahiran support.</p>
                  </div>
                  <Button type="button" variant="destructive" fullWidth onClick={handleHangup}>
                    <PhoneOff className="h-4 w-4" />
                    Hang up
                  </Button>
                </div>
              ) : null}

              {!error && status === "connected" ? (
                <div className="space-y-5 text-center">
                  <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-coffee text-white">
                    <Phone className="h-7 w-7" />
                  </div>
                  <div>
                    <p className="font-display text-xl font-bold text-coffee-dark">Voice call connected</p>
                    <p className="mt-1 font-body text-sm text-muted">{formatDuration(connectedSeconds)}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Button type="button" variant="secondary" onClick={toggleMute}>
                      {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                      {muted ? "Unmute" : "Mute"}
                    </Button>
                    <Button type="button" variant="destructive" onClick={handleHangup}>
                      <PhoneOff className="h-4 w-4" />
                      End
                    </Button>
                  </div>
                </div>
              ) : null}
            </motion.section>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
