import { beforeEach, expect, mock, test } from "bun:test";

const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => memory.set(key, value),
  removeItem: (key: string) => memory.delete(key)
} });
const navigate = mock(() => {});
const popup = { closed: false, close: mock(() => {}), opener: null, location: { href: "" } };
const open = mock(() => popup as typeof popup | null);
Object.defineProperty(globalThis, "window", { configurable: true, value: { open, location: { hostname: "localhost", pathname: "/", assign: navigate } } });
const post = mock(async () => ({ data: "https://checkout.example/pay?sign=a%2Bb&x=1", headers: { "x-payment-tx-ref": "TB123" } }));
mock.module("../src/lib/axios", () => ({ api: { post } }));
const ack = mock(async () => ({ success: false, status: "pending" }));
const emit = mock(() => {});
const handlers = new Map<string, (payload: Record<string, unknown>) => void>();
mock.module("../src/services/socket", () => ({ emitSocketWithAck: ack, emitSocket: emit, getSocket: () => ({ connected: true }), connectSocket: () => {},
  onReliableSocket: (event: string, handler: (payload: Record<string, unknown>) => void) => { handlers.set(event, handler); return () => handlers.delete(event); } }));
mock.module("../src/native/nativeNotifications", () => ({ showNativeOrderNotification: async () => {} }));
mock.module("../src/api/wallet", () => ({ getWalletSummary: async () => ({ currentBalance: 200 }) }));
mock.module("../src/services/trackingSocket", () => ({ joinTracking: () => {} }));
mock.module("../src/api/orders", () => ({ getOrderById: async () => ({ _id: id, status: "cooking", orderType: "delivery" }) }));
const info = mock(() => {});
const success = mock(() => {});
const notice = Object.assign(mock(() => {}), { info, success, error: info });
mock.module("sonner", () => ({ toast: notice }));
let native = false;
let plugin = false;
const pay = mock(async () => ({ code: 0 }));
mock.module("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => native, isPluginAvailable: () => plugin }, registerPlugin: () => ({ pay }) }));

const { createTelebirrCheckout, createTelebirrInApp, validateCheckoutUrl } = await import("../src/api/telebirr");
const { readPendingPayment, savePendingPayment, clearPendingPayment, PENDING_PAYMENT_KEY, PENDING_PAYMENT_TTL, usePaymentStore } = await import("../src/stores/paymentStore");
const { useAuthStore } = await import("../src/stores/authStore");
const { useOrderStore } = await import("../src/stores/orderStore");
const { isOrderPayable } = await import("../src/lib/paymentEligibility");
const { startTelebirrPayment, resumePendingPayment } = await import("../src/services/telebirrPayment");
const { verifyPayment, initiatePayment, payWithWallet } = await import("../src/services/paymentSocket");
const { registerOrderSocketEvents } = await import("../src/services/orderSocketEvents");
const id = "6ae9e491bde4a0026dc25eb0";
const other = "6ae9e491bde4a0026dc25eb1";
const url = "https://checkout.example/pay?sign=a%2Bb&x=1";
const order = { orderId: id, status: "driver_found" as const, orderType: "delivery" as const, updatedAt: Date.now() };
const pending = () => ({ orderId: id, txRef: "TB123", method: "telebirr" as const, at: Date.now() });

beforeEach(() => {
  memory.clear(); native = false; plugin = false;
  usePaymentStore.setState({ pendingPayment: null, checkoutUrl: null, checkoutOrderId: null });
  useAuthStore.setState({ isAuthenticated: true, accessToken: "access", refreshToken: "refresh" });
  useOrderStore.setState({ ordersById: { [id]: order } });
  post.mockReset(); post.mockImplementation(async () => ({ data: url, headers: { "x-payment-tx-ref": "TB123" } }));
  ack.mockReset(); ack.mockImplementation(async () => ({ success: false, status: "pending" }));
  open.mockReset(); open.mockImplementation(() => popup);
  navigate.mockReset(); popup.close.mockReset(); popup.location.href = "";
  pay.mockReset(); pay.mockImplementation(async () => ({ code: 0 }));
  info.mockReset(); success.mockReset();
});

test("web endpoint sends only {} and preserves signed URL and reference", async () => {
  expect(await createTelebirrCheckout(id)).toEqual({ checkoutUrl: url, txRef: "TB123" });
  expect(post.mock.calls[0]).toEqual([`/api/orders/${id}/telebirr-checkout`, {}, { responseType: "text" }]);
});
test("already-paid response closes popup without navigating", async () => {
  post.mockResolvedValueOnce({ data: JSON.stringify({ success: true, alreadyPaid: true }), headers: {} } as never);
  await startTelebirrPayment(order);
  expect(popup.close).toHaveBeenCalled(); expect(popup.location.href).toBe(""); expect(navigate).not.toHaveBeenCalled();
});
test("JSON errors, missing reference, malformed URL and insecure URL are rejected", async () => {
  post.mockResolvedValueOnce({ data: '{"success":false,"error":"Temporarily unavailable"}', headers: {} } as never);
  await expect(createTelebirrCheckout(id)).rejects.toThrow("Temporarily unavailable");
  post.mockResolvedValueOnce({ data: url, headers: {} } as never);
  await expect(createTelebirrCheckout(id)).rejects.toThrow("reference");
  for (const bad of ["", "oops", "javascript:alert(1)", "http://checkout.example", "https://user:pass@example.com"]) {
    expect(() => validateCheckoutUrl(bad)).toThrow();
  }
});
test("popup opens synchronously; double clicks only initiate once and save precedes navigation", async () => {
  let release!: (value: unknown) => void;
  post.mockImplementationOnce(() => new Promise((resolve) => { release = resolve; }) as never);
  const task = startTelebirrPayment(order);
  expect(open).toHaveBeenCalledTimes(1);
  await startTelebirrPayment(order); expect(post).toHaveBeenCalledTimes(1);
  release({ data: url, headers: { "x-payment-tx-ref": "TB123" } }); await task;
  expect(readPendingPayment()?.txRef).toBe("TB123"); expect(popup.location.href).toBe(url);
});
test("blocked popup uses same tab only after persistence", async () => {
  open.mockReturnValueOnce(null);
  navigate.mockImplementationOnce(() => { expect(readPendingPayment()?.txRef).toBe("TB123"); });
  await startTelebirrPayment(order); expect(navigate).toHaveBeenCalledWith(url);
});
test("API failure releases initiation lock for retry", async () => {
  post.mockRejectedValueOnce(new Error("Gateway unavailable"));
  await expect(startTelebirrPayment(order)).rejects.toThrow("Gateway unavailable");
  await startTelebirrPayment(order); expect(post).toHaveBeenCalledTimes(2);
});
test("backend success clears only the matching transaction and refreshes order", async () => {
  savePendingPayment(pending()); ack.mockResolvedValueOnce({ success: true } as never);
  await verifyPayment(id, "TB123", "quiet");
  expect(readPendingPayment()).toBeNull(); expect(useOrderStore.getState().ordersById[id].status).toBe("cooking");
});
test("pending and network failure retain transaction", async () => {
  savePendingPayment(pending()); await verifyPayment(id, "TB123", "quiet");
  expect(readPendingPayment()?.txRef).toBe("TB123");
  ack.mockRejectedValueOnce(new Error("offline")); await verifyPayment(id, "TB123", "quiet");
  expect(readPendingPayment()?.txRef).toBe("TB123"); expect(success).not.toHaveBeenCalled();
});
test("stale reference is removed without clearing another order", async () => {
  savePendingPayment(pending()); clearPendingPayment(other, "TB123"); expect(readPendingPayment()).not.toBeNull();
  ack.mockResolvedValueOnce({ success: false, code: "TX_REF_MISMATCH" } as never);
  await verifyPayment(id, "TB123", "quiet"); expect(readPendingPayment()).toBeNull();
});
test("reload recovery reads legacy key and single-flights verification", async () => {
  memory.set(PENDING_PAYMENT_KEY, JSON.stringify(pending()));
  await Promise.all([resumePendingPayment(), resumePendingPayment()]);
  expect(ack).toHaveBeenCalledTimes(1); expect(ack.mock.calls[0]).toEqual(["payment:verify", { orderId: id, txRef: "TB123" }]);
});
test("involuntary logout preserves pending; explicit logout clears it", () => {
  savePendingPayment(pending()); useAuthStore.getState().logout({ preservePendingPayment: true });
  expect(readPendingPayment()).not.toBeNull(); useAuthStore.getState().logout(); expect(readPendingPayment()).toBeNull();
});
test("malformed, expired and future-dated storage is safely discarded", () => {
  for (const value of ["bad json", "null", JSON.stringify({ ...pending(), at: Date.now() - PENDING_PAYMENT_TTL }), JSON.stringify({ ...pending(), at: Date.now() + 10000 })]) {
    memory.set(PENDING_PAYMENT_KEY, value); expect(readPendingPayment()).toBeNull();
  }
});
test("one pending payment cannot be overwritten by another order or reference", () => {
  savePendingPayment(pending());
  expect(() => savePendingPayment({ ...pending(), orderId: other })).toThrow();
  expect(() => savePendingPayment({ ...pending(), txRef: "other" })).toThrow();
});
test("delivery waits for driver; takeaway and dine-in can pay after acceptance; deadlines expire", () => {
  for (const orderType of ["delivery", "takeaway", "dine_in"] as const) {
    expect(isOrderPayable({ ...order, orderType, status: "restaurant_accepted_request" })).toBe(orderType !== "delivery");
  }
  expect(isOrderPayable({ ...order, status: "pending" })).toBe(false);
  expect(isOrderPayable({ ...order, paymentTimeoutDeadline: Date.now() - 1 })).toBe(false);
});
test("Capacitor without registered plugin uses web checkout", async () => {
  native = true; await startTelebirrPayment(order);
  expect(pay).not.toHaveBeenCalled(); expect(open).not.toHaveBeenCalled(); expect(navigate).toHaveBeenCalledWith(url);
});
test("native initialization validates required fields", async () => {
  post.mockResolvedValueOnce({ data: { success: true, txRef: "TB123" }, headers: {} } as never);
  await expect(createTelebirrInApp(id)).rejects.toThrow();
});
test("SDK success passes receiveCode unchanged and only requests verification", async () => {
  native = true; plugin = true;
  post.mockResolvedValueOnce({ data: { success: true, txRef: "TB123", receiveCode: "TELEBIRR$BUYGOODS$unchanged", appId: "app", shortCode: "short", totalAmount: 150 }, headers: {} } as never);
  await startTelebirrPayment(order);
  expect(pay).toHaveBeenCalledWith({ appId: "app", shortCode: "short", receiveCode: "TELEBIRR$BUYGOODS$unchanged" });
  expect(readPendingPayment()).not.toBeNull(); expect(useOrderStore.getState().ordersById[id].status).toBe("driver_found");
});

test("existing Chapa and wallet requests retain their contracts", async () => {
  initiatePayment({ orderId: id }); expect(emit).toHaveBeenCalledWith("payment:initiate", { orderId: id });
  await payWithWallet(id); expect(ack).toHaveBeenCalledWith("payment:payWithWallet", { orderId: id });
  const teardown = registerOrderSocketEvents();
  handlers.get("payment:chapaCheckout")!({ orderId: id, checkoutUrl: url });
  expect(navigate).toHaveBeenCalledWith(url);
  navigate.mockClear(); savePendingPayment(pending());
  handlers.get("payment:chapaCheckout")!({ orderId: id, checkoutUrl: url });
  expect(navigate).not.toHaveBeenCalled(); teardown();
});
test("payment timeout cancels order but retains recovery for late settlement", () => {
  savePendingPayment(pending()); const teardown = registerOrderSocketEvents();
  handlers.get("order:paymentTimeout")!({ orderId: id });
  expect(useOrderStore.getState().ordersById[id].status).toBe("cancelled");
  expect(readPendingPayment()).not.toBeNull(); teardown();
});
test("late refund displays backend message and clears matching reference", () => {
  savePendingPayment(pending()); const teardown = registerOrderSocketEvents();
  handlers.get("order:latePaymentRefund")!({ orderId: id, txRef: "TB123", message: "Your late payment will be refunded." });
  expect(notice).toHaveBeenCalledWith("Payment refund", { description: "Your late payment will be refunded." });
  expect(readPendingPayment()).toBeNull(); teardown();
});

test("SDK cancellation clears reference; unsupported app falls back with recovery retained on network failure", async () => {
  native = true; plugin = true;
  const data = { success: true, txRef: "TB123", receiveCode: "TELEBIRR$BUYGOODS$unchanged", appId: "app", shortCode: "short", totalAmount: 150 };
  post.mockResolvedValueOnce({ data, headers: {} } as never);
  pay.mockResolvedValueOnce({ code: -3 }); await startTelebirrPayment(order);
  expect(readPendingPayment()).toBeNull();
  post.mockResolvedValueOnce({ data, headers: {} } as never);
  post.mockRejectedValueOnce(new Error("Network unavailable"));
  pay.mockResolvedValueOnce({ code: -10 });
  await expect(startTelebirrPayment(order)).rejects.toThrow("Network unavailable");
  expect(readPendingPayment()?.txRef).toBe("TB123");
});
test("manual check omits reference; explicit stale reference retries once without it", async () => {
  savePendingPayment(pending()); await verifyPayment(id, undefined, "quiet");
  expect(ack.mock.calls[0]).toEqual(["payment:verify", { orderId: id }]);
  ack.mockClear();
  ack.mockResolvedValueOnce({ success: false, error: "Payment reference does not match this order." } as never);
  await verifyPayment(id, "TB123", "quiet");
  expect(ack).toHaveBeenCalledTimes(2);
  expect(ack.mock.calls[1]).toEqual(["payment:verify", { orderId: id }]);
  expect(readPendingPayment()).toBeNull();
});
test("payment:checkout offers selection without navigating or inventing a deadline", () => {
  const teardown = registerOrderSocketEvents();
  handlers.get("payment:checkout")!({ orderId: id, checkoutUrl: url });
  expect(navigate).not.toHaveBeenCalled();
  expect(useOrderStore.getState().ordersById[id].status).toBe("payment_pending");
  expect(useOrderStore.getState().ordersById[id].paymentTimeoutDeadline).toBeUndefined();
  teardown();
});
