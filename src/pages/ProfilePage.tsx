import { LogOut, PlusCircle, Save, ShieldCheck, Trash2, Pencil } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { changePassword, logout as logoutRequest } from "../api/auth";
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
import { apiMessage } from "../lib/utils";
import { useProfile } from "../hooks/useProfile";
import { useAuthStore } from "../stores/authStore";
import { useLocationStore, type UserLocation } from "../stores/locationStore";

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
