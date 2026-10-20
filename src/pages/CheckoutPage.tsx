import { ArrowLeft, ArrowRight, BadgePercent, Bike, CheckCircle2, HandCoins, LocateFixed, MapPin, PackageCheck, ShoppingBag, Store, Table2, HandPlatter } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { FormEvent, type ComponentType, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { FaMotorcycle } from "react-icons/fa6";
import { previewCoupon, type CouponPreviewRequest, type CouponPreviewResponse } from "../api/coupons";
import { getDeliveryDistance } from "../api/config";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";
import { useProfile } from "../hooks/useProfile";
import { friendlyCouponError, isCouponErrorCode, type FriendlyCouponError } from "../lib/couponErrors";
import { calculateDeliveryFee, cn, money } from "../lib/utils";
import { getFoodItemFallbackImage } from "../lib/fallbackImages";
import { placeOrder, type PlaceOrderPayload } from "../services/orderSocket";
import { useCartStore } from "../stores/cartStore";
import { useLocationStore, type UserLocation } from "../stores/locationStore";
import { useFeeStore } from "../stores/feeStore";
import type { OrderType } from "../stores/orderStore";
import { AddressAutocompleteInput } from "../components/shared/AddressAutocompleteInput";
import { OptionalCheckoutPanel } from "../components/shared/OptionalCheckoutPanel";
import { LoginRequiredPrompt } from "../components/shared/LoginRequiredPrompt";
import { useAuthStore } from "../stores/authStore";

type VehicleClass = "motor" | "bicycle" | "car";

type GoogleAutocompletePrediction = {
  place_id: string;
  description: string;
  structured_formatting?: {
    main_text?: string;
    secondary_text?: string;
  };
};

type GoogleAutocompleteService = {
  getPlacePredictions: (
    request: {
      input: string;
      componentRestrictions?: { country: string | string[] };
      types?: string[];
      sessionToken?: unknown;
    },
    callback: (predictions: GoogleAutocompletePrediction[] | null, status: string) => void
  ) => void;
};

type GooglePlacesService = {
  getDetails: (
    request: { placeId: string; fields: string[]; sessionToken?: unknown },
    callback: (
      place: {
        formatted_address?: string;
        name?: string;
        geometry?: { location?: { lat: () => number; lng: () => number } };
      } | null,
      status: string
    ) => void
  ) => void;
};

type GoogleMapsNamespace = {
  maps: {
    places: {
      AutocompleteService: new () => GoogleAutocompleteService;
      PlacesService: new (container: HTMLElement) => GooglePlacesService;
      AutocompleteSessionToken: new () => unknown;
      PlacesServiceStatus: {
        OK: string;
        ZERO_RESULTS: string;
      };
    };
  };
} & GoogleIdentityAccountsNamespace;

declare global {
  interface Window {
    google?: GoogleMapsNamespace;
    __googleMapsPlacesPromise?: Promise<void>;
  }
}

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
const GOOGLE_MAPS_SCRIPT_ID = "google-maps-places-script";

const orderTypes: Array<{ value: OrderType; label: string; icon: typeof PackageCheck }> = [
  { value: "delivery", label: "Delivery", icon: PackageCheck },
  { value: "takeaway", label: "Takeaway", icon: ShoppingBag },
  { value: "dine_in", label: "Dine-In", icon: HandPlatter }
];

const vehicleOptions: Array<{ value: VehicleClass; label: string; hint: string; icon: ComponentType<{ className?: string }> }> = [
  { value: "bicycle", label: "Bicycle", hint: "45-55 min", icon: Bike },
  { value: "motor", label: "Motorbike", hint: "20-30 min", icon: FaMotorcycle },
  // { value: "car", label: "Car", hint: "35-45 min", icon: Car }
];

const tipOptions = [0, 20, 50, 100];
const MAX_TABLE_NUMBER = 10;
const CONNECTION_ERROR_MESSAGE = "Operation has timed out. Check your internet connection and try again.";

function sanitizeTableNumber(value: string) {
  const digitsOnly = value.replace(/[^\d]/g, "");
  if (!digitsOnly) {
    return "";
  }

  const parsedTableNumber = Number(digitsOnly);
  if (!Number.isFinite(parsedTableNumber) || parsedTableNumber <= 0) {
    return "";
  }

  return String(Math.min(parsedTableNumber, MAX_TABLE_NUMBER));
}

function checkoutErrorMessage(error: unknown) {
  const rawMessage = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  const message = rawMessage.toLowerCase();
  const isConnectionError =
    message.includes("operation has timed out") ||
    message.includes("timed out") ||
    message.includes("timeout") ||
    message.includes("socket disconnected") ||
    message.includes("disconnect") ||
    message.includes("network");

  if (isConnectionError) {
    return CONNECTION_ERROR_MESSAGE;
  }

  return rawMessage || "Unable to place order.";
}

function orderTypeAvailable(
  orderType: OrderType,
  serviceOptions?: {
    acceptingOrders?: boolean;
    delivery?: boolean;
    dineIn?: boolean;
    takeaway?: boolean;
  }
) {
  if (serviceOptions?.acceptingOrders === false) {
    return false;
  }

  if (orderType === "delivery") {
    return serviceOptions?.delivery !== false;
  }

  if (orderType === "takeaway") {
    return serviceOptions?.takeaway !== false;
  }

  return serviceOptions?.dineIn !== false;
}

type DeliveryLocationChoice =
  | { type: "current"; label: string; address: string; location: UserLocation }
  | { type: "saved"; id: string; label: string; address: string; location: UserLocation; isDefault: boolean };

type CheckoutErrorTarget = "deliveryLocation" | "deliveryAddress" | "tableNumber" | null;

function toUserLocation(rawLocation: unknown): UserLocation | null {
  if (!rawLocation || typeof rawLocation !== "object") {
    return null;
  }

  const locationRecord = rawLocation as Record<string, unknown>;
  const coordinates = Array.isArray(locationRecord.coordinates) ? locationRecord.coordinates : null;
  const lat = Number(locationRecord.lat ?? locationRecord.userLat ?? locationRecord.latitude ?? coordinates?.[1]);
  const lng = Number(locationRecord.lng ?? locationRecord.userLng ?? locationRecord.longitude ?? coordinates?.[0]);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  return { userLat: lat, userLng: lng };
}

function coordinateLabel(location: UserLocation) {
  return `${location.userLat.toFixed(5)}, ${location.userLng.toFixed(5)}`;
}

function loadGoogleMapsPlaces() {
  if (window.google?.maps?.places) {
    return Promise.resolve();
  }

  if (window.__googleMapsPlacesPromise) {
    return window.__googleMapsPlacesPromise;
  }

  if (!GOOGLE_MAPS_API_KEY) {
    return Promise.reject(new Error("Google Maps API key is missing."));
  }

  window.__googleMapsPlacesPromise = new Promise((resolve, reject) => {
    const existingScript = document.getElementById(GOOGLE_MAPS_SCRIPT_ID) as HTMLScriptElement | null;
    const script = existingScript ?? document.createElement("script");

    script.id = GOOGLE_MAPS_SCRIPT_ID;
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}&libraries=places`;
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener("error", () => reject(new Error("Unable to load Google Maps Places.")), { once: true });

    if (!existingScript) {
      document.head.appendChild(script);
    }
  });

  return window.__googleMapsPlacesPromise;
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const accessToken = useAuthStore((state) => state.accessToken);
  const { profile } = useProfile();
  const items = useCartStore((state) => state.items);
  const restaurantId = useCartStore((state) => state.restaurantId);
  const closeCart = useCartStore((state) => state.closeCart);
  const clearCart = useCartStore((state) => state.clearCart);
  const location = useLocationStore((state) => state.location);
  const isLocationChecked = useLocationStore((state) => state.isLocationChecked);
  const setLocation = useLocationStore((state) => state.setLocation);
  const [orderType, setOrderType] = useState<OrderType>("delivery");
  const [address, setAddress] = useState("");
  const [selectedLocationKey, setSelectedLocationKey] = useState("current");
  const [locating, setLocating] = useState(false);
  const [tableNumber, setTableNumber] = useState("");
  const [vehicleClass, setVehicleClass] = useState<VehicleClass>("bicycle");
  const [tipAmount, setTipAmount] = useState(0);
  const [customTip, setCustomTip] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(null);
  const [couponPreview, setCouponPreview] = useState<CouponPreviewResponse | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState<FriendlyCouponError | null>(null);
  const [couponLocationError, setCouponLocationError] = useState<string | null>(null);
  const [tipOpen, setTipOpen] = useState(false);
  const [couponOpen, setCouponOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [savedLocationOpen, setSavedLocationOpen] = useState(false);
  const [loginPromptOpen, setLoginPromptOpen] = useState(false);
  const [deliveryAddressError, setDeliveryAddressError] = useState<string | null>(null);
  const autoLocationRequestedRef = useRef(false);
  const couponRequestSeqRef = useRef(0);
  const deliveryAddressInputRef = useRef<HTMLInputElement | null>(null);

  const restaurantName = items[0]?.restaurantName || "Selected restaurant";
  const restaurantLocation = items[0]?.restaurantLocation;
  const selectedTip = customTip ? Number(customTip) || 0 : tipAmount;
  const itemSubtotal = useMemo(() => items.reduce((sum, item) => sum + item.menuItem.price * item.quantity, 0), [items]);
  const packagingFee = useMemo(() => items.find((item) => !item.menuItem.freePackaging)?.packagingFee ?? 0, [items]);
  const restaurantServiceOptions = items[0]?.restaurantServiceOptions;
  const availableOrderTypes = useMemo(
    () => orderTypes.filter((option) => orderTypeAvailable(option.value, restaurantServiceOptions)),
    [restaurantServiceOptions]
  );
  const selectedOrderTypeAvailable = orderTypeAvailable(orderType, restaurantServiceOptions);

  const feeConfig = useFeeStore((state) => state.feeConfig);
  const deliveryDistanceKm = useFeeStore((state) => state.deliveryDistanceKm);
  const deliveryFee = useFeeStore((state) => state.deliveryFee);
  const setFeeVehicleClass = useFeeStore((state) => state.setVehicleClass);
  const setDeliveryDistance = useFeeStore((state) => state.setDeliveryDistance);
  const resetDeliveryData = useFeeStore((state) => state.resetDeliveryData);

  const deliveryTip = orderType === "delivery" ? selectedTip : 0;
  const normalizedCouponCode = couponCode.trim().toUpperCase();
  const vehicleFees = useMemo(
    () => ({
      bicycle:
        deliveryDistanceKm !== null
          ? calculateDeliveryFee(deliveryDistanceKm, "bicycle", feeConfig ?? undefined)
          : null,
      motor:
        deliveryDistanceKm !== null
          ? calculateDeliveryFee(deliveryDistanceKm, "motor", feeConfig ?? undefined)
          : null,
      car:
        deliveryDistanceKm !== null
          ? calculateDeliveryFee(deliveryDistanceKm, "car", feeConfig ?? undefined)
          : null
    }),
    [deliveryDistanceKm, feeConfig]
  );
  const selectedDeliveryFee = orderType === "delivery" ? vehicleFees[vehicleClass] ?? deliveryFee ?? 0 : 0;
  const estimatedTotal = itemSubtotal + packagingFee + deliveryTip + selectedDeliveryFee;
  const savedLocationChoices = useMemo(
    () => {
      const choices: Extract<DeliveryLocationChoice, { type: "saved" }>[] = [];

      for (const entry of profile?.addresses ?? []) {
        const normalizedLocation = toUserLocation(entry.location);
        if (!normalizedLocation) {
          continue;
        }

        choices.push({
          type: "saved",
          id: entry._id,
          label: entry.label,
          address: entry.address,
          location: normalizedLocation,
          isDefault: Boolean(entry.isDefault)
        });
      }

      return choices;
    },
    [profile?.addresses]
  );
  const currentLocationChoice = useMemo(
    () =>
      location
        ? {
          type: "current" as const,
          label: "Current location",
          address: address.trim(),
          location
        }
        : null,
    [address, location]
  );
  const deliveryLocationChoices = useMemo(
    () => [
      ...(currentLocationChoice ? [currentLocationChoice] : []),
      ...savedLocationChoices
    ],
    [currentLocationChoice, savedLocationChoices]
  );
  const selectedDeliveryLocation = useMemo<DeliveryLocationChoice | null>(() => {
    const selected =
      selectedLocationKey === "current"
        ? currentLocationChoice
        : savedLocationChoices.find((choice) => choice.id === selectedLocationKey) ?? null;

    if (!selected) {
      return null;
    }

    return { ...selected, address: address.trim() || selected.address };
  }, [address, currentLocationChoice, savedLocationChoices, selectedLocationKey]);

  const normalizedTableNumber = sanitizeTableNumber(tableNumber);
  const canSubmit = items.length > 0 && restaurantId && selectedOrderTypeAvailable && (orderType !== "dine_in" || normalizedTableNumber);
  const couponPricing = couponPreview?.valid ? couponPreview.pricing : undefined;
  const canApplyCoupon = Boolean(normalizedCouponCode) && Boolean(items.length) && Boolean(restaurantId);

  useEffect(() => {
    if (orderType !== "delivery" || !restaurantLocation || !selectedDeliveryLocation?.location) {
      resetDeliveryData();
      return;
    }

    let active = true;

    void getDeliveryDistance(
      selectedDeliveryLocation.location.userLat,
      selectedDeliveryLocation.location.userLng,
      restaurantLocation.userLat,
      restaurantLocation.userLng
    )
      .then((response) => {
        if (active) {
          setDeliveryDistance(response.data.distanceKm);
        }
      })
      .catch(() => {
        if (active) {
          resetDeliveryData();
        }
      });

    return () => {
      active = false;
    };
  }, [orderType, restaurantLocation, resetDeliveryData, selectedDeliveryLocation?.location, setDeliveryDistance]);

  useEffect(() => {
    if (selectedOrderTypeAvailable || !availableOrderTypes.length) {
      return;
    }

    setOrderType(availableOrderTypes[0].value);
  }, [availableOrderTypes, selectedOrderTypeAvailable]);
  useEffect(() => {
    if (selectedLocationKey === "current") {
      return;
    }

    const selectedAddress = savedLocationChoices.find((entry) => entry.id === selectedLocationKey);
    if (selectedAddress) {
      setAddress(selectedAddress.address);
    }
  }, [savedLocationChoices, selectedLocationKey]);

  useEffect(() => {
    if (orderType !== "delivery" || location || autoLocationRequestedRef.current) {
      return;
    }

    if (!isLocationChecked || navigator.geolocation) {
      autoLocationRequestedRef.current = true;
      requestCurrentLocation(false);
    }
  }, [isLocationChecked, location, orderType]);

  useEffect(() => {
    if (deliveryAddressError && address.trim()) {
      setDeliveryAddressError(null);
    }
  }, [address, deliveryAddressError]);

  const payloadItems = useMemo(
    () =>
      items.map((item) => ({
        menuItemId: item.menuItem._id,
        quantity: item.quantity
      })),
    [items]
  );

  const buildCouponPreviewPayload = useCallback(
    (code: string): { payload: CouponPreviewRequest; error?: never } | { payload?: never; error: FriendlyCouponError } => {
      const normalizedCode = code.trim().toUpperCase();

      if (!items.length) {
        return { error: { message: "Your cart is empty." } };
      }

      if (!restaurantId) {
        return { error: { message: "Restaurant is missing from cart." } };
      }

      if (!normalizedCode) {
        return { error: { message: "Enter a coupon code.", code: "COUPON_CODE_REQUIRED" } };
      }

      if (payloadItems.some((item) => !item.menuItemId || item.quantity <= 0)) {
        return { error: { message: "Your cart has an invalid item quantity." } };
      }

      if (orderType === "delivery" && (!selectedDeliveryLocation?.address.trim() || !selectedDeliveryLocation.location)) {
        return { error: { message: "Choose a delivery address before applying coupon." } };
      }

      return {
        payload: {
          code: normalizedCode,
          restaurantId,
          orderType,
          items: payloadItems,
          tipAmount: orderType === "delivery" ? selectedTip : 0,
          ...(orderType === "delivery"
            ? {
              preferredVehicleClass: vehicleClass,
              deliveryAddress: {
                address: selectedDeliveryLocation?.address.trim() ?? "",
                location: {
                  lat: selectedDeliveryLocation?.location.userLat ?? 0,
                  lng: selectedDeliveryLocation?.location.userLng ?? 0
                }
              }
            }
            : {})
        }
      };
    },
    [items.length, orderType, payloadItems, restaurantId, selectedDeliveryLocation, selectedTip, vehicleClass]
  );

  const clearCouponPreview = useCallback((options?: { clearInput?: boolean; closePanel?: boolean }) => {
    couponRequestSeqRef.current += 1;
    setAppliedCouponCode(null);
    setCouponPreview(null);
    setCouponError(null);
    setCouponLoading(false);
    if (options?.clearInput) {
      setCouponCode("");
    }
    if (options?.closePanel) {
      setCouponOpen(false);
    }
  }, []);

  const applyCoupon = useCallback(
    async (code = normalizedCouponCode, options?: { silent?: boolean }) => {
      const built = buildCouponPreviewPayload(code);
      if (built.error) {
        clearCouponPreview();
        setCouponError(built.error);
        if (!options?.silent) {
          toast.error(built.error.message);
        }
        return null;
      }

      const requestSeq = couponRequestSeqRef.current + 1;
      couponRequestSeqRef.current = requestSeq;
      setCouponLoading(true);
      setCouponError(null);

      try {
        const preview = await previewCoupon(built.payload);
        if (couponRequestSeqRef.current !== requestSeq) {
          return null;
        }

        if (!preview.valid) {
          const nextError = { message: "This coupon could not be applied." };
          setAppliedCouponCode(null);
          setCouponPreview(null);
          setCouponError(nextError);
          if (!options?.silent) {
            toast.error(nextError.message);
          }
          return null;
        }

        const nextCode = preview.code.trim().toUpperCase();
        setCouponCode(nextCode);
        setAppliedCouponCode(nextCode);
        setCouponPreview(preview);
        setCouponError(null);
        if (!options?.silent) {
          toast.success("Coupon applied");
        }
        return preview;
      } catch (previewError) {
        if (couponRequestSeqRef.current !== requestSeq) {
          return null;
        }
        const nextError = friendlyCouponError(previewError);
        setAppliedCouponCode(null);
        setCouponPreview(null);
        setCouponError(nextError);
        if (!options?.silent) {
          toast.error(nextError.message);
        }
        return null;
      } finally {
        if (couponRequestSeqRef.current === requestSeq) {
          setCouponLoading(false);
        }
      }
    },
    [buildCouponPreviewPayload, clearCouponPreview, normalizedCouponCode]
  );

  useEffect(() => {
    if (!appliedCouponCode) {
      return;
    }

    if (normalizedCouponCode !== appliedCouponCode) {
      clearCouponPreview();
    }
  }, [appliedCouponCode, clearCouponPreview, normalizedCouponCode]);

  useEffect(() => {
    if (!appliedCouponCode || normalizedCouponCode !== appliedCouponCode) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      void applyCoupon(appliedCouponCode, { silent: true });
    }, 450);

    return () => window.clearTimeout(timeoutId);
  }, [appliedCouponCode, applyCoupon, normalizedCouponCode]);

  function focusDeliveryAddressInput() {
    const input = deliveryAddressInputRef.current;
    if (!input) {
      return;
    }

    input.scrollIntoView({ behavior: "smooth", block: "center" });
    input.focus({ preventScroll: true });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!isAuthenticated || !accessToken) {
      setLoginPromptOpen(true);
      return;
    }

    if (!restaurantId || !items.length) {
      setError("Your cart is empty.");
      return;
    }

    if (!selectedOrderTypeAvailable) {
      setError("This restaurant is not accepting that order type right now.");
      return;
    }

    if (orderType === "delivery" && !selectedDeliveryLocation) {
      setDeliveryAddressError("Add a delivery location description to continue.");
      setError("Choose your current location or a saved delivery address.");
      focusDeliveryAddressInput();
      return;
    }

    if (orderType === "delivery" && !selectedDeliveryLocation?.address.trim()) {
      setDeliveryAddressError("Add a delivery location description to continue.");
      setError("Delivery address is required.");
      focusDeliveryAddressInput();
      return;
    }

    if (orderType === "dine_in" && !normalizedTableNumber) {
      setError(`Choose a table number from 1 to ${MAX_TABLE_NUMBER}.`);
      return;
    }

    let validatedCoupon = couponPreview?.valid && couponPreview.code.trim().toUpperCase() === normalizedCouponCode ? couponPreview : null;

    if (normalizedCouponCode && !validatedCoupon) {
      validatedCoupon = await applyCoupon(normalizedCouponCode);
      if (!validatedCoupon) {
        return;
      }
    }

    const payload: PlaceOrderPayload = {
      restaurantId,
      items: payloadItems,
      orderType,
      ...(orderType === "delivery"
        ? {
          deliveryAddress: {
            address: selectedDeliveryLocation?.address.trim() ?? "",
            location: {
              lat: selectedDeliveryLocation?.location.userLat ?? 0,
              lng: selectedDeliveryLocation?.location.userLng ?? 0
            },
            ...(selectedDeliveryLocation?.type === "saved" ? { addressId: selectedDeliveryLocation.id } : {})
          },
          tipAmount: selectedTip,
          preferredVehicleClass: vehicleClass
        }
        : {}),
      ...(orderType === "dine_in" ? { tableNumber: normalizedTableNumber } : {}),
      ...(validatedCoupon ? { couponCode: validatedCoupon.code } : {})
    };

    setLoading(true);
    try {
      const ack = await placeOrder(payload);
      if (!ack.success || !ack.orderId) {
        if (isCouponErrorCode(ack.code)) {
          const nextError = friendlyCouponError({ message: ack.error, code: ack.code });
          setAppliedCouponCode(null);
          setCouponPreview(null);
          setCouponError(nextError);
          setCouponOpen(true);
          toast.error("Coupon could not be applied. Please try another coupon.");
          setError(nextError.message);
          return;
        }
        setError(checkoutErrorMessage(ack.error));
        return;
      }
      toast.success("Order sent to restaurant");
      closeCart();
      clearCart();
      clearCouponPreview({ clearInput: true, closePanel: true });
      navigate(`/orders/${ack.orderId}`, { replace: true });
    } catch (requestError) {
      setError(checkoutErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  function requestCurrentLocation(showFeedback = true) {
    if (!navigator.geolocation) {
      if (showFeedback) {
        toast.error("Location is not available on this device. Check your location settings and try again.");
      }
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (geo) => {
        setLocation({ userLat: geo.coords.latitude, userLng: geo.coords.longitude });
        setSelectedLocationKey("current");
        if (showFeedback) {
          toast.success("Current location selected");
        }
        setLocating(false);
      },
      () => {
        if (showFeedback) {
          toast.error("Unable to capture your location. Check your location settings and try again.");
        }
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  }

  function useCurrentLocation() {
    requestCurrentLocation(true);
  }

  const couponDiscountAmount = couponPreview?.pricing?.discountAmount ?? couponPreview?.discountAmount ?? 0;
  const couponFoodDiscountAmount = couponPreview?.pricing?.foodDiscountAmount ?? couponPreview?.foodDiscountAmount ?? 0;
  const couponDeliveryDiscountAmount = couponPreview?.pricing?.deliveryDiscountAmount ?? couponPreview?.deliveryDiscountAmount ?? 0;
  const couponNewTotal = couponPreview?.pricing?.totalAmount;
  const couponPanel = (
    <OptionalCheckoutPanel
      icon={<BadgePercent className="h-4 w-4" />}
      title="Coupon Code"
      summary={appliedCouponCode ? `${appliedCouponCode} applied` : normalizedCouponCode || "Optional"}
      isOpen={couponOpen}
      onToggle={() => setCouponOpen((open) => !open)}
      onClear={
        normalizedCouponCode || appliedCouponCode
          ? () => {
            clearCouponPreview({ clearInput: true, closePanel: true });
          }
          : undefined
      }
      panelWidth={320}
    >
      <div className="w-full space-y-2.5">
        <div className="flex gap-2">
          <input
            className="h-10 min-w-0 flex-1 rounded-xl border border-line/80 bg-white px-3 font-body text-xs font-semibold uppercase text-ink outline-none transition placeholder:normal-case placeholder:text-muted/70 focus:border-gold focus:ring-4 focus:ring-gold/20"
            value={couponCode}
            onChange={(event) => setCouponCode(event.target.value.toUpperCase())}
            placeholder="Enter code"
            autoCapitalize="characters"
          />
          <Button
            type="button"
            size="sm"
            className="min-h-10 shrink-0 rounded-xl px-3"
            loading={couponLoading}
            disabled={!canApplyCoupon}
            onClick={() => {
              if (orderType === "delivery" && selectedDeliveryLocation?.type === "current" && !selectedDeliveryLocation.address.trim()) {
                setCouponLocationError("Add a location description to apply the coupon.");
              }
              void applyCoupon();
            }}
          >
            Apply
          </Button>
        </div>

        {appliedCouponCode ? (
          <button
            type="button"
            className="font-body text-[11px] font-bold text-coffee underline-offset-2 hover:underline"
            onClick={() => clearCouponPreview({ clearInput: true })}
          >
            Remove coupon
          </button>
        ) : null}

        {/* {couponError ? (
          <p className="rounded-xl bg-red-50 px-3 py-2 font-body text-xs font-semibold leading-5 text-red-700">
            {couponError.message}
          </p>
        ) : null} */}

        {/* {couponPreview?.valid ? (
          <Card className="space-y-2 border-gold/40 bg-cream p-3 shadow-none">
            <div>
              <p className="font-body text-[11px] font-extrabold uppercase tracking-wide text-coffee">Coupon applied</p>
              <h3 className="font-display text-sm font-extrabold text-coffee-dark">{couponPreview.code}</h3>
              {couponPreview.description ? (
                <p className="mt-0.5 font-body text-[11px] font-semibold leading-4 text-muted">{couponPreview.description}</p>
              ) : null}
            </div>
            <CouponPreviewRow label="You saved" amount={couponDiscountAmount} strong />
            {couponFoodDiscountAmount > 0 ? <CouponPreviewRow label="Food discount" amount={couponFoodDiscountAmount} /> : null}
            {couponDeliveryDiscountAmount > 0 ? <CouponPreviewRow label="Delivery discount" amount={couponDeliveryDiscountAmount} /> : null}
            {typeof couponNewTotal === "number" ? <CouponPreviewRow label="New total" amount={couponNewTotal} strong /> : null}
            <p className="border-t border-line/60 pt-2 font-body text-[10px] font-semibold leading-4 text-muted">
              Discount is verified by the server and may be recalculated when placing the order.
            </p>
          </Card>
        ) : null} */}
      </div>
    </OptionalCheckoutPanel>
  );

  return (
    <form className="space-y-5 pb-6" onSubmit={submit}>
      <header className="flex items-center gap-2.5">
        <Link to="/" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-cream-2 text-coffee focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold" aria-label="Back">
          <ArrowLeft className="h-4.5 w-4.5" />
        </Link>
        <h1 className="font-display text-xl font-bold text-coffee-dark">Checkout</h1>
      </header>

      <section>
        <div className="grid grid-cols-3 gap-2">
          {orderTypes.map(({ value, label, icon: Icon }) => {
            const isAvailable = orderTypeAvailable(value, restaurantServiceOptions);

            return (
              <button
                key={value}
                type="button"
                className={`relative flex h-14 flex-col items-center justify-center gap-1 rounded-xl border font-body text-[11px] font-bold transition ${orderType === value && isAvailable
                  ? "border-coffee bg-coffee text-white"
                  : isAvailable
                    ? "border-line/70 bg-cream-2 text-coffee-dark"
                    : "cursor-not-allowed border-line/60 bg-stone-100 text-muted opacity-55"
                  }`}
                onClick={() => {
                  if (isAvailable) {
                    setOrderType(value);
                  }
                }}
                disabled={!isAvailable}
                aria-disabled={!isAvailable}
                title={isAvailable ? label : `${label} is not available for this restaurant`}
              >
                <Icon className="h-4 w-4" />
                {label}
                {!isAvailable ? (
                  <span className="absolute bottom-1 rounded-full bg-white/80 px-1.5 py-0.5 font-body text-[8px] font-extrabold text-muted">
                    Closed
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        {!availableOrderTypes.length ? (
          <p className="mt-2 rounded-xl bg-red-50 px-3 py-1.5 font-body text-xs font-bold text-red-700">
            This restaurant is not accepting orders right now.
          </p>
        ) : null}
      </section>

      <section>
        <div className="mb-1.5 flex items-end justify-between">
          <h2 className="font-body text-xs font-bold uppercase tracking-wide text-muted">Cart</h2>
          <Link to="/" className="font-body text-xs font-bold text-coffee">Edit</Link>
        </div>
        <Card className="space-y-2 p-3">
          <div className="flex items-center gap-2 font-body text-sm font-bold text-coffee-dark">
            <Store className="h-4 w-4" />
            {restaurantName}
          </div>
          {items.map((item) => (
            <div key={item.menuItem._id} className="flex items-center gap-2.5 border-t border-line/50 pt-2 first:border-t-0 first:pt-0">
              <div className="h-11 w-11 shrink-0 overflow-hidden rounded-md bg-cream-3">
                {item.menuItem.photo ? (
                  <img src={item.menuItem.photo} alt={item.menuItem.name} className="h-full w-full object-cover" />
                ) : getFoodItemFallbackImage(item.menuItem) ? (
                  <img src={getFoodItemFallbackImage(item.menuItem)} alt={`${item.menuItem.name} fallback`} className="h-full w-full object-cover" />
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="truncate font-body text-xs font-bold text-coffee-dark">{item.menuItem.name}</h3>
                <p className="font-body text-[11px] text-muted">Qty {item.quantity}</p>
              </div>
              <span className="font-body text-xs font-bold text-coffee">{money(item.menuItem.price)}</span>
            </div>
          ))}
        </Card>
      </section>

      {orderType === "delivery" ? (
        <section className="space-y-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-body text-xs font-bold uppercase tracking-wide text-muted">Delivery Location</h2>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded-full bg-cream-2 px-2.5 py-1.5 font-body text-[11px] font-bold text-coffee disabled:opacity-60"
                  onClick={useCurrentLocation}
                  disabled={locating}
                >
                  <LocateFixed className="h-3.5 w-3.5" />
                  {locating ? "Locating..." : "Current"}
                </button>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded-full bg-coffee px-2.5 py-1.5 font-body text-[11px] font-bold text-white disabled:opacity-50"
                  onClick={() => setSavedLocationOpen(true)}
                  disabled={!savedLocationChoices.length}
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Saved
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <AnimatePresence initial={false}>
                {location ? (
                  <DeliveryLocationCard
                    key="current"
                    active={selectedLocationKey === "current"}
                    title="Current location"
                    subtitle={address.trim() || "Add the address details below"}
                    icon={<LocateFixed className="h-4 w-4" />}
                    onClick={() => {
                      setSelectedLocationKey("current");
                      setAddress("");
                    }}
                  />
                ) : null}
                {selectedDeliveryLocation?.type === "saved" ? (
                  <DeliveryLocationCard
                    key={selectedDeliveryLocation.id}
                    active
                    title={selectedDeliveryLocation.label}
                    subtitle={selectedDeliveryLocation.address}
                    meta={coordinateLabel(selectedDeliveryLocation.location)}
                    icon={<MapPin className="h-4 w-4" />}
                    onClick={() => setSavedLocationOpen(true)}
                  />
                ) : null}
              </AnimatePresence>
            </div>
            {!deliveryLocationChoices.length ? (
              <p className="rounded-xl bg-cream-2 p-3 font-body text-xs font-semibold leading-5 text-muted">
                Use your current location or add a saved address from your profile before placing a delivery order.
              </p>
            ) : null}
          </div>
          <AddressAutocompleteInput
            label={selectedLocationKey === "current" ? "More Description on Location" : "Selected Address"}
            value={address}
            onChange={(value) => {
              setAddress(value);
              if (deliveryAddressError) {
                setDeliveryAddressError(null);
              }
              if (couponLocationError) {
                setCouponLocationError(null);
              }
            }}
            onPlaceSelect={({ address: nextAddress, location: nextLocation }) => {
              setAddress(nextAddress);
              setLocation(nextLocation);
              setSelectedLocationKey("current");
              if (deliveryAddressError) {
                setDeliveryAddressError(null);
              }
              if (couponLocationError) {
                setCouponLocationError(null);
              }
            }}
            placeholder="Eg. Second floor"
            error={deliveryAddressError ?? couponLocationError}
            inputRef={deliveryAddressInputRef}
          />
          <Modal isOpen={savedLocationOpen} onClose={() => setSavedLocationOpen(false)} title="Saved Locations">
            {savedLocationChoices.length ? (
              <div className="space-y-2">
                {savedLocationChoices.map((choice) => (
                  <DeliveryLocationCard
                    key={choice.id}
                    active={selectedLocationKey === choice.id}
                    title={choice.isDefault ? `${choice.label} (Default)` : choice.label}
                    subtitle={choice.address}
                    meta={coordinateLabel(choice.location)}
                    icon={<MapPin className="h-4 w-4" />}
                    onClick={() => {
                      setSelectedLocationKey(choice.id);
                      setAddress(choice.address);
                      setSavedLocationOpen(false);
                    }}
                  />
                ))}
              </div>
            ) : (
              <p className="rounded-xl bg-cream-2 p-3 font-body text-xs font-semibold leading-5 text-muted">
                No saved locations found in your profile.
              </p>
            )}
          </Modal>

          <div>
            <h2 className="mb-1.5 font-body text-xs font-bold uppercase tracking-wide text-muted">Delivery Speed & Vehicle</h2>
            <div className="grid grid-cols-2 gap-2">
              {vehicleOptions.map(({ value, label, hint, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  className={`w-full rounded-xl border py-2 text-center font-body transition ${vehicleClass === value ? "border-coffee bg-coffee text-white" : "border-line/70 bg-cream-2 text-coffee-dark"
                    }`}
                  onClick={() => {
                    setVehicleClass(value);
                    setFeeVehicleClass(value);
                  }}
                >
                  <Icon className="mx-auto h-4 w-4" />
                  <p className="mt-1 text-[11px] font-bold">{label}</p>
                  <p className="text-[9px] opacity-80">{hint}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2">
            <OptionalCheckoutPanel
              icon={<HandCoins className="h-4 w-4" />}
              title="Driver Tip"
              summary={deliveryTip > 0 ? money(deliveryTip) : "Optional"}
              isOpen={tipOpen}
              onToggle={() => setTipOpen((open) => !open)}
              onClear={
                deliveryTip > 0
                  ? () => {
                    setCustomTip("");
                    setTipAmount(0);
                    setTipOpen(false);
                  }
                  : undefined
              }
              panelWidth={272}
            >
              <div className="w-full space-y-2">
                <div className="grid grid-cols-4 gap-1.5">
                  {tipOptions.map((amount) => (
                    <button
                      key={amount}
                      type="button"
                      className={`h-8 rounded-full border px-1 font-body text-[10px] font-extrabold transition ${!customTip && tipAmount === amount
                        ? "border-coffee bg-coffee text-white shadow-soft"
                        : "border-line/80 bg-white text-coffee-dark hover:border-coffee/40"
                        }`}
                      onClick={() => {
                        setCustomTip("");
                        setTipAmount(amount);
                      }}
                    >
                      {amount}
                    </button>
                  ))}
                </div>
                <input
                  className="h-8 w-full rounded-xl border border-line/80 bg-white px-3 font-body text-xs font-semibold text-ink outline-none transition placeholder:text-muted/70 focus:border-gold focus:ring-4 focus:ring-gold/20"
                  placeholder="Custom"
                  inputMode="numeric"
                  value={customTip}
                  onChange={(event) => {
                    setCustomTip(event.target.value.replace(/[^\d]/g, ""));
                    setTipAmount(0);
                  }}
                />
              </div>
            </OptionalCheckoutPanel>

            {couponPanel}
          </div>
        </section>
      ) : null}

      {orderType === "dine_in" ? (
        <Input
          label="Table Number"
          value={tableNumber}
          onChange={(event) => setTableNumber(sanitizeTableNumber(event.target.value))}
          placeholder="1-10"
          inputMode="numeric"
          min={1}
          max={MAX_TABLE_NUMBER}
          leftIcon={<Table2 className="h-4 w-4" />}
        />
      ) : null}

      {orderType !== "delivery" ? (
        <div className="flex">
          {couponPanel}
        </div>
      ) : null}

      <section>
        <h2 className="mb-1.5 font-body text-xs font-bold uppercase tracking-wide text-muted">Fee Description</h2>
        <Card className="space-y-1.5 p-3">
          {couponPricing ? (
            <>
              {typeof couponPricing.foodTotal === "number" ? <FeeRow label="Food total" amount={couponPricing.foodTotal} /> : null}
              {typeof couponPricing.vatAmount === "number" ? <FeeRow label="VAT" amount={couponPricing.vatAmount} /> : null}
              {orderType === "delivery" && typeof couponPricing.deliveryFee === "number" ? (
                <FeeRow label="Delivery fee" amount={couponPricing.deliveryFee} />
              ) : null}
              {typeof couponPricing.serviceFee === "number" ? <FeeRow label="Service fee" amount={couponPricing.serviceFee} /> : null}
              {typeof couponPricing.packagingFee === "number" ? <FeeRow label="Packaging fee" amount={couponPricing.packagingFee} /> : null}
              {orderType === "delivery" && typeof couponPricing.tipAmount === "number" ? (
                <FeeRow label="Driver tip" amount={couponPricing.tipAmount} />
              ) : null}
              {typeof couponPricing.grossAmount === "number" ? <FeeRow label="Gross amount" amount={couponPricing.grossAmount} /> : null}
              {(couponPricing.foodDiscountAmount ?? 0) > 0 ? (
                <FeeRow label="Food discount" amount={-(couponPricing.foodDiscountAmount ?? 0)} highlight />
              ) : null}
              {(couponPricing.deliveryDiscountAmount ?? 0) > 0 ? (
                <FeeRow label="Delivery discount" amount={-(couponPricing.deliveryDiscountAmount ?? 0)} highlight />
              ) : null}
              {(couponPricing.discountAmount ?? 0) > 0 ? (
                <FeeRow label="Total discount" amount={-(couponPricing.discountAmount ?? 0)} highlight />
              ) : null}
              <div className="border-t border-line/60 pt-2">
                <div className="flex items-center justify-between gap-4">
                  <p className="font-body text-sm font-extrabold text-coffee-dark">Total after discount</p>
                  <span className="shrink-0 font-body text-base font-extrabold text-coffee">
                    {money(couponPricing.totalAmount ?? estimatedTotal)}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <>
              <FeeRow label="Items subtotal" amount={itemSubtotal} />
              <FeeRow label="Packaging fee" amount={packagingFee} />
              {orderType === "delivery" ? (
                <>
                  <FeeRow label="Delivery fee" amount={selectedDeliveryFee} />
                  <FeeRow label="Driver tip" amount={deliveryTip} />
                </>
              ) : null}
              <div className="border-t border-line/60 pt-2">
                <div className="flex items-center justify-between gap-4">
                  <p className="font-body text-sm font-extrabold text-coffee-dark">Estimated total</p>
                  <span className="shrink-0 font-body text-base font-extrabold text-coffee">{money(estimatedTotal)}</span>
                </div>
              </div>
            </>
          )}
        </Card>
      </section>

      {error ? <p className="rounded-xl bg-red-50 p-3 font-body text-sm font-semibold text-red-700">{error}</p> : null}

      <Button fullWidth size="lg" loading={loading} disabled={!canSubmit || loading}>
        Place Order
        <ArrowRight className="h-5 w-5" />
      </Button>
      <Modal isOpen={loginPromptOpen} onClose={() => setLoginPromptOpen(false)} title="Almost ready">
        <LoginRequiredPrompt
          title="Log in to place your order"
          message="Your cart is ready. Sign in first so we can save the order, send updates, and keep your delivery details connected."
          intent="checkout"
          framed={false}
          onDismiss={() => setLoginPromptOpen(false)}
        />
      </Modal>
    </form>
  );
}

function FeeRow({ label, amount, highlight = false }: { label: string; amount: number; highlight?: boolean }) {
  if (!Number.isFinite(amount) || amount === 0) {
    return null;
  }

  return (
    <div className="flex items-center justify-between gap-4">
      <p className="font-body text-xs font-bold text-coffee-dark">{label}</p>
      <span className={cn("shrink-0 font-body text-xs font-bold", highlight ? "text-emerald-700" : "text-coffee")}>
        {amount < 0 ? `-${money(Math.abs(amount))}` : money(amount)}
      </span>
    </div>
  );
}

function CouponPreviewRow({ label, amount, strong = false }: { label: string; amount: number; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className={cn("font-body text-[11px] font-bold", strong ? "text-coffee-dark" : "text-muted")}>{label}</span>
      <span className={cn("shrink-0 font-body text-xs", strong ? "font-extrabold text-coffee" : "font-bold text-coffee")}>
        {money(amount)}
      </span>
    </div>
  );
}

function DeliveryLocationCard({
  active,
  title,
  subtitle,
  meta,
  icon,
  onClick
}: {
  active: boolean;
  title: string;
  subtitle: string;
  meta?: string;
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <motion.button
      type="button"
      layout
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -6, scale: 0.98 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className={`flex w-full items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${active ? "border-coffee bg-coffee text-white shadow-soft" : "border-line/70 bg-white text-coffee-dark"
        }`}
      onClick={onClick}
    >
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${active ? "bg-white/15 text-white" : "bg-cream-2 text-coffee"}`}>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="font-body text-xs font-extrabold">{title}</span>
          {active ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : null}
        </span>
        <span className={`block truncate font-body text-[11px] font-semibold leading-4 ${active ? "text-white/80" : "text-muted"}`}>
          {subtitle}
        </span>
      </span>
      {meta ? (
        <span className={`shrink-0 font-body text-[10px] font-bold ${active ? "text-white/65" : "text-muted/70"}`}>
          {meta}
        </span>
      ) : null}
    </motion.button>
  );
}
