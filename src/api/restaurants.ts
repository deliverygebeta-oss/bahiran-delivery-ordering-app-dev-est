import { api } from "../lib/axios";
import { useLocationStore } from "../stores/locationStore";
import type { Restaurant, RestaurantMenuItem } from "../types";

type ApiRestaurant = Partial<Omit<Restaurant, "_id" | "cuisine" | "isOpen">> & {
  _id?: string;
  id?: string;
  image?: string;
  cuisine?: string[];
  isOpen?: boolean;
};

type ApiRestaurantMenuItem = Partial<RestaurantMenuItem> & {
  _id: string;
  name: string;
  price: number;
  category: string;
  isAvailable: boolean;
};

export type GetRestaurantsParams = {
  Page?: number;
  limit?: number;
  cuisine?: string;
  userLat?: number;
  userLng?: number;
  radius?: number;
  includeAll?: boolean;
};

export type GetRestaurantMenuParams = {
  restaurantId?: string;
  userLat?: number;
  userLng?: number;
  radius?: number;
  cuisine?: string;
  category?: string;
  page?: number;
  limit?: number;
};

export type GetRestaurantMenuResponse = {
  restaurantId?: string;
  restaurantName?: string;
  data?: ApiRestaurantMenuItem[];
  menu?: ApiRestaurantMenuItem[];
  page?: number;
  limit?: number;
  total?: number;
  hasMore?: boolean;
};

export type GetRestaurantsResponse = {
  data?: ApiRestaurant[];
  restaurants?: ApiRestaurant[];
  page?: number;
  Page?: number;
  limit?: number;
  total?: number;
  hasMore?: boolean;
};

type GetRestaurantResponse = ApiRestaurant | { data?: ApiRestaurant; restaurant?: ApiRestaurant };

export type NormalizedRestaurantsResponse = {
  data: Restaurant[];
  page: number;
  limit: number;
  total?: number;
  hasMore: boolean;
};

function normalizeRestaurant(restaurant: ApiRestaurant): Restaurant | null {
  const id = restaurant._id ?? restaurant.id;
  if (!id || !restaurant.name) {
    return null;
  }
// console.log("normalizeRestaurant:", restaurant);
  return {
    ...restaurant,
    _id: id,
    name: restaurant.name,
    logo: restaurant.logo ?? restaurant.image,
    coverImage: restaurant.coverImage ?? restaurant.image,
    cuisine: restaurant.cuisine ?? [],
    isOpen: restaurant.isOpen ?? true,
    acceptingOrders: restaurant.acceptingOrders ?? restaurant.isOpen ?? true,
    acceptsDelivery: restaurant.acceptsDelivery ?? restaurant.serviceOptions?.delivery ?? true,
    acceptsDineIn: restaurant.acceptsDineIn ?? restaurant.serviceOptions?.dineIn ?? true,
    acceptsTakeaway: restaurant.acceptsTakeaway ?? restaurant.serviceOptions?.takeaway ?? true,
    serviceOptions: {
      ...restaurant.serviceOptions,
      delivery: restaurant.acceptsDelivery ?? restaurant.serviceOptions?.delivery ?? true,
      dineIn: restaurant.acceptsDineIn ?? restaurant.serviceOptions?.dineIn ?? true,
      takeaway: restaurant.acceptsTakeaway ?? restaurant.serviceOptions?.takeaway ?? true
    }
  };
}

export function normalizeRestaurantsResponse(response: GetRestaurantsResponse | ApiRestaurant[], requestedPage = 1): NormalizedRestaurantsResponse {
  const rawData = Array.isArray(response) ? response : Array.isArray(response.data) ? response.data : Array.isArray(response.restaurants) ? response.restaurants : [];
  const data = rawData.map(normalizeRestaurant).filter((restaurant): restaurant is Restaurant => Boolean(restaurant));
  if (Array.isArray(response)) {
    return { data, page: requestedPage, limit: data.length || 50, hasMore: data.length > 0 };
  }
  const page = response.Page ?? response.page ?? requestedPage;
  const limit = response.limit || 50;
  const total = response.total;
  const hasMore = typeof total === "number" ? page * limit < total : data.length > 0;

  return { data, page, limit, total, hasMore };
}

export function getRestaurants(params: GetRestaurantsParams = {}) {
  const storedLocation = useLocationStore.getState().location;
  const { Page = 1, limit = 50, userLat = storedLocation?.userLat, userLng = storedLocation?.userLng, ...rest } = params;
  const requestParams = { Page, limit, userLat, userLng, ...rest };
  // console.log("[API] GET /api/restaurants", requestParams);

  return api
    .get<GetRestaurantsResponse>("/api/restaurants", {
      params: requestParams,
    })
    .then((response) => {
      // console.log("[API] Response /api/restaurants", response.data);
      return normalizeRestaurantsResponse(response.data, Page);
    });
}

export function findRestaurants(params: { q: string; limit?: number; page?: number }) {
  const { q, limit = 10, page = 1 } = params;
  return api
    .get<GetRestaurantsResponse | Restaurant[]>("/api/restaurants/find", {
      params: { q, limit, page }
    })
    .then((response) => normalizeRestaurantsResponse(response.data, page));
}

export function getRestaurant(restaurantId: string) {
  return api.get<GetRestaurantResponse>(`/api/restaurants/${restaurantId}`).then((response) => {
    const payload = response.data as ApiRestaurant & { data?: ApiRestaurant; restaurant?: ApiRestaurant };
    const restaurant = payload.data ?? payload.restaurant ?? payload;
    return restaurant ? normalizeRestaurant(restaurant) : null;
  });
}

function normalizeRestaurantMenuItems(
  items: ApiRestaurantMenuItem[],
  restaurantId?: string,
  restaurantName?: string
): RestaurantMenuItem[] {
  return items.map((item) => ({
    ...item,
    _id: item._id,
    name: item.name,
    price: item.price,
    category: item.category,
    isAvailable: item.isAvailable,
    restaurantId: item.restaurantId ?? restaurantId ?? "",
    restaurantName: item.restaurantName ?? restaurantName ?? "",
  }));
}

export function getRestaurantMenu(params: GetRestaurantMenuParams = {}) {
  const storedLocation = useLocationStore.getState().location;
  const { restaurantId, page = 1, limit = 20, userLat = storedLocation?.userLat, userLng = storedLocation?.userLng, ...rest } = params;
  const requestParams = { page, limit, userLat, userLng, ...rest };
  const endpoint = restaurantId ? `/api/restaurants/${restaurantId}/menu` : "/api/restaurants/menu";

  return api
    .get<GetRestaurantMenuResponse>(endpoint, {
      params: requestParams
    })
    .then((response) => {
      const menu = Array.isArray(response.data.menu) ? response.data.menu : Array.isArray(response.data.data) ? response.data.data : [];

      return {
        menu: normalizeRestaurantMenuItems(menu, response.data.restaurantId ?? restaurantId, response.data.restaurantName),
        page: response.data.page ?? page,
        limit: response.data.limit ?? limit,
        total: response.data.total,
        hasMore: response.data.hasMore ?? false
      };
    });
}
