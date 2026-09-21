import { useAuthStore } from "../stores/authStore";
import { useVoiceCallStore } from "../stores/voiceCallStore";
import { connectVoiceCallSocket, getVoiceCallSocket } from "./voiceCallSocket";

/** A push wakes the UI; the authenticated signaling server must confirm the live call. */
export function openIncomingCallPush(data: Record<string, unknown> | undefined) {
  const callId = data?.callId;
  if (typeof callId !== "string" || !callId || !useAuthStore.getState().accessToken) return;
  if (data?.expiresAt !== undefined) {
    const expiresAt = Number(data.expiresAt);
    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return;
  }
  const state = useVoiceCallStore.getState();
  if (state.status !== "idle" && state.callId !== callId) return;

  connectVoiceCallSocket();
  // Backend contract documented in docs/android-background-calls.md. The server
  // replays invite/offer/ICE only if this user is the recipient and the call is live.
  getVoiceCallSocket().emit("call:resume", { callId });
}
