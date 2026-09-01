import { AxiosError } from "axios";
import { api } from "../lib/axios";

export type CouponOrderType = "delivery" | "takeaway" | "dine_in";

export type CouponPreviewItem = {
  menuItemId: string;
  quantity: number;
};

export type CouponPreviewRequest = {
  code: string;
  restaurantId: string;
  orderType: CouponOrderType;
  items: CouponPreviewItem[];
  tipAmount?: number;
  preferredVehicleClass?: "motor" | "bicycle" | "car";
  deliveryAddress?: {
    address: string;
    location: {
      lat: number;
      lng: number;
    };
  };
};

export type CouponPricing = {
  foodTotal?: number;
  vatAmount?: number;
  deliveryFee?: number;
  serviceFee?: number;
  packagingFee?: number;
  tipAmount?: number;
  grossAmount?: number;
  foodDiscountAmount?: number;
  deliveryDiscountAmount?: number;
  discountAmount?: number;
  totalAmount?: number;
  distanceKm?: number;
  vehicleClass?: string;
  feeBreakdown?: Record<string, unknown>;
};

export type CouponPreviewResponse = {
  valid: boolean;
  couponId?: string;
  code: string;
  discountType?: string;
  discountValue?: number;
  minOrderAmount?: number;
  maxDiscountAmount?: number;
  restaurantId?: string;
  applicableMenuItemIds?: string[];
  targetType?: string;
  description?: string;
  fundingSource?: string;
  version?: number;
  foodDiscountAmount?: number;
  deliveryDiscountAmount?: number;
  discountAmount?: number;
  eligibleFoodTotal?: number;
  pricing?: CouponPricing;
};

export type CouponCampaignStatus = "active" | "paused" | "scheduled" | "expired" | "exhausted";

export type CouponLookupResponse = {
  valid: true;
  code: string;
  discountType: string;
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  expiresAt: string | null;
  applicableOrderTypes: CouponOrderType[];
  restaurantId: string | null;
  restaurantName: string | null;
  foodNames: string[];
  campaignStatus: CouponCampaignStatus;
  alreadyUsedByYou: boolean;
};

export type CouponApiError = {
  message?: string;
  code?: string;
  error?: string;
};

export class CouponPreviewError extends Error {
  code?: string;
  error?: string;

  constructor(payload: CouponApiError) {
    super(payload.message || payload.error || "Unable to apply coupon.");
    this.name = "CouponPreviewError";
    this.code = payload.code;
    this.error = payload.error;
  }
}

export class CouponLookupError extends Error {
  code?: string;
  error?: string;

  constructor(payload: CouponApiError) {
    super(payload.message || payload.error || "Unable to look up coupon.");
    this.name = "CouponLookupError";
    this.code = payload.code;
    this.error = payload.error;
  }
}

function couponErrorPayload(error: unknown): CouponApiError {
  if (error instanceof AxiosError && error.response?.data && typeof error.response.data === "object") {
    const data = error.response.data as CouponApiError;
    return {
      message: data.message,
      code: data.code,
      error: data.error
    };
  }

  if (error instanceof Error) {
    return { message: error.message };
  }

  return { message: "Unable to apply coupon." };
}

export function previewCoupon(payload: CouponPreviewRequest): Promise<CouponPreviewResponse> {
  return api
    .post<CouponPreviewResponse>("/api/coupons/preview", {
      ...payload,
      code: payload.code.trim().toUpperCase()
    })
    .then((response) => response.data)
    .catch((error: unknown) => {
      throw new CouponPreviewError(couponErrorPayload(error));
    });
}

export function lookupCoupon(code: string): Promise<CouponLookupResponse> {
  const normalizedCode = code.trim().toUpperCase();

  return api
    .get<CouponLookupResponse>(`/api/coupons/${encodeURIComponent(normalizedCode)}/lookup`)
    .then((response) => response.data)
    .catch((error: unknown) => {
      throw new CouponLookupError(couponErrorPayload(error));
    });
}
