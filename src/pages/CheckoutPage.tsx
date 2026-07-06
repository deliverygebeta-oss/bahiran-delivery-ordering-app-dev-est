import { ArrowLeft, ArrowRight, Bike, Car, CheckCircle2, LocateFixed, MapPin, PackageCheck, ShoppingBag, Store, Table2 ,HandPlatter  } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { FormEvent, type ReactNode, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";
import { useProfile } from "../hooks/useProfile";
import { calculateDeliveryFee, money } from "../lib/utils";
import { placeOrder, type PlaceOrderPayload } from "../services/orderSocket";
import { useCartStore } from "../stores/cartStore";
import { useLocationStore, type UserLocation } from "../stores/locationStore";
import { useFeeStore } from "../stores/feeStore";
import type { OrderType } from "../stores/orderStore";

type VehicleClass = "motor" | "bicycle" | "car";

const orderTypes: Array<{ value: OrderType; label: string; icon: typeof PackageCheck }> = [
  { value: "delivery", label: "Delivery", icon: PackageCheck },
  { value: "takeaway", label: "Takeaway", icon: ShoppingBag },
  { value: "dine_in", label: "Dine-In", icon: HandPlatter  }
];

const vehicleOptions: Array<{ value: VehicleClass; label: string; hint: string; icon: typeof Bike }> = [
  { value: "bicycle", label: "Bicycle", hint: "45-55 min", icon: Bike },
  { value: "motor", label: "Motorbike", hint: "20-30 min", icon: PackageCheck },
  { value: "car", label: "Car", hint: "35-45 min", icon: Car }
];

const tipOptions = [0 ,20, 50, 100 ];

type DeliveryLocationChoice =
  | { type: "current"; label: string; address: string; location: UserLocation }
  | { type: "saved"; id: string; label: string; address: string; location: UserLocation; isDefault: boolean };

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

export function CheckoutPage() {
  const navigate = useNavigate();
  const { profile } = useProfile();
  const items = useCartStore((state) => state.items);
  const restaurantId = useCartStore((state) => state.restaurantId);
  const closeCart = useCartStore((state) => state.closeCart);
  const clearCart = useCartStore((state) => state.clearCart);
  const location = useLocationStore((state) => state.location);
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
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [savedLocationOpen, setSavedLocationOpen] = useState(false);

  const restaurantName = items[0]?.restaurantName || "Selected restaurant";
  const selectedTip = customTip ? Number(customTip) || 0 : tipAmount;
  const itemSubtotal = useMemo(() => items.reduce((sum, item) => sum + item.menuItem.price * item.quantity, 0), [items]);
  const packagingFee = useMemo(() => items.find((item) => !item.menuItem.freePackaging)?.packagingFee ?? 0, [items]);

  // Fixed: select each primitive/reference individually instead of returning a
  // new object literal from the selector. Returning `{...}` from a Zustand
  // selector creates a brand-new object on every render, which makes
  // useSyncExternalStore think the snapshot changed every time -> infinite
  // render loop ("Maximum update depth exceeded").
  const feeConfig = useFeeStore((state) => state.feeConfig);
  const deliveryDistanceKm = useFeeStore((state) => state.deliveryDistanceKm);
  const deliveryFee = useFeeStore((state) => state.deliveryFee);
  const setFeeVehicleClass = useFeeStore((state) => state.setVehicleClass);

  const deliveryTip = orderType === "delivery" ? selectedTip : 0;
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
  const selectedDeliveryFee = orderType === "delivery" ? vehicleFees[vehicleClass] ?? 0 : 0;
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
  const currentLocationChoice = location
    ? {
        type: "current" as const,
        label: "Current location",
        address: address.trim(),
        location
      }
    : null;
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
  
  const canSubmit = items.length > 0 && restaurantId && (orderType !== "delivery" || (selectedDeliveryLocation?.address.trim() && selectedDeliveryLocation.location)) && (orderType !== "dine_in" || tableNumber.trim());
  // console.log("🚀 ~ file: CheckoutPage.tsx:66 ~ CheckoutPage ~ canSubmit:", location);

  useEffect(() => {
    if (selectedLocationKey === "current") {
      return;
    }

    const selectedAddress = savedLocationChoices.find((entry) => entry.id === selectedLocationKey);
    if (selectedAddress) {
      setAddress(selectedAddress.address);
    }
  }, [savedLocationChoices, selectedLocationKey]);


  const payloadItems = useMemo(
    () =>
      items.map((item) => ({
        menuItemId: item.menuItem._id,
        name: item.menuItem.name,
        price: item.menuItem.price,
        quantity: item.quantity
      })),
    [items]
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!restaurantId || !items.length) {
      setError("Your cart is empty.");
      return;
    }

    if (orderType === "delivery" && !selectedDeliveryLocation) {
      setError("Choose your current location or a saved delivery address.");
      return;
    }

    if (orderType === "delivery" && !selectedDeliveryLocation?.address.trim()) {
      setError("Delivery address is required.");
      return;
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
      ...(orderType === "dine_in" ? { tableNumber: tableNumber.trim() } : {}),
      ...(couponCode.trim() ? { couponCode: couponCode.trim() } : {})
    };

    setLoading(true);
    try {
      const ack = await placeOrder(payload);
      if (!ack.success || !ack.orderId) {
        setError(ack.error || "Unable to place order.");
        return;
      }
      toast.success("Order sent to restaurant");
      closeCart();
      clearCart();
      navigate(`/orders/${ack.orderId}`, { replace: true });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to place order.");
    } finally {
      setLoading(false);
    }
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not available on this device.");
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (geo) => {
        setLocation({ userLat: geo.coords.latitude, userLng: geo.coords.longitude });
        setSelectedLocationKey("current");
        toast.success("Current location selected");
        setLocating(false);
      },
      () => {
        toast.error("Unable to read your location.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  }

  return (
    <form className="space-y-7 pb-8" onSubmit={submit}>
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link to="/" className="grid h-10 w-10 place-items-center rounded-full bg-cream-2 text-coffee focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold" aria-label="Back">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="font-display text-2xl font-bold text-coffee-dark">Checkout</h1>
        </div>
      </header>

      <section>
        <h2 className="mb-3 font-body text-sm font-bold uppercase tracking-wide text-muted">Order Type</h2>
        <div className="grid grid-cols-3 gap-3">
          {orderTypes.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              className={`flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border p-3 font-body text-xs font-bold transition ${
                orderType === value ? "border-coffee bg-coffee text-white" : "border-line/70 bg-cream-2 text-coffee-dark"
              }`}
              onClick={() => setOrderType(value)}
            >
              <Icon className="h-5 w-5" />
              {label}
            </button>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="font-body text-sm font-bold uppercase tracking-wide text-muted">Cart Summary</h2>
          <Link to="/" className="font-body text-xs font-bold text-coffee">Edit Items</Link>
        </div>
        <Card className="space-y-3 p-4">
          <div className="flex items-center gap-2 font-body text-sm font-bold text-coffee-dark">
            <Store className="h-4 w-4" />
            {restaurantName}
          </div>
          {items.map((item) => (
            <div key={item.menuItem._id} className="flex items-center gap-3 border-t border-line/50 pt-3 first:border-t-0 first:pt-0">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-cream-3">
                {item.menuItem.photo ? <img src={item.menuItem.photo} alt={item.menuItem.name} className="h-full w-full object-cover" /> : null}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="truncate font-body text-sm font-bold text-coffee-dark">{item.menuItem.name}</h3>
                <p className="font-body text-xs text-muted">Qty {item.quantity}</p>
              </div>
              <span className="font-body text-sm font-bold text-coffee">{money(item.menuItem.price)}</span>
            </div>
          ))}
        </Card>
      </section>

      {orderType === "delivery" ? (
        <section className="space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-body text-sm font-bold uppercase tracking-wide text-muted">Delivery Location</h2>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-full bg-cream-2 px-3 py-2 font-body text-xs font-bold text-coffee disabled:opacity-60"
                  onClick={useCurrentLocation}
                  disabled={locating}
                >
                  <LocateFixed className="h-4 w-4" />
                  {locating ? "Locating..." : "Use current"}
                </button>
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-full bg-coffee px-3 py-2 font-body text-xs font-bold text-white disabled:opacity-50"
                  onClick={() => setSavedLocationOpen(true)}
                  disabled={!savedLocationChoices.length}
                >
                  <MapPin className="h-4 w-4" />
                  Saved
                </button>
              </div>
            </div>
            <div className="space-y-3">
              <AnimatePresence initial={false}>
                {location ? (
                  <DeliveryLocationCard
                    key="current"
                    active={selectedLocationKey === "current"}
                    title="Current location"
                    subtitle={address.trim() || "Add the address details below"}
                    icon={<LocateFixed className="h-5 w-5" />}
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
                    icon={<MapPin className="h-5 w-5" />}
                    onClick={() => setSavedLocationOpen(true)}
                  />
                ) : null}
              </AnimatePresence>
            </div>
            {!deliveryLocationChoices.length ? (
              <p className="rounded-2xl bg-cream-2 p-4 font-body text-sm font-semibold leading-6 text-muted">
                Use your current location or add a saved address from your profile before placing a delivery order.
              </p>
            ) : null}
          </div>
          <Input
            label={selectedLocationKey === "current" ? "More Description on Location" : "Selected Address"}
            value={address}
            onChange={(event) => {
              setAddress(event.target.value);
            }}
            placeholder="Eg. Second floor"
            leftIcon={<MapPin className="h-5 w-5" />}
          />
          <Modal isOpen={savedLocationOpen} onClose={() => setSavedLocationOpen(false)} title="Saved Locations">
            {savedLocationChoices.length ? (
              <div className="space-y-3">
                {savedLocationChoices.map((choice) => (
                  <DeliveryLocationCard
                    key={choice.id}
                    active={selectedLocationKey === choice.id}
                    title={choice.isDefault ? `${choice.label} (Default)` : choice.label}
                    subtitle={choice.address}
                    meta={coordinateLabel(choice.location)}
                    icon={<MapPin className="h-5 w-5" />}
                    onClick={() => {
                      setSelectedLocationKey(choice.id);
                      setAddress(choice.address);
                      setSavedLocationOpen(false);
                    }}
                  />
                ))}
              </div>
            ) : (
              <p className="rounded-2xl bg-cream-2 p-4 font-body text-sm font-semibold leading-6 text-muted">
                No saved locations found in your profile.
              </p>
            )}
          </Modal>
          <div>
            <h2 className="mb-3 font-body text-sm font-bold uppercase tracking-wide text-muted">Delivery Speed & Vehicle</h2>
            <div className="flex gap-3 overflow-x-auto pb-1">
              {vehicleOptions.map(({ value, label, hint, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  className={`w-28 shrink-0 rounded-2xl border p-3 text-center font-body transition ${
                    vehicleClass === value ? "border-coffee bg-coffee text-white" : "border-line/70 bg-cream-2 text-coffee-dark"
                  }`}
                  onClick={() => {
                    setVehicleClass(value);
                    setFeeVehicleClass(value);
                  }}
                >
                  <Icon className="mx-auto h-5 w-5" />
                  <p className="mt-2 text-xs font-bold">{label}</p>
                  <p className="text-[10px] opacity-80">{hint}</p>
                </button>
              ))}
            </div>
            {/* <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {(["bicycle", "motor", "car"] as VehicleClass[]).map((type) => (
                <div key={type} className={`rounded-2xl border p-3 text-center ${vehicleClass === type ? "border-coffee bg-coffee/10" : "border-line/70 bg-cream-2"}`}>
                  <p className="font-body text-[10px] font-bold uppercase tracking-wide text-muted">
                    {type === "motor" ? "Motorbike" : type === "car" ? "Car" : "Bicycle"}
                  </p>
                  <p className="mt-2 font-display text-lg font-bold text-coffee">
                    {vehicleFees[type] != null ? money(vehicleFees[type]) : "TBD"}
                  </p>
                </div>
              ))}
            </div> */}
          </div>
          <div>
            <h2 className="mb-3 font-body text-sm font-bold uppercase tracking-wide text-muted">Driver Tip</h2>
            <div className="flex flex-wrap gap-4 items-center justify-center">
              {tipOptions.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  className={`h-10 rounded-full px-4 font-body text-xs font-bold ${!customTip && tipAmount === amount ? "bg-coffee text-white" : "border border-line/70 bg-cream-2 text-coffee-dark"}`}
                  onClick={() => {
                    setCustomTip("");
                    setTipAmount(amount);
                  }}
                >
                  {amount} ETB
                </button>
              ))}
              <input className="h-12 min-w-28 flex-1 rounded-full border border-line/70 px-4 font-body text-sm outline-none focus:border-gold" placeholder="Custom ,200" inputMode="numeric" value={customTip} onChange={(event) => setCustomTip(event.target.value)} />
            </div>
          </div>
        </section>
      ) : null}

      {orderType === "dine_in" ? <Input label="Table Number" value={tableNumber} onChange={(event) => setTableNumber(event.target.value)} placeholder="A12" leftIcon={<Table2 className="h-5 w-5" />} /> : null}

      <Input label="Coupon Code" value={couponCode} onChange={(event) => setCouponCode(event.target.value)} placeholder="Optional" />

      <section>
        <h2 className="mb-3 font-body text-sm font-bold uppercase tracking-wide text-muted">Fee Description</h2>
        <Card className="space-y-3 p-4">
          <FeeRow
            label="Items subtotal"
            // description={`${items.length} cart ${items.length === 1 ? "item" : "items"} before extra fees.`}
            amount={itemSubtotal}
          />
          <FeeRow
            label="Packaging fee"
            // description={packagingFee > 0 ? "Restaurant packaging charge for items that are not free packaged." : "No packaging fee for this cart."}
            amount={packagingFee}
          />
          {orderType === "delivery" ? (
            <>
              <FeeRow
                label="Delivery fee"
                // description={deliveryFee != null ? "Estimated delivery cost based on distance." : "Delivery fee will be estimated after route calculation."}
                amount={deliveryFee ?? 0}
              />
              <FeeRow
                label="Driver tip"
                // description="Optional amount paid directly to the delivery driver."
                amount={deliveryTip}
              />
            </>
          ) : null}
          <div className="border-t border-line/60 pt-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-body text-sm font-extrabold text-coffee-dark">Estimated total</p>
                <p className="mt-1 font-body text-xs leading-5 text-muted">Delivery fee, service fee, VAT, and discounts Included</p>
              </div>
              <span className="shrink-0 font-body text-base font-extrabold text-coffee">{money(estimatedTotal)}</span>
            </div>
          </div>
        </Card>
      </section>

      {error ? <p className="rounded-2xl bg-red-50 p-4 font-body text-sm font-semibold text-red-700">{error}</p> : null}

      <Button fullWidth size="lg" loading={loading} disabled={!canSubmit}>
        Place Order
        <ArrowRight className="h-5 w-5" />
      </Button>
    </form>
  );
}

function FeeRow({ label, description, amount }: { label: string; description?: string; amount: number }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="font-body text-sm font-bold text-coffee-dark">{label}</p>
        <p className="mt-1 font-body text-xs leading-5 text-muted">{description}</p>
      </div>
      <span className="shrink-0 font-body text-sm font-bold text-coffee">{money(amount)}</span>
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
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.98 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition ${
        active ? "border-coffee bg-coffee text-white shadow-soft" : "border-line/70 bg-white text-coffee-dark"
      }`}
      onClick={onClick}
    >
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${active ? "bg-white/15 text-white" : "bg-cream-2 text-coffee"}`}>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="font-body text-sm font-extrabold">{title}</span>
          {active ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : null}
        </span>
        <span className={`mt-1 block line-clamp-2 font-body text-xs font-semibold leading-5 ${active ? "text-white/80" : "text-muted"}`}>
          {subtitle}
        </span>
        <span className={`mt-1 block font-body text-[11px] font-bold ${active ? "text-white/65" : "text-muted/70"}`}>
          {meta}
        </span>
      </span>
    </motion.button>
  );
}