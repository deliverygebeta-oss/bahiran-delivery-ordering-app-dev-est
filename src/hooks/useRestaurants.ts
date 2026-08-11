import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../lib/axios";
import { normalizeRestaurantsResponse } from "../api/restaurants";
import { useApiCacheStore } from "../stores/apiCacheStore";
import { useLocationStore } from "../stores/locationStore";
import type { Restaurant } from "../types";

type GetRestaurantsParams = {
  Page?: number;
  limit?: number;
  cuisine?: string;
  userLat?: number;
  userLng?: number;
  radius?: number;
  includeAll?: boolean;
};

type GetRestaurantsResponse = {
  data?: Restaurant[];
  restaurants?: Restaurant[];
  page?: number;
  Page?: number;
  limit: number;
  total?: number;
  hasMore?: boolean;
};

type UseRestaurantsOptions = Omit<GetRestaurantsParams, "Page">;

type UseRestaurantsResult = {
  restaurants: Restaurant[];
  isLoading: boolean;
  isFetchingMore: boolean;
  hasMore: boolean;
  error: string | null;
  refetch: () => void;
  /** Attach to an empty div placed after your last restaurant card */
  sentinelRef: (node: HTMLDivElement | null) => void;
};

const PAGE_LIMIT = 30;

function mergeUniqueRestaurants(current: Restaurant[], incoming: Restaurant[]) {
  const seen = new Set<string>();
  const merged: Restaurant[] = [];

  for (const restaurant of [...current, ...incoming]) {
    if (seen.has(restaurant._id)) {
      continue;
    }
    seen.add(restaurant._id);
    merged.push(restaurant);
  }

  return merged;
}

function restaurantsCacheKey(options: UseRestaurantsOptions) {
  const storedLocation = useLocationStore.getState().location;
  return JSON.stringify({
    cuisine: options.cuisine ?? null,
    userLat: options.userLat ?? storedLocation?.userLat ?? null,
    userLng: options.userLng ?? storedLocation?.userLng ?? null,
    radius: options.radius ?? null,
    includeAll: options.includeAll ?? false,
    limit: options.limit ?? PAGE_LIMIT,
    paginationVersion: 2
  });
}

function fetchRestaurants(params: GetRestaurantsParams = {}) {
  const storedLocation = useLocationStore.getState().location;
  const { Page = 1, limit = PAGE_LIMIT, userLat = storedLocation?.userLat, userLng = storedLocation?.userLng, ...rest } = params;
  const requestParams = { Page, limit, userLat, userLng, ...rest };
  // console.log("[API] GET /api/restaurants", requestParams);
  return api
    .get<GetRestaurantsResponse>("/api/restaurants", {
      params: requestParams,
    })
    .then((res) => normalizeRestaurantsResponse(res.data, Page));
}

export function useRestaurants(options: UseRestaurantsOptions = {}): UseRestaurantsResult {
  const { cuisine, userLat, userLng, radius, includeAll, limit = PAGE_LIMIT } = options;
  const storedLocation = useLocationStore((state) => state.location);
  const effectiveUserLat = userLat ?? storedLocation?.userLat;
  const effectiveUserLng = userLng ?? storedLocation?.userLng;
  const cacheKey = restaurantsCacheKey(options);
  const cachedRestaurants = useApiCacheStore((state) => state.restaurantsByKey[cacheKey]);
  const setCachedRestaurants = useApiCacheStore((state) => state.setRestaurants);

  const [restaurants, setRestaurants] = useState<Restaurant[]>(cachedRestaurants?.restaurants ?? []);
  const [page, setPage] = useState(cachedRestaurants?.page ?? 1);
  const [hasMore, setHasMore] = useState(cachedRestaurants?.hasMore ?? true);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlightPagesRef = useRef<Set<number>>(new Set());
  const sentinelNodeRef = useRef<HTMLDivElement | null>(null);

  // Keep latest state accessible inside the IntersectionObserver callback
  const stateRef = useRef({ isLoading, isFetchingMore, hasMore, page });
  stateRef.current = { isLoading, isFetchingMore, hasMore, page };

  const fetchPage = useCallback(
    async (pageToFetch: number, reset = false) => {
      const latestCachedRestaurants = useApiCacheStore.getState().restaurantsByKey[cacheKey];

      if (reset && latestCachedRestaurants) {
        setRestaurants(latestCachedRestaurants.restaurants);
        setHasMore(latestCachedRestaurants.hasMore);
        setPage(latestCachedRestaurants.page);
        setIsLoading(false);
        setError(null);
        return;
      }

      if (!reset && inFlightPagesRef.current.has(pageToFetch)) {
        return;
      }

      inFlightPagesRef.current.add(pageToFetch);

      if (reset) {
        setIsLoading(true);
      } else {
        setIsFetchingMore(true);
      }
      setError(null);

      try {
        const result = await fetchRestaurants({
          Page: pageToFetch,
          limit,
          cuisine,
          userLat: effectiveUserLat,
          userLng: effectiveUserLng,
          radius,
          includeAll,
        });

        let nextRestaurants = result.data;
        let nextHasMore = result.hasMore;
        setRestaurants((prev) => {
          nextRestaurants = reset ? mergeUniqueRestaurants([], result.data) : mergeUniqueRestaurants(prev, result.data);
          nextHasMore = result.hasMore;
          return nextRestaurants;
        });
        setHasMore(nextHasMore);
        setPage(pageToFetch);
        try {
          setCachedRestaurants(cacheKey, {
            restaurants: nextRestaurants,
            page: pageToFetch,
            hasMore: nextHasMore
          });
        } catch (cacheError) {
          // console.warn("[Cache] failed to write restaurants cache", cacheError);
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Failed to load restaurants.";
        setError(message);
      } finally {
        inFlightPagesRef.current.delete(pageToFetch);
        setIsLoading(false);
        setIsFetchingMore(false);
      }
    },
    [cacheKey, cuisine, effectiveUserLat, effectiveUserLng, radius, includeAll, limit, setCachedRestaurants]
  );

  // Reset and reload whenever filters change
  useEffect(() => {
    setRestaurants([]);
    setPage(1);
    setHasMore(true);
    fetchPage(1, true);
  }, [fetchPage]);

  useEffect(() => {
    const node = sentinelNodeRef.current;
    if (!node || isLoading || isFetchingMore || !hasMore || restaurants.length === 0) {
      return;
    }

    const rect = node.getBoundingClientRect();
    if (rect.top <= window.innerHeight + 240) {
      void fetchPage(page + 1);
    }
  }, [fetchPage, hasMore, isFetchingMore, isLoading, page, restaurants.length]);

  // IntersectionObserver — fires fetchPage when sentinel scrolls into view
  const observerRef = useRef<IntersectionObserver | null>(null);
  const sentinelRef = useCallback(
    (node: HTMLDivElement | null) => {
      sentinelNodeRef.current = node;

      if (observerRef.current) {
        observerRef.current.disconnect();
      }
      if (!node) return;

      observerRef.current = new IntersectionObserver(
        (entries) => {
          if (
            entries[0].isIntersecting &&
            !stateRef.current.isLoading &&
            !stateRef.current.isFetchingMore &&
            stateRef.current.hasMore
          ) {
            fetchPage(stateRef.current.page + 1);
          }
        },
        { threshold: 0.1 }
      );

      observerRef.current.observe(node);
    },
    [fetchPage]
  );

  const refetch = useCallback(() => {
    setIsLoading(true);
    setRestaurants([]);
    setPage(1);
    setHasMore(true);
    try {
      setCachedRestaurants(cacheKey, { restaurants: [], page: 1, hasMore: true });
    } catch (cacheError) {
      // console.warn("[Cache] failed to clear restaurants cache during refetch", cacheError);
    }
    void fetchRestaurants({
      Page: 1,
      limit,
      cuisine,
      userLat: effectiveUserLat,
      userLng: effectiveUserLng,
      radius,
      includeAll,
    })
      .then((result) => {
        const nextRestaurants = mergeUniqueRestaurants([], result.data);
        setRestaurants(nextRestaurants);
        setHasMore(result.hasMore);
        setPage(1);
        try {
          setCachedRestaurants(cacheKey, { restaurants: nextRestaurants, page: 1, hasMore: result.hasMore });
        } catch (cacheError) {
          // console.warn("[Cache] failed to write restaurants cache during refetch", cacheError);
        }
        setError(null);
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : "Failed to load restaurants.";
        setError(message);
      })
      .finally(() => setIsLoading(false));
  }, [cacheKey, cuisine, effectiveUserLat, effectiveUserLng, radius, includeAll, limit, setCachedRestaurants]);

  return {
    restaurants,
    isLoading,
    isFetchingMore,
    hasMore,
    error,
    refetch,
    sentinelRef,
  };
}
