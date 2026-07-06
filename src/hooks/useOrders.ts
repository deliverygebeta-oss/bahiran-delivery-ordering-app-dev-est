import { useCallback, useEffect, useState } from "react";
import { getUserOrders, type OrdersQuery } from "../api/orders";
import { apiMessage } from "../lib/utils";
import { useApiCacheStore } from "../stores/apiCacheStore";
import type { Order } from "../types";

function ordersCacheKey(query: OrdersQuery) {
  return JSON.stringify({
    limit: query.limit ?? null,
    skip: query.skip ?? null,
    orderType: query.orderType ?? null,
    status: query.status ?? null
  });
}

export function useOrders(query: OrdersQuery) {
  const cacheKey = ordersCacheKey(query);
  const cachedOrders = useApiCacheStore((state) => state.ordersByKey[cacheKey]);
  const setCachedOrders = useApiCacheStore((state) => state.setOrders);
  const [orders, setOrders] = useState<Order[]>(cachedOrders?.orders ?? []);
  const [isLoading, setIsLoading] = useState(!cachedOrders);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState<number | undefined>(cachedOrders?.total);

  const fetchOrders = useCallback(async (force = false) => {
    if (!force && cachedOrders) {
      setOrders(cachedOrders.orders);
      setTotal(cachedOrders.total);
      setIsLoading(false);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const response = await getUserOrders(query);
      setOrders(response.orders);
      setTotal(response.total);
      setCachedOrders(cacheKey, response);
    } catch (requestError) {
      setError(apiMessage(requestError));
    } finally {
      setIsLoading(false);
    }
  }, [cacheKey, cachedOrders, query, setCachedOrders]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  return { orders, total, isLoading, error, refetch: () => fetchOrders(true) };
}
