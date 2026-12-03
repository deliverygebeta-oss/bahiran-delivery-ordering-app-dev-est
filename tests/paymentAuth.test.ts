import { beforeEach, expect, mock, test } from "bun:test";
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from "axios";

const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => memory.set(key, value),
  removeItem: (key: string) => memory.delete(key)
} });
Object.defineProperty(globalThis, "window", { configurable: true, value: { location: { hostname: "localhost", assign: mock(() => {}) } } });
mock.module("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => false } }));
mock.module("sonner", () => ({ toast: { error: mock(() => {}) } }));
const { api, refreshSession } = await import("../src/lib/axios");
const { useAuthStore } = await import("../src/stores/authStore");
const { savePendingPayment, readPendingPayment } = await import("../src/stores/paymentStore");
const { refreshToken } = await import("../src/api/auth");

function reject(config: InternalAxiosRequestConfig, status?: number): never {
  throw new AxiosError("Request failed", status ? "ERR_BAD_RESPONSE" : "ERR_NETWORK", config, undefined,
    status ? { status, statusText: "error", config, headers: new AxiosHeaders(), data: {} } : undefined);
}
beforeEach(() => {
  memory.clear();
  useAuthStore.setState({ accessToken: "old-access", refreshToken: "old-refresh", isAuthenticated: true });
});

test("HTTP 401 retries once and concurrent session/socket refresh callers share rotation", async () => {
  let refreshes = 0;
  let release!: () => void;
  const barrier = new Promise<void>((resolve) => { release = resolve; });
  api.defaults.adapter = async (config) => {
    if (config.url === "/api/auth/refresh") {
      refreshes++; await barrier;
      return { config, status: 200, statusText: "OK", headers: new AxiosHeaders(), data: { accessToken: "new-access", refreshToken: "new-refresh" } };
    }
    if (config.headers.Authorization === "Bearer old-access") reject(config, 401);
    return { config, status: 200, statusText: "OK", headers: new AxiosHeaders(), data: {} };
  };
  const first = refreshSession();
  const second = refreshToken("old-refresh");
  const request = api.get("/api/orders/example");
  await new Promise((resolve) => setTimeout(resolve, 10)); release();
  await Promise.all([first, second, request]);
  expect(refreshes).toBe(1); expect(useAuthStore.getState().refreshToken).toBe("new-refresh");
});

test("network, rate limit and server failures do not expire authentication", async () => {
  for (const status of [undefined, 429, 500, 503]) {
    api.defaults.adapter = async (config) => reject(config, config.url === "/api/auth/refresh" ? status : 401);
    await expect(api.get("/api/orders/example")).rejects.toThrow();
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().refreshToken).toBe("old-refresh");
  }
});

test("definitive refresh rejection expires session while preserving pending payment", async () => {
  savePendingPayment({ orderId: "6ae9e491bde4a0026dc25eb0", txRef: "TB123", method: "telebirr", at: Date.now() });
  api.defaults.adapter = async (config) => reject(config, 401);
  await expect(api.get("/api/orders/example")).rejects.toThrow();
  expect(useAuthStore.getState().isAuthenticated).toBe(false);
  expect(readPendingPayment()?.txRef).toBe("TB123");
});
