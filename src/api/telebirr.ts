import axios from "axios";
import { api } from "../lib/axios";
import { isPaymentOrderId } from "../lib/paymentEligibility";

export type AlreadyPaid = { success: true; alreadyPaid: true; status?: string };
export type TelebirrCheckout = { checkoutUrl: string; txRef: string };
export type TelebirrInApp = {
  success: true; txRef: string; receiveCode: string; appId: string; shortCode: string; totalAmount: number;
};

function objectPayload(data: unknown): Record<string, unknown> | null {
  if (typeof data === "string") {
    try { data = JSON.parse(data); } catch { return null; }
  }
  return data && typeof data === "object" && !Array.isArray(data) ? data as Record<string, unknown> : null;
}

export function paymentErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const body = objectPayload(error.response?.data);
    if (typeof body?.error === "string") return body.error;
  }
  return error instanceof Error ? error.message : "Unable to start Telebirr payment. Please try again.";
}

export function validateCheckoutUrl(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) throw new Error("Missing checkout URL.");
  let url: URL;
  try { url = new URL(value); } catch { throw new Error("Invalid checkout URL."); }
  const localHttp = import.meta.env?.DEV && import.meta.env.VITE_ALLOW_LOCAL_PAYMENT_HTTP === "true" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !(url.protocol === "http:" && localHttp)) || url.username || url.password) {
    throw new Error("Insecure checkout URL.");
  }
  return value; // Signed URL bytes must remain unchanged.
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`Missing ${field}.`);
  return value;
}

function alreadyPaid(body: Record<string, unknown> | null): AlreadyPaid | undefined {
  if (body?.success === true && body.alreadyPaid === true) {
    return { success: true, alreadyPaid: true, status: typeof body.status === "string" ? body.status : undefined };
  }
  if (body) throw new Error(typeof body.error === "string" ? body.error : "Malformed Telebirr response.");
}

export async function createTelebirrCheckout(orderId: string): Promise<TelebirrCheckout | AlreadyPaid> {
  if (!isPaymentOrderId(orderId)) throw new Error("Invalid order ID.");
  const response = await api.post<unknown>(`/api/orders/${orderId}/telebirr-checkout`, {}, { responseType: "text" });
  const paid = alreadyPaid(objectPayload(response.data));
  if (paid) return paid;
  return {
    checkoutUrl: validateCheckoutUrl(response.data),
    txRef: requiredString(response.headers["x-payment-tx-ref"], "payment reference")
  };
}

export async function createTelebirrInApp(orderId: string): Promise<TelebirrInApp | AlreadyPaid> {
  if (!isPaymentOrderId(orderId)) throw new Error("Invalid order ID.");
  const response = await api.post<unknown>(`/api/orders/${orderId}/telebirr-inapp`, {});
  const body = objectPayload(response.data);
  if (body?.alreadyPaid === true) return alreadyPaid(body)!;
  if (body?.success !== true) throw new Error(typeof body?.error === "string" ? body.error : "Malformed Telebirr response.");
  if (typeof body.totalAmount !== "number" || !Number.isFinite(body.totalAmount) || body.totalAmount <= 0) {
    throw new Error("Invalid payment amount in server response.");
  }
  if (typeof body.receiveCode !== "string" || !body.receiveCode.startsWith("TELEBIRR$")) throw new Error("Invalid Telebirr receiveCode.");
  return {
    success: true, txRef: requiredString(body.txRef, "payment reference"),
    receiveCode: requiredString(body.receiveCode, "receiveCode"),
    appId: requiredString(body.appId, "appId"), shortCode: requiredString(body.shortCode, "shortCode"),
    totalAmount: body.totalAmount
  };
}
