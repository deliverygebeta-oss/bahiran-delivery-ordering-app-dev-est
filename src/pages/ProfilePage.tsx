import { Gift, LogOut, Pencil, PlusCircle, Save, Search, ShieldCheck, TicketCheck, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { changePassword, logout as logoutRequest } from "../api/auth";
import { lookupCoupon, type CouponCampaignStatus, type CouponLookupResponse } from "../api/coupons";
import { addAddress, deleteAddress, requestAccountDeletion, updateProfile } from "../api/users";
import { ensureFcmTokenSent } from "../native/pushNotifications";
import { AddressCard } from "../components/shared/AddressCard";
import { EmptyState } from "../components/shared/EmptyState";
import { ErrorState } from "../components/shared/ErrorState";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";
import { Skeleton } from "../components/ui/Skeleton";
import { LoginRequiredPrompt } from "../components/shared/LoginRequiredPrompt";
import { friendlyCouponError } from "../lib/couponErrors";
import { apiMessage, money } from "../lib/utils";
import { useProfile } from "../hooks/useProfile";
import { useAuthStore } from "../stores/authStore";
import { useCartStore } from "../stores/cartStore";
import { useLocationStore, type UserLocation } from "../stores/locationStore";
import type { CartItem } from "../types";

export function ProfilePage() {
  const { profile, setProfile, isLoading, error, refetch } = useProfile();
  const logout = useAuthStore((state) => state.logout);
  const setUser = useAuthStore((state) => state.setUser);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const location = useLocationStore((state) => state.location);
  const accessToken = useAuthStore((state) => state.accessToken);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [addressOpen, setAddressOpen] = useState(false);
  const [prizeOpen, setPrizeOpen] = useState(false);
  const [deletingAddressId, setDeletingAddressId] = useState<string | null>(null);

  useEffect(() => {
    setName(profile?.name ?? "");
    setEmail(profile?.email ?? "");
  }, [profile]);

  useEffect(() => {
    if (!accessToken) {
      return;
    }

    void ensureFcmTokenSent(accessToken);
  }, [accessToken]);

  async function submitProfile(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const updated = await updateProfile({ name, email });
      setProfile(updated);
      setUser(updated);
      toast.success("Profile updated");
    } catch (requestError) {
      toast.error(apiMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAddress(id: string) {
    if (!profile) {
      return;
    }

    if (!window.confirm("Delete this address?")) {
      return;
    }

    setDeletingAddressId(id);
    try {
      await deleteAddress(id);
      const nextProfile = {
        ...profile,
        addresses: profile.addresses?.filter((address) => address._id !== id) ?? []
      };
      setProfile(nextProfile);
      setUser(nextProfile);
      toast.success("Address deleted");
    } catch (requestError) {
      toast.error(apiMessage(requestError));
    } finally {
      setDeletingAddressId(null);
    }
  }

  if (!isAuthenticated || !accessToken) {
    return (
      <LoginRequiredPrompt
        title="Log in to view your profile"
        message="Your saved addresses, security settings, and account details are available after you sign in."
        intent="profile"
      />
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-7">
        <div className="grid justify-items-center gap-4">
          {/* <Skeleton className="h-24 w-24 rounded-full" /> */}
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-32" />
        </div>
        <Skeleton className="h-52 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={refetch} />;
  }

  if (!profile) {
    return <EmptyState title="Profile unavailable" message="Sign in to manage your account details and saved addresses." />;
  }

  return (
    <div className="space-y-8">
      <section className="grid justify-items-center text-center">
        <div className="flex items-center gap-3">
          <h2 className="font-display text-xl font-bold text-coffee-dark">{profile.name}</h2>
          <button
            type="button"
            className="grid h-9 w-9 place-items-center rounded-full bg-blue-400 text-white shadow-lg transition hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
            aria-label="Edit profile"
            onClick={() => setShowEdit((current) => !current)}
          >
            <Pencil className="h-4 w-4" />
          </button>
        </div>
        <p className="font-body text-sm text-muted">{profile.phone}</p>
      </section>

      <AnimatePresence>
        {showEdit ? (
          <motion.section
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="space-y-4"
          >
            <h3 className="font-display text-sm font-bold uppercase tracking-[0.14em] text-muted">Account Details</h3>
            <Card className="p-5">
              <form className="space-y-4" onSubmit={submitProfile}>
                <Input label="Full Name" value={name} onChange={(event) => setName(event.target.value)} />
                {/* <Input label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} /> */}
                <Button fullWidth loading={saving}>
                  <Save className="h-4 w-4" />
                  Update Profile
                </Button>
              </form>
            </Card>
          </motion.section>
        ) : null}
      </AnimatePresence>

      <section className="space-y-4">
        <h3 className="font-display text-sm font-bold uppercase tracking-[0.14em] text-muted">Rewards</h3>
        <Card className="space-y-3 p-4">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gold/20 text-coffee-dark">
              <Gift className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-base font-bold text-coffee-dark">My Prize</p>
              <p className="mt-1 font-body text-sm leading-5 text-muted">Check what a prize or coupon code is worth before you order.</p>
            </div>
          </div>
          <Button fullWidth variant="secondary" onClick={() => setPrizeOpen(true)}>
            <TicketCheck className="h-4 w-4" />
            Check Prize
          </Button>
        </Card>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold uppercase tracking-[0.14em] text-muted">Delivery Addresses</h3>
          <button className="inline-flex items-center gap-1 font-body text-sm font-semibold text-coffee" onClick={() => setAddressOpen(true)}>
            <PlusCircle className="h-4 w-4" />
            Add New
          </button>
        </div>
        {profile.addresses?.length ? (
          <div className="space-y-3">
            {profile.addresses.map((address) => (
              <AddressCard
                key={address._id}
                address={address}
                onDelete={() => {
                  if (deletingAddressId) {
                    return;
                  }
                  void handleDeleteAddress(address._id);
                }}
              />
            ))}
          </div>
        ) : (
          <EmptyState title="No saved addresses" message="Add a home or office address to speed up checkout." />
        )}
      </section>

      <section className="space-y-4">
        <h3 className="font-display text-sm font-bold uppercase tracking-[0.14em] text-muted">Security</h3>
        <Card className="space-y-3 p-4">
          <Button fullWidth variant="secondary" onClick={() => setPasswordOpen(true)}>
            <ShieldCheck className="h-4 w-4" />
            Change Password
          </Button>
          <Button
            fullWidth
            variant="ghost"
            onClick={async () => {
              try {
                await logoutRequest();
              } catch (requestError) {
                // console.warn("[auth] logout request failed", requestError);
              } finally {
                logout();
                toast.success("Logged out");
              }
            }}
          >
            <LogOut className="h-4 w-4" />
            Logout
          </Button>
          <Button fullWidth variant="destructive" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="h-4 w-4" />
            Delete Account
          </Button>
        </Card>
      </section>

      <PasswordModal isOpen={passwordOpen} onClose={() => setPasswordOpen(false)} />
      <MyPrizeModal isOpen={prizeOpen} onClose={() => setPrizeOpen(false)} />
      <AddressModal
        isOpen={addressOpen}
        onClose={() => setAddressOpen(false)}
        location={location}
        onSaved={(address, setDefault) => {
          const nextAddresses = setDefault ? profile.addresses?.map((entry) => ({ ...entry, isDefault: false })) ?? [] : profile.addresses ?? [];
          const nextProfile = {
            ...profile,
            addresses: [...nextAddresses, setDefault ? { ...address, isDefault: true } : address]
          };
          setProfile(nextProfile);
          setUser(nextProfile);
        }}
      />
      <DeleteAccountModal isOpen={deleteOpen} onClose={() => setDeleteOpen(false)} />
    </div>
  );
}

function MyPrizeModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const cartItems = useCartStore((state) => state.items);
  const [code, setCode] = useState("");
  const [lookup, setLookup] = useState<CouponLookupResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setCode("");
    setLookup(null);
    setError(null);
    setLoading(false);
  }, [isOpen]);

  async function submit(event: FormEvent) {
    event.preventDefault();

    const normalizedCode = code.trim().toUpperCase();
    if (!normalizedCode) {
      setLookup(null);
      setError("Enter a prize or coupon code.");
      return;
    }

    setCode(normalizedCode);
    setLoading(true);
    setError(null);
    setLookup(null);

    try {
      setLookup(await lookupCoupon(normalizedCode));
    } catch (lookupError) {
      const friendly = friendlyCouponError(lookupError);
      setError(friendly.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="My Prize" className="max-w-[350px] rounded-[20px] p-4" compact>
      <form className="space-y-3" onSubmit={submit}>
        <Input
          label="Prize Code"
          value={code}
          onChange={(event) => {
            setCode(event.target.value.toUpperCase());
            if (error) {
              setError(null);
            }
          }}
          placeholder="LUCKYDRAW-A3F9K2"
          autoCapitalize="characters"
          autoComplete="off"
          className="h-12 text-sm"
          error={error}
        />
        <Button fullWidth loading={loading} className="min-h-11 text-xs">
          <Search className="h-4 w-4" />
          Look Up Prize
        </Button>
      </form>

      {lookup ? <PrizeLookupResult lookup={lookup} cartItems={cartItems} onNavigate={onClose} /> : null}
    </Modal>
  );
}

function PrizeLookupResult({
  lookup,
  cartItems,
  onNavigate
}: {
  lookup: CouponLookupResponse;
  cartItems: CartItem[];
  onNavigate: () => void;
}) {
  const status = campaignStatusMeta[lookup.campaignStatus] ?? campaignStatusMeta.active;
  const canUse = lookup.campaignStatus === "active" && !lookup.alreadyUsedByYou;
  const cartMatch = useMemo(() => couponCartMatch(lookup, cartItems), [lookup, cartItems]);

  return (
    <div className="mt-4 space-y-3">
      <div className="rounded-xl border border-line/80 bg-cream-2 p-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-body text-[10px] font-extrabold uppercase text-muted">Code</p>
            <h3 className="mt-0.5 break-words font-display text-base font-bold text-coffee-dark">{lookup.code}</h3>
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-1 font-body text-[10px] font-extrabold ${status.className}`}>{status.label}</span>
        </div>
        <p className="mt-2 font-display text-lg font-bold text-coffee-dark">{formatPrizeValue(lookup)}</p>
        <p className="mt-0.5 font-body text-xs leading-4 text-muted">{canUse ? "Ready to use at checkout." : status.note}</p>
        {lookup.alreadyUsedByYou ? <p className="mt-1 font-body text-xs leading-4 text-red-700">You have already used this code.</p> : null}
      </div>

      <div className="grid gap-1.5 font-body text-xs text-coffee-dark">
        {/* <PrizeTerm label="Your cart" value={cartMatch.summary} tone={cartMatch.tone} /> */}
        {/* <PrizeTerm label="Minimum order" value={money(lookup.minOrderAmount)} /> */}
        {/* <PrizeTerm label="Maximum discount" value={typeof lookup.maxDiscountAmount === "number" ? money(lookup.maxDiscountAmount) : "No cap"} /> */}
        <PrizeTerm label="Expires" value={formatDate(lookup.expiresAt)} />
        <PrizeTerm label="Order types" value={formatOrderTypes(lookup.applicableOrderTypes)} />
        <PrizeTerm label="Restaurant" value={lookup.restaurantName ?? "Any participating restaurant"} />
        <PrizeTerm label="Foods" value={lookup.foodNames.length ? lookup.foodNames.join(", ") : "Any eligible food"} />
      </div>

      {lookup.restaurantId ? (
        <Link
          to={`/restaurants/${lookup.restaurantId}`}
          onClick={onNavigate}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-coffee px-4 font-body text-xs font-semibold text-white shadow-soft transition active:scale-[0.98] hover:bg-coffee-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        >
          <TicketCheck className="h-4 w-4" />
          View {lookup.restaurantName ?? "Restaurant"}
        </Link>
      ) : null}

      {cartMatch.items.length ? (
        <div className="space-y-1.5">
          <p className="font-body text-[10px] font-extrabold uppercase text-muted">{cartMatch.itemsTitle}</p>
          <div className="space-y-1.5">
            {cartMatch.items.map((item) => (
              <CartPrizeItem key={item.menuItem._id} item={item} />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function CartPrizeItem({ item }: { item: CartItem }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-white px-3 py-1.5 ring-1 ring-line/70">
      <div className="min-w-0">
        <p className="truncate font-body text-xs font-bold text-coffee-dark">{item.menuItem.name}</p>
        {item.restaurantName ? <p className="truncate font-body text-xs text-muted">{item.restaurantName}</p> : null}
      </div>
      <span className="shrink-0 font-body text-xs font-bold text-coffee">{item.quantity}x</span>
    </div>
  );
}

function PrizeTerm({ label, value, tone = "neutral" }: { label: string; value: string; tone?: "neutral" | "success" | "warning" }) {
  const valueClassName = tone === "success" ? "text-green-800" : tone === "warning" ? "text-amber-800" : "text-coffee-dark";

  return (
    <div className="flex items-start justify-between gap-3 rounded-lg bg-white px-3 py-1.5 ring-1 ring-line/70">
      <span className="text-muted">{label}</span>
      <span className={`min-w-0 max-w-[58%] text-right font-semibold ${valueClassName}`}>{value}</span>
    </div>
  );
}

const campaignStatusMeta: Record<CouponCampaignStatus, { label: string; note: string; className: string }> = {
  active: {
    label: "Active",
    note: "Ready to use at checkout.",
    className: "bg-green-100 text-green-800"
  },
  paused: {
    label: "Paused",
    note: "This code is temporarily unavailable.",
    className: "bg-amber-100 text-amber-800"
  },
  scheduled: {
    label: "Scheduled",
    note: "This code is not active yet.",
    className: "bg-blue-100 text-blue-800"
  },
  expired: {
    label: "Expired",
    note: "This code has expired.",
    className: "bg-red-100 text-red-800"
  },
  exhausted: {
    label: "Exhausted",
    note: "This code has reached its usage limit.",
    className: "bg-red-100 text-red-800"
  }
};

function formatPrizeValue(lookup: CouponLookupResponse) {
  if (lookup.discountType === "percent") {
    return `${lookup.discountValue}% off`;
  }

  if (lookup.discountType === "fixed") {
    return `${money(lookup.discountValue)} off`;
  }

  if (lookup.discountType === "free_delivery") {
    return "Free delivery";
  }

  return `${lookup.discountValue} ${lookup.discountType.replace(/_/g, " ")}`;
}

function formatDate(value: string | null) {
  if (!value) {
    return "No expiry date";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function formatOrderTypes(orderTypes: string[]) {
  if (!orderTypes.length) {
    return "Any order type";
  }

  return orderTypes.map((orderType) => orderType.replace(/_/g, " ")).join(", ");
}

function couponCartMatch(lookup: CouponLookupResponse, cartItems: CartItem[]) {
  if (!cartItems.length) {
    return {
      summary: "Cart is empty",
      tone: "warning" as const,
      itemsTitle: "Cart Items",
      items: []
    };
  }

  const restaurantItems = lookup.restaurantId ? cartItems.filter((item) => item.restaurantId === lookup.restaurantId) : cartItems;

  if (lookup.restaurantId && !restaurantItems.length) {
    return {
      summary: "Different restaurant",
      tone: "warning" as const,
      itemsTitle: "Cart Items",
      items: cartItems
    };
  }

  if (!lookup.foodNames.length) {
    return {
      summary: `${restaurantItems.length} eligible ${restaurantItems.length === 1 ? "item" : "items"}`,
      tone: "success" as const,
      itemsTitle: "Eligible Cart Items",
      items: restaurantItems
    };
  }

  const eligibleNames = new Set(lookup.foodNames.map(normalizeCouponFoodName));
  const eligibleItems = restaurantItems.filter((item) => eligibleNames.has(normalizeCouponFoodName(item.menuItem.name)));

  return {
    summary: eligibleItems.length
      ? `${eligibleItems.length} matching ${eligibleItems.length === 1 ? "item" : "items"} in cart`
      : "No matching cart items",
    tone: eligibleItems.length ? ("success" as const) : ("warning" as const),
    itemsTitle: eligibleItems.length ? "Matching Cart Items" : "Current Cart Items",
    items: eligibleItems.length ? eligibleItems : restaurantItems
  };
}

function normalizeCouponFoodName(value: string) {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

function AddressModal({
  isOpen,
  location,
  onClose,
  onSaved
}: {
  isOpen: boolean;
  location: UserLocation | null;
  onClose: () => void;
  onSaved: (address: Awaited<ReturnType<typeof addAddress>>, setDefault: boolean) => void;
}) {
  const [label, setLabel] = useState("Home");
  const [address, setAddress] = useState("");
  const [setDefault, setSetDefault] = useState(true);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setLabel("Home");
    setAddress("");
    setSetDefault(true);
  }, [isOpen]);

  async function submit(event: FormEvent) {
    event.preventDefault();

    if (!label.trim() || !address.trim()) {
      toast.error("Label and address are required.");
      return;
    }

    if (!location) {
      toast.error("Location is not available yet. Please allow location access and try again.");
      return;
    }

    setLoading(true);
    try {
      const savedAddress = await addAddress({
        label: label.trim(),
        address: address.trim(),
        location: {
          lat: location.userLat,
          lng: location.userLng
        },
        setDefault
      });
      onSaved(savedAddress, setDefault);
      toast.success("Address added");
      onClose();
    } catch (error) {
      toast.error(apiMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add Address">
      <form className="space-y-4" onSubmit={submit}>
        <Input label="Label" value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Home" />
        <Input label="Address" value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Bole, Addis Ababa" />
        <label className="flex items-center gap-3 font-body text-sm font-semibold text-coffee-dark">
          <input className="h-4 w-4 accent-coffee" type="checkbox" checked={setDefault} onChange={(event) => setSetDefault(event.target.checked)} />
          Set as default address
        </label>
        <Button fullWidth loading={loading}>Save Address</Button>
      </form>
    </Modal>
  );
}

function PasswordModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (newPassword.length < 8 || newPassword === currentPassword) {
      toast.error("New password must be 8-128 characters and different.");
      return;
    }
    setLoading(true);
    try {
      await changePassword({ currentPassword, newPassword });
      toast.success("Password changed");
      onClose();
    } catch (error) {
      toast.error(apiMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Change Password">
      <form className="space-y-4" onSubmit={submit}>
        <Input label="Current Password" type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
        <Input label="New Password" type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
        <Button fullWidth loading={loading}>Save Password</Button>
      </form>
    </Modal>
  );
}

function DeleteAccountModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    setLoading(true);
    try {
      await requestAccountDeletion(reason || undefined);
      toast.success("Account deletion requested");
      onClose();
    } catch (error) {
      toast.error(apiMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Delete Account">
      <p className="font-body text-sm leading-6 text-muted">Your account will remain active for 30 days before permanent deletion.</p>
      <div className="mt-4">
        <Input label="Reason" value={reason} onChange={(event) => setReason(event.target.value)} />
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="destructive" loading={loading} onClick={submit}>Request</Button>
      </div>
    </Modal>
  );
}
