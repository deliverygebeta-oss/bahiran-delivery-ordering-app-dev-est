import { api } from "../lib/axios";
import { normalizeList } from "../lib/utils";
import type { Order, PaginatedOrders } from "../types";

export type OrdersQuery = {
  limit?: number;
  skip?: number;
  orderType?: "delivery" | "takeaway" | "dine_in";
  status?: string;
};

export async function getUserOrders(params: OrdersQuery = {}) {
  const response = await api.get<Order[] | PaginatedOrders | { data?: Order[] }>("/api/orders/user", { params });
  const orders = normalizeList<Order>(response.data, ["orders", "data"]).map(normalizeOrder);
  const total = Array.isArray(response.data) || !("total" in response.data) ? undefined : response.data.total;
  return { orders, total };
}

export async function getOrderById(id: string) {
  const response = await api.get<Order | { order?: Order; data?: Order }>(`/api/orders/${id}`);
  const payload = "order" in response.data && response.data.order ? response.data.order : "data" in response.data && response.data.data ? response.data.data : response.data;
  return normalizeOrder(payload as Order);
}

function normalizeOrder(order: Order): Order {
  const rawDeliveryAddress = (order as unknown as {
    deliveryAddress?: string | { address?: string; label?: string };
  }).deliveryAddress;
  const deliveryAddress =
    typeof rawDeliveryAddress === "string"
      ? rawDeliveryAddress
      : rawDeliveryAddress?.address || rawDeliveryAddress?.label;

  return {
    ...order,
    restaurant: order.restaurant || order.restaurantId,
    deliveryAddress,
    total: order.total ?? order.totalAmount ?? order.totalPrice
  };
}
