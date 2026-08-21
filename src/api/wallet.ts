import { api } from "../lib/axios";
import { normalizeList } from "../lib/utils";

export interface DepositIntentResponse {
  paymentIntentId: string;
  clientSecret: string;
  customerId: string;
  estimatedEtb: number;
  fxRate: number;
}

export interface DepositStatusResponse {
  status: string;
  credited: boolean;
  newBalance?: number;
}

export interface WalletSummaryResponse {
  actorType: "user";
  currentBalance: number;
}

export interface WalletTransaction {
  _id?: string;
  id?: string;
  type?: "credit" | "debit" | string;
  trigger?: string;
  amount?: number;
  amountEtb?: number;
  grossAmount?: number;
  netAmount?: number;
  balanceAfter?: number;
  createdAt?: string;
  description?: string;
  message?: string;
  note?: string;
  orderId?: string | null;
  orderCode?: string | null;
  [key: string]: unknown;
}

export async function createDepositIntent(amountUsd: number) {
  const response = await api.post<DepositIntentResponse>("/api/wallet/deposit/intent", { amountUsd });
  return response.data;
}

export async function getDepositStatus(paymentIntentId: string) {
  const encoded = encodeURIComponent(paymentIntentId);
  const response = await api.get<DepositStatusResponse>(`/api/wallet/deposit/status/${encoded}`);
  return response.data;
}

export async function getWalletSummary() {
  const response = await api.get<WalletSummaryResponse>("/api/wallet/summary");
  return response.data;
}

export async function getWalletTransactions(page = 1, limit = 30) {
  const response = await api.get<WalletTransaction[] | { data?: WalletTransaction[]; transactions?: WalletTransaction[] }>(
    "/api/wallet/transactions",
    { params: { page, limit } }
  );
  return normalizeList<WalletTransaction>(response.data, ["transactions", "data"]);
}
