import axios from "axios";
import { Capacitor } from "@capacitor/core";
import { io, type Socket } from "socket.io-client";
import { toast } from "sonner";
import { refreshToken as refreshTokenRequest } from "../api/auth";
import { useAuthStore } from "../stores/authStore";
import { useVoiceCallStore, type VoiceCallParticipant } from "../stores/voiceCallStore";
import { queueOrAddRemoteIceCandidate, teardownVoiceCall } from "./voiceCallManager";

type InviteEvent = {
  callId?: string;
  from?: VoiceCallParticipant | null;
  callerName?: string | null;
  caller?: { name?: string | null } | null;
};

type OfferEvent = {
  callId?: string;
  offer?: RTCSessionDescriptionInit;
  sdp?: RTCSessionDescriptionInit | string;
  type?: RTCSdpType;
};

type IceCandidateEvent = {
  callId?: string;
  candidate?: RTCIceCandidateInit | string | null;
};

type HangupEvent = {
  callId?: string;
};

type SocketError = Error & {
  code?: string;
  data?: {
    code?: string;
    message?: string;
  };
};

const AUTH_ERROR_CODES = new Set(["AUTH_REQUIRED", "AUTH_INVALID", "TOKEN_EXPIRED", "PHONE_NOT_VERIFIED", "SESSION_EXPIRED"]);
const socketDebug = import.meta.env.DEV || import.meta.env.VITE_SOCKET_DEBUG === "true";

let voiceSocket: Socket | null = null;
let refreshingToken: Promise<string | null> | null = null;

function deriveSocketOrigin() {
  const configuredBase =
    Capacitor.isNativePlatform() ? import.meta.env.VITE_API_BASE_URL : import.meta.env.VITE_API_BASE_URL || window.location.origin;
  const base = (configuredBase || window.location.origin).replace(/\/$/, "");
  return base.replace(/\/api(?:\/.*)?$/, "");
}

function authToken() {
  return useAuthStore.getState().accessToken;
}

function updateVoiceSocketAuth(token: string | null) {
  if (!voiceSocket) {
    return;
  }
  voiceSocket.auth = { token };
}

function logVoiceSocket(_label: string, ..._args: unknown[]) {
  if (socketDebug) {
    // console.log(`[voice-socket] ${label}`, ...args);
  }
}

async function refreshAccessToken() {
  const refreshToken = useAuthStore.getState().refreshToken;
  if (!refreshToken) {
    return null;
  }

  refreshingToken ??= refreshTokenRequest(refreshToken)
    .then((auth) => {
      const access = auth.accessToken || auth.token;
      const nextRefresh = auth.refreshToken || refreshToken;
      if (!access || !nextRefresh) {
        return null;
      }
      useAuthStore.getState().setTokens(access, nextRefresh);
      if (auth.user) {
        useAuthStore.getState().setUser(auth.user);
      }
      return access;
    })
    .finally(() => {
      refreshingToken = null;
    });

  return refreshingToken;
}

function forceLogout(message = "Your session expired. Please sign in again.") {
  toast.error(message);
  teardownVoiceCall({ emitHangup: false });
  disconnectVoiceCallSocket();
  useAuthStore.getState().logout({ preservePendingPayment: true });
  window.location.assign("/login");
}

function normalizeOffer(payload: OfferEvent) {
  if (!payload.callId) {
    return null;
  }
  if (payload.offer) {
    return { callId: payload.callId, offer: payload.offer };
  }
  if (payload.sdp && typeof payload.sdp === "object") {
    return { callId: payload.callId, offer: payload.sdp };
  }
  if (payload.sdp && typeof payload.sdp === "string" && payload.type) {
    return {
      callId: payload.callId,
      offer: {
        type: payload.type,
        sdp: payload.sdp
      } satisfies RTCSessionDescriptionInit
    };
  }
  return null;
}

function normalizeCandidate(payload: IceCandidateEvent) {
  if (!payload.callId || !payload.candidate) {
    return null;
  }
  if (typeof payload.candidate === "string") {
    return {
      callId: payload.callId,
      candidate: {
        candidate: payload.candidate
      } satisfies RTCIceCandidateInit
    };
  }
  return { callId: payload.callId, candidate: payload.candidate };
}

function registerVoiceSocketEvents(instance: Socket) {
  instance.on("connect", () => {
    logVoiceSocket("connected", { id: instance.id });
    window.dispatchEvent(new CustomEvent("bahiran:voice-socket-connected"));
  });

  instance.on("disconnect", (reason) => {
    logVoiceSocket("disconnected", { reason });
  });

  instance.on("connect_error", async (error: SocketError) => {
    const code = error.data?.code || error.code;
    const message = error.data?.message || error.message || "Voice call connection failed";
    logVoiceSocket("connect_error", { code, message, data: error.data });

    if (!code || !AUTH_ERROR_CODES.has(code)) {
      useVoiceCallStore.getState().setError(message);
      return;
    }

    if (code === "TOKEN_EXPIRED") {
      let nextToken: string | null;
      try { nextToken = await refreshAccessToken(); }
      catch (refreshError) {
        const status = axios.isAxiosError(refreshError) ? refreshError.response?.status : undefined;
        if (status === 401 || status === 403) forceLogout();
        return; // Offline, rate limited, malformed response or server failure: retain session.
      }
      if (nextToken) {
        updateVoiceSocketAuth(nextToken);
        instance.connect();
        return;
      }
    }

    if (code === "PHONE_NOT_VERIFIED") {
      useVoiceCallStore.getState().setError("Phone verification is required before voice calls can connect.");
      instance.disconnect();
      return;
    }

    if (code === "AUTH_REQUIRED") {
      instance.disconnect();
      return;
    }

    forceLogout(code === "SESSION_EXPIRED" ? "Your session expired. Please sign in again." : "Please sign in again to receive voice calls.");
  });

  instance.on("call:invite", (payload: InviteEvent) => {
    if (!payload.callId) {
      return;
    }

    const state = useVoiceCallStore.getState();
    if (state.status !== "idle" && state.callId !== payload.callId) {
      emitVoiceCallEvent("call:busy", {
        callId: payload.callId,
        to: payload.from ?? { role: "admin", id: "admin" }
      });
      return;
    }

    useVoiceCallStore.getState().receiveInvite({
      callId: payload.callId,
      from: payload.from ?? null,
      callerName: payload.callerName ?? payload.caller?.name ?? null
    });
  });

  instance.on("call:offer", (payload: OfferEvent) => {
    const offer = normalizeOffer(payload);
    if (offer) {
      useVoiceCallStore.getState().receiveOffer(offer);
    }
  });

  instance.on("call:ice-candidate", (payload: IceCandidateEvent) => {
    const normalized = normalizeCandidate(payload);
    if (normalized) {
      void queueOrAddRemoteIceCandidate(normalized.callId, normalized.candidate);
    }
  });

  instance.on("call:hangup", (payload: HangupEvent) => {
    const activeCallId = useVoiceCallStore.getState().callId;
    if (payload.callId && activeCallId === payload.callId) {
      teardownVoiceCall({ emitHangup: false });
    }
  });

  instance.onAny((event, ...args) => {
    logVoiceSocket("recv", event, ...args);
  });

  instance.onAnyOutgoing((event, ...args) => {
    logVoiceSocket("emit", event, ...args);
  });
}

export function getVoiceCallSocket() {
  if (voiceSocket) {
    return voiceSocket;
  }

  const token = authToken();
  voiceSocket = io(`${deriveSocketOrigin()}/calls`, {
    autoConnect: false,
    auth: { token },
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionDelay: 2000,
    timeout: 10000
  });
  registerVoiceSocketEvents(voiceSocket);
  return voiceSocket;
}

export function connectVoiceCallSocket() {
  const token = authToken();
  if (!token) {
    return;
  }
  const instance = getVoiceCallSocket();
  updateVoiceSocketAuth(token);
  if (!instance.connected && !instance.active) {
    instance.connect();
  }
}

export function disconnectVoiceCallSocket() {
  if (!voiceSocket) {
    return;
  }
  voiceSocket.removeAllListeners();
  voiceSocket.disconnect();
  voiceSocket = null;
}

export function emitVoiceCallEvent<TPayload = unknown>(event: string, payload?: TPayload) {
  const instance = getVoiceCallSocket();
  if (typeof payload === "undefined") {
    instance.emit(event);
    return;
  }
  instance.emit(event, payload);
}
