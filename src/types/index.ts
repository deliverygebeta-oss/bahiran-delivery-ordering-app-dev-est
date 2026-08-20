export type ApiErrorPayload = {
  error?: string;
  message?: string;
};

export type ApiListResponse<T> = T[] | { data?: T[]; restaurants?: T[]; orders?: T[]; total?: number };

export type User = {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  addresses?: Address[];
  defaultAddress?: Address;
  photo?: string;
  walletBalance?: number;
  actorType?: string;
};

export type Address = {
  _id: string;
  label: string;
  address: string;
  location?: {
    lat: number;
    lng: number;
  };
  isDefault?: boolean;
};

export type AuthResponse = {
  accessToken?: string;
  refreshToken?: string;
  token?: string;
  user: User;
};

export type Restaurant = {
  _id: string;
  name: string;
  logo?: string;
  coverImage?: string;
  address?: string;
  cuisine: string[];
  isOpen: boolean;
  acceptingOrders?: boolean;
  acceptsDelivery?: boolean;
  acceptsDineIn?: boolean;
  acceptsTakeaway?: boolean;
  rating?: number;
  totalRatings?: number;
  openingHours?: {
    from: string;
    to: string;
  };
  packagingFee?: number;
  serviceOptions?: {
    takeaway?: boolean;
    delivery?: boolean;
    dineIn?: boolean;
  };
  location?: {
    coordinates?: number[];
    lat?: number;
    lng?: number;
    latitude?: number;
    longitude?: number;
  };
  lat?: number;
  lng?: number;
  latitude?: number;
  longitude?: number;
  description?: string;
  distance?: number;
  menu?: MenuItem[];
};

export type MenuItem = {
  _id: string;
  name: string;
  description?: string;
  price: number;
  category: string;
  photo?: string;
  isAvailable: boolean;
  freePackaging?: boolean;
};

export type RestaurantMenuItem = MenuItem & {
  restaurantId: string;
  restaurantName: string;
  restaurantLogo?: string;
  restaurantOpen?: boolean;
  acceptsDelivery?: boolean;
  acceptsDineIn?: boolean;
  acceptsTakeaway?: boolean;
  restaurantLocation?: Restaurant["location"];
  restaurantLat?: number;
  restaurantLng?: number;
  restaurantLatitude?: number;
  restaurantLongitude?: number;
  packagingFee?: number;
};

export type CartItem = {
  menuItem: MenuItem;
  restaurantId: string;
  restaurantName?: string;
  restaurantServiceOptions?: {
    acceptingOrders?: boolean;
    delivery?: boolean;
    dineIn?: boolean;
    takeaway?: boolean;
  };
  restaurantLocation?: {
    userLat: number;
    userLng: number;
  };
  packagingFee?: number;
  quantity: number;
};

export type FeeConfig = {
  car: {
    base: number;
    perKm: number;
  };
  motor: {
    base: number;
    perKm: number;
  };
  bicycle: {
    base: number;
    perKm: number;
  };
  dineInServiceFee: number;
  takeawayServiceFee: number;
  govVat: number;
};

export type Order = {
  _id: string;
  userId?: string;
  orderNumber?: string;
  orderCode?: string;
  status: string;
  orderType?: "delivery" | "takeaway" | "dine_in";
  deliveryAddress?: string;
  deliveryVerificationCode?: string;
  deliveryHandoffCode?: string;
  takeawayPickupCode?: string;
  total?: number;
  totalPrice?: number;
  totalAmount?: number;
  foodTotal?: number;
  deliveryFee?: number;
  serviceFee?: number;
  packagingFee?: number;
  vatAmount?: number;
  tipAmount?: number;
  feeBreakdown?: Record<string, number | string | undefined>;
  estimatedPrepTime?: number;
  cancellationReason?: string | null;
  paymentDeadline?: string | number | null;
  restaurantAcceptedAt?: string | null;
  foodReadyAt?: string | null;
  pickedUpAt?: string | null;
  deliveredAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  restaurantId?: Pick<Restaurant, "_id" | "name" | "logo" | "address"> & { phone?: string };
  restaurant?: Pick<Restaurant, "_id" | "name" | "logo" | "address"> & { phone?: string };
  items?: {
    _id?: string;
    menuItemId?: string;
    name?: string;
    price?: number;
    quantity: number;
    freePackaging?: boolean;
    menuItem?: MenuItem;
  }[];
};

export type PaginatedOrders = {
  orders: Order[];
  total?: number;
};
