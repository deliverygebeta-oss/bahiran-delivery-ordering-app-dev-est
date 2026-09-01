import { CouponLookupError, CouponPreviewError, type CouponApiError } from "../api/coupons";

const couponErrorMessages: Record<string, string> = {
  COUPON_CODE_REQUIRED: "Enter a coupon code.",
  COUPON_NOT_FOUND: "This coupon does not exist.",
  COUPON_PAUSED: "This coupon is temporarily unavailable.",
  COUPON_SCHEDULED: "This coupon is not active yet.",
  COUPON_EXPIRED: "This coupon has expired.",
  COUPON_EXHAUSTED: "This coupon has reached its usage limit.",
  COUPON_RESTAURANT_MISMATCH: "This coupon is not valid for this restaurant.",
  COUPON_ITEMS_MISMATCH: "Add an eligible food item to use this coupon.",
  COUPON_ORDER_TYPE_MISMATCH: "This coupon is not valid for the selected order type.",
  COUPON_DELIVERY_ONLY: "Select delivery to use this coupon.",
  COUPON_MINIMUM_NOT_MET: "Your order does not meet the minimum amount for this coupon.",
  COUPON_USER_LIMIT: "You have already used this coupon.",
  COUPON_NO_SAVING: "This coupon does not create a saving for this order.",
  COUPON_NOT_ASSIGNED_TO_YOU: "This prize code is not assigned to your account."
};

export type FriendlyCouponError = {
  message: string;
  code?: string;
};

export function isCouponErrorCode(code?: string) {
  return Boolean(code?.startsWith("COUPON_"));
}

export function friendlyCouponError(error: unknown): FriendlyCouponError {
  if (error instanceof CouponPreviewError) {
    return {
      message: (error.code ? couponErrorMessages[error.code] : undefined) || error.message || "Unable to apply coupon.",
      code: error.code
    };
  }

  if (error instanceof CouponLookupError) {
    return {
      message: (error.code ? couponErrorMessages[error.code] : undefined) || error.message || "Unable to look up coupon.",
      code: error.code
    };
  }

  if (error && typeof error === "object") {
    const payload = error as CouponApiError;
    return {
      message: (payload.code ? couponErrorMessages[payload.code] : undefined) || payload.message || payload.error || "Unable to apply coupon.",
      code: payload.code
    };
  }

  if (typeof error === "string") {
    return { message: error };
  }

  return { message: "Unable to apply coupon." };
}
