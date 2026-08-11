import { useCallback, useEffect, useState } from "react";
import { getRestaurantMenu, type GetRestaurantMenuParams } from "../api/restaurants";
import { apiMessage } from "../lib/utils";
import { useApiCacheStore } from "../stores/apiCacheStore";
import { useLocationStore } from "../stores/locationStore";
import type { RestaurantMenuItem } from "../types";

type UseMenuItemsOptions = Omit<GetRestaurantMenuParams, "page">;

function menuItemsCacheKey(options: UseMenuItemsOptions) {
  const storedLocation = useLocationStore.getState().location;
  return JSON.stringify({
    restaurantId: options.restaurantId ?? null,
    userLat: options.userLat ?? storedLocation?.userLat ?? null,
    userLng: options.userLng ?? storedLocation?.userLng ?? null,
    radius: options.radius ?? null,
    cuisine: options.cuisine ?? null,
    category: options.category ?? null,
    limit: options.limit ?? 50,
    version: 1
  });
}

export function useMenuItems(options: UseMenuItemsOptions = {}) {
  const storedLocation = useLocationStore((state) => state.location);
  const cacheKey = menuItemsCacheKey(options);
  const cachedMenuItems = useApiCacheStore((state) => state.menuItemsByKey[cacheKey]);
  const setCachedMenuItems = useApiCacheStore((state) => state.setMenuItems);
  const [items, setItems] = useState<RestaurantMenuItem[]>(cachedMenuItems?.items ?? []);
  const [isLoading, setIsLoading] = useState(!cachedMenuItems);
  const [error, setError] = useState<string | null>(null);

  const userLat = options.userLat ?? storedLocation?.userLat;
  const userLng = options.userLng ?? storedLocation?.userLng;
  const { radius, cuisine, category, limit = 50 } = options;

  const fetchItems = useCallback(async (force = false) => {
    const latestCachedMenuItems = useApiCacheStore.getState().menuItemsByKey[cacheKey];

    if (!force && latestCachedMenuItems) {
      setItems(latestCachedMenuItems.items);
      setIsLoading(false);
      setError(null);
      return;
    }

    setIsLoading(!latestCachedMenuItems);
    setError(null);
    try {
      const response = await getRestaurantMenu({
        userLat,
        userLng,
        radius,
        cuisine,
        category,
        page: 1,
        limit
      });
      setItems(response.menu);
      try {
        setCachedMenuItems(cacheKey, { items: response.menu });
      } catch (cacheError) {
        // console.warn("[Cache] failed to write menu items cache", cacheError);
      }
    } catch (requestError) {
      setError(apiMessage(requestError));
    } finally {
      setIsLoading(false);
    }
  }, [cacheKey, category, cuisine, limit, radius, setCachedMenuItems, userLat, userLng]);

  useEffect(() => {
    void fetchItems();
  }, [fetchItems]);

  return { items, isLoading, error, refetch: () => fetchItems(true) };
}
