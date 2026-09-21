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

// Round action buttons that reuse the existing Button variants (so the
// destructive / primary colors stay exactly as they are elsewhere in the app).
const roundButton = "!h-11 !w-11 !min-w-0 !rounded-full !p-0 shrink-0";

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
          // The wrapper ignores pointer events so the app underneath stays usable;
          // only the banner itself is interactive.
          <div className="pointer-events-none fixed inset-x-0 top-0 z-[80] px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
            <motion.section
              key="voice-call-banner"
              className="pointer-events-auto mx-auto w-full max-w-[430px] rounded-[28px] bg-coffee-dark px-4 py-3 text-white shadow-ambient"
              initial={{ opacity: 0, y: -96 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -96 }}
              transition={{ type: "spring", stiffness: 380, damping: 32 }}
              role="alertdialog"
              aria-live="assertive"
              aria-label={error ? "Voice call message" : "Voice call"}
            >
              {error ? (
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-base font-bold">Voice call unavailable</p>
                    <p className="mt-0.5 font-body text-sm leading-5 text-white/70">{error}</p>
                  </div>
                  <button
                    type="button"
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"
                    onClick={dismissError}
                    aria-label="Dismiss voice call message"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              ) : null}

              {!error && status === "ringing" ? (
                <div className="flex items-center gap-3">
                  <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-coffee text-white">
                    <span className="absolute inset-0 animate-ping rounded-full bg-coffee/40" />
                    <Phone className="relative h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-lg font-bold leading-tight">{displayName}</p>
                    <p className="truncate font-body text-xs text-white/70">Incoming voice call</p>
                  </div>
                  <Button
                    type="button"
                    variant="destructive"
                    className={roundButton}
                    onClick={handleDecline}
                    aria-label="Decline call"
                  >
                    <PhoneOff className="h-5 w-5" />
                  </Button>
                  <Button
                    type="button"
                    className={roundButton}
                    onClick={handleAccept}
                    loading={accepting}
                    aria-label="Accept call"
                  >
                    <Phone className="h-5 w-5" />
                  </Button>
                </div>
              ) : null}

              {!error && status === "connecting" ? (
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-coffee text-white">
                    <Phone className="h-5 w-5 animate-pulse" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-lg font-bold leading-tight">Connecting...</p>
                    <p className="truncate font-body text-xs text-white/70">Secure call with {displayName}</p>
                  </div>
                  <Button
                    type="button"
                    variant="destructive"
                    className={roundButton}
                    onClick={handleHangup}
                    aria-label="Hang up"
                  >
                    <PhoneOff className="h-5 w-5" />
                  </Button>
                </div>
              ) : null}

              {!error && status === "connected" ? (
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-coffee text-white">
                    <Phone className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-lg font-bold leading-tight">{displayName}</p>
                    <p className="font-body text-xs tabular-nums text-white/70">{formatDuration(connectedSeconds)}</p>
                  </div>
                  <button
                    type="button"
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"
                    onClick={toggleMute}
                    aria-label={muted ? "Unmute" : "Mute"}
                    aria-pressed={muted}
                  >
                    {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                  </button>
                  <Button
                    type="button"
                    variant="destructive"
                    className={roundButton}
                    onClick={handleHangup}
                    aria-label="End call"
                  >
                    <PhoneOff className="h-5 w-5" />
                  </Button>
                </div>
              ) : null}
            </motion.section>
          </div>
        ) : null}
      </AnimatePresence>
    </>
  );
}