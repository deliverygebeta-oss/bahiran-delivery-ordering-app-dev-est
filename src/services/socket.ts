import axios from "axios";
import { io, type Socket } from "socket.io-client";
import { refreshToken as refreshTokenRequest } from "../api/auth";
import { useAuthStore } from "../stores/authStore";
import { useOrderStore } from "../stores/orderStore";
import { useSocketStore } from "../stores/socketStore";
import { Capacitor } from "@capacitor/core";

type EventHandler<T = unknown> = (payload: T) => void | Promise<void>;
type AckCallback<T = unknown> = (response: T) => void;

type ReliablePayload = {
  nqId?: string;
  notificationQueueId?: string;
  notificationId?: string;
};

const socketBaseUrl = (
  Capacitor.isNativePlatform()
    ? import.meta.env.VITE_API_BASE_URL
    : (import.meta.env.VITE_API_BASE_URL || window.location.origin)
).replace(/\/$/, "");
const authErrorCodes = new Set(["AUTH_REQUIRED", "TOKEN_EXPIRED", "AUTH_INVALID", "SESSION_EXPIRED"]);
const socketDebug = import.meta.env.DEV || import.meta.env.VITE_SOCKET_DEBUG === "true";

let socket: Socket | null = null;
let refreshingToken: Promise<string | null> | null = null;

function authToken() {
  return useAuthStore.getState().accessToken;
}

function queueId(payload: unknown) {
  if (!payload || typeof payload !== "object") {
    return null;
  }
  const reliablePayload = payload as ReliablePayload;
  return reliablePayload.nqId || reliablePayload.notificationQueueId || reliablePayload.notificationId || null;
}

function forceLogout() {
  useAuthStore.getState().logout({ preservePendingPayment: true });
  disconnectSocket();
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

function rejoinOrders() {
  const orderIds = useOrderStore.getState().getInFlightOrderIds();
  if (!orderIds.length) {
    return;
  }

  if (orderIds.length === 1) {
    emitSocket("order:rejoin", orderIds[0]);
  } else {
    emitSocket("order:rejoinMultiple", orderIds);
  }
}

function updateSocketAuth(token: string | null) {
  if (!socket) {
    return;
  }
  const opts = socket.io.opts as typeof socket.io.opts & {
    extraHeaders?: Record<string, string>;
    query?: Record<string, string>;
  };
  socket.auth = { token };
  opts.query = token ? { token } : {};
  if (token) {
    opts.extraHeaders = {
      ...(opts.extraHeaders ?? {}),
      Authorization: `Bearer ${token}`
    };
    return;
  }
  if (opts.extraHeaders) {
    const { Authorization: _authorization, ...nextHeaders } = opts.extraHeaders;
    opts.extraHeaders = nextHeaders;
  }
}

function logSocket(_label: string, ..._args: unknown[]) {
  if (socketDebug) {
    // console.log(`[socket] ${label}`, ...args);
  }
}

export function getSocket() {
  if (socket) {
    return socket;
  }

  const token = authToken();
  socket = io(socketBaseUrl, {
    autoConnect: false,
    auth: { token },
    query: token ? { token } : undefined,
    transports: ["websocket", "polling"],
    timeout: 20000,
    ...(token
      ? {
        extraHeaders: {
          Authorization: `Bearer ${token}`
        }
      }
      : {})
  });

  socket.on("connect", () => {
    logSocket("connected", { id: socket?.id });
    useSocketStore.getState().setConnected(true);
    rejoinOrders();
  });

  socket.on("disconnect", (reason) => {
    logSocket("disconnected", { reason });
    useSocketStore.getState().setConnected(false);
    useSocketStore.getState().setLastError(reason);
  });

  socket.on("session:expired", forceLogout);
  socket.on("session:reauthRequired", async () => {
    try {
      const token = await refreshAccessToken();
      if (!token) return;
      updateSocketAuth(token);
      // Reconnect through the established authentication handshake and rejoin order rooms.
      socket?.disconnect().connect();
    } catch (error) {
      if (axios.isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0)) forceLogout();
    }
  });

  socket.on("connect_error", async (error: Error & { code?: string; data?: { code?: string; message?: string } }) => {
    const code = error.data?.code || error.code;
    logSocket("connect_error", { code, message: error.message, data: error.data });
    useSocketStore.getState().setLastError(error.data?.message || error.message || "Socket connection failed");

    if (!code || !authErrorCodes.has(code)) {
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
        updateSocketAuth(nextToken);
        socket?.connect();
        return;
      }
    }

    forceLogout();
  });

  socket.onAny((event, ...args) => {
    logSocket("recv", event, ...args);
  });

  socket.onAnyOutgoing((event, ...args) => {
    logSocket("emit", event, ...args);
  });

  return socket;
}

export function connectSocket() {
  const token = authToken();
  if (!token) {
    return;
  }
  const instance = getSocket();
  updateSocketAuth(token);
  if (!instance.connected && !instance.active) {
    useSocketStore.getState().setConnecting(true);
    instance.connect();
  }
}

export function disconnectSocket() {
  if (!socket) {
    return;
  }
  socket.removeAllListeners();
  socket.disconnect();
  socket = null;
  useSocketStore.getState().setConnected(false);
}

export function emitSocket<T = unknown>(event: string, payload?: T, ack?: AckCallback) {
  const instance = getSocket();
  if (ack) {
    instance.emit(event, payload, (response: unknown) => {
      logSocket("ack", event, response);
      ack(response);
    });
    return;
  }
  if (typeof payload === "undefined") {
    instance.emit(event);
    return;
  }
  instance.emit(event, payload);
}

export function emitSocketWithAck<TResponse = unknown, TPayload = unknown>(event: string, payload: TPayload, timeoutMs = 15000) {
  return new Promise<TResponse>((resolve, reject) => {
    getSocket()
      .timeout(timeoutMs)
      .emit(event, payload, (error: Error | null, response: TResponse) => {
        logSocket("ack", event, { error, response });
        if (error) {
          reject(error);
          return;
        }
        resolve(response);
      });
  });
}

export function onSocket<T = unknown>(event: string, handler: EventHandler<T>) {
  getSocket().on(event, handler as (...args: unknown[]) => void);
  return () => offSocket(event, handler);
}

export function offSocket<T = unknown>(event: string, handler: EventHandler<T>) {
  socket?.off(event, handler as (...args: unknown[]) => void);
}

export function onReliableSocket<T = unknown>(event: string, handler: EventHandler<T>) {
  const wrapped = async (payload: T) => {
    await handler(payload);
    const id = queueId(payload);
    if (id) {
      emitSocket("nq:ack", { nqId: id });
    }
  };

  const instance = getSocket();
  instance.on(event, wrapped as (...args: unknown[]) => void);
  return () => instance.off(event, wrapped as (...args: unknown[]) => void);
}
