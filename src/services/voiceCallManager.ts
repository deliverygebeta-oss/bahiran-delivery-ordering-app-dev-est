import { Capacitor } from "@capacitor/core";
import { toast } from "sonner";
import { getIceServers } from "../api/webrtc";
import { useVoiceCallStore } from "../stores/voiceCallStore";
import { emitVoiceCallEvent } from "./voiceCallSocket";

const OFFER_WAIT_TIMEOUT_MS = 5000;
const OFFER_WAIT_INTERVAL_MS = 100;

let peerConnection: RTCPeerConnection | null = null;
let localStream: MediaStream | null = null;
let remoteStream: MediaStream | null = null;
let remoteAudioElement: HTMLAudioElement | null = null;
let activeCallId: string | null = null;
let micPreflightSucceeded = false;

function currentRecipient() {
  return useVoiceCallStore.getState().from ?? { role: "admin", id: "admin" };
}

function friendlyError(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "Voice call could not start. Please try again.";
}

function canRequestMicrophone() {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    return false;
  }
  if (Capacitor.isNativePlatform()) {
    return true;
  }
  return window.isSecureContext || window.location.protocol === "https:" || window.location.hostname === "localhost";
}

async function requestMicrophone() {
  if (!canRequestMicrophone()) {
    throw new Error("Microphone access is not available in this app session.");
  }
  return navigator.mediaDevices.getUserMedia({ audio: true });
}

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function waitForOffer(callId: string) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < OFFER_WAIT_TIMEOUT_MS) {
    const offer = useVoiceCallStore.getState().consumePendingOffer(callId);
    if (offer) {
      return offer;
    }
    await wait(OFFER_WAIT_INTERVAL_MS);
  }
  return null;
}

async function flushQueuedCandidates(callId: string) {
  if (!peerConnection) {
    return;
  }
  const candidates = useVoiceCallStore.getState().consumePendingCandidates(callId);
  for (const candidate of candidates) {
    await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
  }
}

function attachRemoteStream() {
  if (!remoteAudioElement || !remoteStream) {
    return;
  }
  remoteAudioElement.srcObject = remoteStream;
  const playPromise = remoteAudioElement.play();
  if (playPromise) {
    playPromise.catch(() => {
      useVoiceCallStore.getState().setError("Tap the call controls if audio does not start automatically.");
    });
  }
}

function stopLocalStream() {
  localStream?.getTracks().forEach((track) => track.stop());
  localStream = null;
}

export function setVoiceCallRemoteAudioElement(element: HTMLAudioElement | null) {
  remoteAudioElement = element;
  attachRemoteStream();
}

export async function preflightMicrophonePermission(): Promise<void> {
  if (!canRequestMicrophone()) {
    return;
  }
  if (micPreflightSucceeded) {
    return;
  }

  try {
    const stream = await requestMicrophone();
    stream.getTracks().forEach((track) => track.stop());
    micPreflightSucceeded = true;
  } catch {
    useVoiceCallStore.getState().setError("Microphone permission is needed before you can answer voice calls.");
  }
}

export async function queueOrAddRemoteIceCandidate(callId: string, candidate: RTCIceCandidateInit) {
  if (peerConnection && activeCallId === callId && peerConnection.remoteDescription) {
    await peerConnection.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {
      useVoiceCallStore.getState().queueCandidate({ callId, candidate });
    });
    return;
  }
  useVoiceCallStore.getState().queueCandidate({ callId, candidate });
}

export async function acceptVoiceCall(callId: string): Promise<void> {
  const recipient = useVoiceCallStore.getState().from ?? { role: "admin", id: "admin" };
  try {
    const state = useVoiceCallStore.getState();
    if (state.callId !== callId || state.status !== "ringing") {
      return;
    }

    useVoiceCallStore.getState().setConnecting();
    activeCallId = callId;
    localStream = await requestMicrophone();
    const iceServers = await getIceServers();
    peerConnection = new RTCPeerConnection({ iceServers });
    remoteStream = new MediaStream();

    for (const track of localStream.getAudioTracks()) {
      peerConnection.addTrack(track, localStream);
    }

    peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        emitVoiceCallEvent("call:ice-candidate", {
          callId,
          to: recipient,
          candidate: event.candidate.toJSON()
        });
      }
    };

    peerConnection.ontrack = (event) => {
      const [stream] = event.streams;
      if (stream) {
        remoteStream = stream;
      } else {
        remoteStream ??= new MediaStream();
        remoteStream.addTrack(event.track);
      }
      attachRemoteStream();
    };

    peerConnection.onconnectionstatechange = () => {
      if (!peerConnection) {
        return;
      }
      if (peerConnection.connectionState === "connected") {
        useVoiceCallStore.getState().setConnected();
      }
      if (["failed", "closed", "disconnected"].includes(peerConnection.connectionState)) {
        teardownVoiceCall({ emitHangup: false });
        useVoiceCallStore.getState().setError("Voice call disconnected.");
      }
    };

    const offer = useVoiceCallStore.getState().consumePendingOffer(callId) ?? (await waitForOffer(callId));
    if (!offer) {
      throw new Error("Voice call timed out while connecting. Please try again.");
    }

    await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
    await flushQueuedCandidates(callId);
    const answer = await peerConnection.createAnswer();
    await peerConnection.setLocalDescription(answer);
    emitVoiceCallEvent("call:answer", {
      callId,
      to: recipient,
      sdp: peerConnection.localDescription?.toJSON() ?? answer
    });
  } catch (error) {
    const message = friendlyError(error);
    emitVoiceCallEvent("call:reject", { callId, to: recipient, reason: "accept_failed" });
    teardownVoiceCall({ emitHangup: false });
    useVoiceCallStore.getState().setError(message);
    toast.error(message);
  }
}

export function rejectVoiceCall(callId: string): void {
  const recipient = currentRecipient();
  emitVoiceCallEvent("call:reject", { callId, to: recipient });
  teardownVoiceCall({ emitHangup: false });
}

export function hangupVoiceCall(callId: string): void {
  const recipient = currentRecipient();
  emitVoiceCallEvent("call:hangup", { callId, to: recipient });
  teardownVoiceCall({ emitHangup: false });
}

export function toggleMute(): void {
  const nextMuted = !useVoiceCallStore.getState().muted;
  localStream?.getAudioTracks().forEach((track) => {
    track.enabled = !nextMuted;
  });
  useVoiceCallStore.getState().setMuted(nextMuted);
}

export function teardownVoiceCall(options: { emitHangup?: boolean } = {}) {
  const recipient = currentRecipient();
  const callId = activeCallId ?? useVoiceCallStore.getState().callId;
  if (options.emitHangup && callId) {
    emitVoiceCallEvent("call:hangup", { callId, to: recipient });
  }
  stopLocalStream();
  peerConnection?.close();
  peerConnection = null;
  remoteStream = null;
  activeCallId = null;
  if (remoteAudioElement) {
    remoteAudioElement.pause();
    remoteAudioElement.srcObject = null;
  }
  useVoiceCallStore.getState().resetCall();
}
