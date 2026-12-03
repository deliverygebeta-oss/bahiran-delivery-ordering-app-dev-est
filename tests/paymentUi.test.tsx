import { afterEach, beforeEach, expect, mock, test } from "bun:test";
import { Window } from "happy-dom";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

const browser = new Window({ url: "https://gbt.bahirandelivery.com/" });
for (const key of ["window", "document", "navigator", "localStorage", "HTMLElement"] as const) {
  Object.defineProperty(globalThis, key, { configurable: true, value: key === "window" ? browser : browser[key] });
}
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let available = true;
const start = mock(async () => {});
const verify = mock(async () => ({ success: false }));
const initiate = mock(() => {});
const wallet = mock(async () => ({ success: true }));
mock.module("../src/services/telebirrPayment", () => ({ startTelebirrPayment: start, resumePendingPayment: async () => {} }));
mock.module("../src/services/paymentSocket", () => ({
  getPaymentMethods: async () => ({ success: true, methods: [{ method: "telebirr", available }, { method: "wallet", available: true }] }),
  verifyPayment: verify, initiatePayment: initiate, payWithWallet: wallet
}));
mock.module("../src/api/wallet", () => ({ getWalletSummary: async () => ({ currentBalance: 500 }) }));
mock.module("../src/services/walletDepositStatus", () => ({ pollWalletDepositStatus: async () => ({ credited: false }) }));
mock.module("sonner", () => ({ toast: { info: mock(() => {}), error: mock(() => {}) } }));
const { PaymentRequiredCard } = await import("../src/components/shared/PaymentRequiredCard");
const { usePaymentStore } = await import("../src/stores/paymentStore");
const { PaymentReturnHandler } = await import("../src/components/shared/PaymentReturnHandler");
const { useAuthStore } = await import("../src/stores/authStore");
const { createMemoryRouter, RouterProvider } = await import("react-router-dom");
const id = "6ae9e491bde4a0026dc25eb0";
const order = { orderId: id, status: "driver_found" as const, orderType: "delivery" as const, totalAmount: 150, updatedAt: Date.now() };
let root: Root;
let container: HTMLDivElement;
beforeEach(() => {
  browser.localStorage.clear(); available = true; start.mockReset(); start.mockImplementation(async () => {}); verify.mockClear();
  usePaymentStore.setState({ pendingPayment: null, checkoutUrl: null, checkoutOrderId: null });
  useAuthStore.setState({ isAuthenticated: true });
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
});
afterEach(async () => { await act(async () => root.unmount()); container.remove(); });
const button = (text: string) => Array.from(container.querySelectorAll("button")).find((element) => element.textContent?.includes(text));

test("Telebirr appears only when offered and never initiates on mount", async () => {
  available = false;
  await act(async () => root.render(<PaymentRequiredCard order={order} />));
  expect(button("Pay with Telebirr")).toBeUndefined(); expect(button("Pay with Wallet")).toBeDefined(); expect(start).not.toHaveBeenCalled();
  available = true;
  await act(async () => root.render(<PaymentRequiredCard key="available" order={order} />));
  expect(button("Pay with Telebirr")).toBeDefined(); expect(start).not.toHaveBeenCalled();
});
test("server error is visible and action re-enables; double tap is guarded", async () => {
  let reject!: (error: Error) => void;
  start.mockImplementationOnce(() => new Promise<void>((_resolve, fail) => { reject = fail; }));
  await act(async () => root.render(<PaymentRequiredCard order={order} />));
  await act(async () => { button("Pay with Telebirr")!.click(); button("Pay with Telebirr")!.click(); });
  expect(start).toHaveBeenCalledTimes(1); expect(button("Pay with Telebirr")!.disabled).toBe(true);
  await act(async () => reject(new Error("Telebirr is temporarily unavailable.")));
  expect(container.querySelector('[role="alert"]')?.textContent).toBe("Telebirr is temporarily unavailable.");
  expect(button("Pay with Telebirr")!.disabled).toBe(false);
});
test("expired server deadline disables all payment initiation but permits verification", async () => {
  await act(async () => root.render(<PaymentRequiredCard order={{ ...order, paymentTimeoutDeadline: Date.now() - 1 }} />));
  expect(button("Pay with Telebirr")!.disabled).toBe(true); expect(button("Pay with Wallet")!.disabled).toBe(true);
  expect(button("I've completed payment")!.disabled).toBe(false);
});
test("Telebirr return preserves unrelated query/hash, persists and verifies once without trusting status", async () => {
  const router = createMemoryRouter([{ path: "*", element: <PaymentReturnHandler /> }], {
    initialEntries: [`/pwa/user?orderId=${id}&txRef=TB123&campaign=hello&status=paid#details`]
  });
  await act(async () => root.render(<RouterProvider router={router} />));
  expect(router.state.location.pathname).toBe(`/orders/${id}`);
  expect(router.state.location.search).toContain("campaign=hello"); expect(router.state.location.hash).toBe("#details");
  expect(router.state.location.search).not.toContain("txRef");
  expect(verify).toHaveBeenCalledWith(id, "TB123", "silent-pending");
  expect(verify).toHaveBeenCalledTimes(1);
  expect(usePaymentStore.getState().pendingPayment?.txRef).toBe("TB123");
});
