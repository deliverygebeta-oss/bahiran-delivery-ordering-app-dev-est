import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type OrderLifecycleStatus =
  | "idle"
  | "pending"
  | "restaurant_accepted_request"
  | "driver_found"
  | "payment_pending"
  | "payment_failed"
  | "cooking"
  | "ready_for_pickup"
  | "picked_up"
  | "delivered"
  | "completed"
  | "cancelled";

export type OrderType = "delivery" | "takeaway" | "dine_in";

export type FeeBreakdown = Record<string, number | string | undefined>;

export type DriverDetails = {
  id?: string;
  phone?: string;
  driverName?: string;
  name?: string;
  vehicleClass?: string;
  vehicleLabel?: string;
  vehicleType?: string;
  vehiclePlate?: string;
  rating?: number;
  photo?: string;
};

export type SearchProgress = {
  round?: number;
  totalRounds?: number;
  driversFound?: number;
  driversByVehicle?: Record<string, number>;
  message?: string;
};

export type LiveLocation = {
  lat: number;
  lng: number;
  heading?: number;
  speed?: number;
  driverId?: string;
  updatedAt?: string;
};

export type ManagedOrder = {
  orderId: string;
  status: OrderLifecycleStatus;
  orderCode?: string;
  orderType?: OrderType;
  restaurantName?: string;
  items?: {
    name?: string;
    price?: number;
    quantity: number;
  }[];
  createdAt?: string;
  totalAmount?: number;
  feeBreakdown?: FeeBreakdown;
  discountAmount?: number;
  driverDetails?: DriverDetails;
  deliveryHandoffCode?: string;
  takeawayPickupCode?: string;
  estimatedPrepTime?: number;
  paymentTimeoutDeadline?: number;
  cancellationReason?: string;
  searchProgress?: SearchProgress;
  deliverySummary?: Record<string, unknown>;
  lastEvent?: string;
  updatedAt: number;
};

type OrderPatch = Partial<Omit<ManagedOrder, "orderId">> & { orderId: string };

type OrderState = {
  ordersById: Record<string, ManagedOrder>;
  activeOrderId: string | null;
  ratingPromptOrderId: string | null;
  upsertOrder: (patch: OrderPatch) => void;
  transitionOrder: (orderId: string, status: OrderLifecycleStatus, patch?: Partial<ManagedOrder>) => void;
  reconcileCurrentStatus: (payload: { orderId: string; status?: string; orderType?: OrderType; orderCode?: string }) => void;
  removeOrder: (orderId: string) => void;
  clearTerminalActiveOrder: (orderId: string) => void;
  setRatingPrompt: (orderId: string | null) => void;
  getInFlightOrderIds: () => string[];
};

const terminalStatuses: OrderLifecycleStatus[] = ["delivered", "completed", "cancelled"];

function normalizeStatus(status?: string): OrderLifecycleStatus | undefined {
  if (!status) {
    return undefined;
  }
  if (status === "restaurantAcceptedRequest") {
    return "restaurant_accepted_request";
  }
  if (status === "driverFound") {
    return "driver_found";
  }
  if (status === "paymentPending") {
    return "payment_pending";
  }
  if (status === "paymentFailed") {
    return "payment_failed";
  }
  if (status === "readyForPickup" || status === "foodReady" || status === "preparationDone") {
    return "ready_for_pickup";
  }
  if (status === "pickedUp" || status === "driverPickedUp") {
    return "picked_up";
  }
  if (terminalStatuses.includes(status as OrderLifecycleStatus)) {
    return status as OrderLifecycleStatus;
  }
  if (
    [
      "idle",
      "pending",
      "restaurant_accepted_request",
      "driver_found",
      "payment_pending",
      "payment_failed",
      "cooking",
      "ready_for_pickup",
      "picked_up"
    ].includes(status)
  ) {
    return status as OrderLifecycleStatus;
  }
  return undefined;
}

export const useOrderStore = create<OrderState>()(
  persist(
    (set, get) => ({
      ordersById: {},
      activeOrderId: null,
      ratingPromptOrderId: null,
      upsertOrder: (patch) =>
        set((state) => {
          const current = state.ordersById[patch.orderId];
          const next: ManagedOrder = {
            ...current,
            ...patch,
            orderId: patch.orderId,
            status: patch.status ?? current?.status ?? "pending",
            updatedAt: Date.now()
          };
          return {
            ordersById: { ...state.ordersById, [patch.orderId]: next },
            activeOrderId: terminalStatuses.includes(next.status) ? state.activeOrderId : next.orderId
          };
        }),
      transitionOrder: (orderId, status, patch = {}) =>
        get().upsertOrder({
          ...patch,
          orderId,
          status,
          updatedAt: Date.now()
        }),
      reconcileCurrentStatus: (payload) => {
        const status = normalizeStatus(payload.status);
        get().upsertOrder({
          orderId: payload.orderId,
          ...(status ? { status } : {}),
          ...(payload.orderType ? { orderType: payload.orderType } : {}),
          ...(payload.orderCode ? { orderCode: payload.orderCode } : {}),
          lastEvent: "order:currentStatus"
        });
      },
      removeOrder: (orderId) =>
        set((state) => {
          const { [orderId]: _removed, ...ordersById } = state.ordersById;
          return {
            ordersById,
            activeOrderId: state.activeOrderId === orderId ? null : state.activeOrderId,
            ratingPromptOrderId: state.ratingPromptOrderId === orderId ? null : state.ratingPromptOrderId
          };
        }),
      clearTerminalActiveOrder: (orderId) =>
        set((state) => ({
          activeOrderId: state.activeOrderId === orderId ? null : state.activeOrderId
        })),
      setRatingPrompt: (orderId) => set({ ratingPromptOrderId: orderId }),
      getInFlightOrderIds: () =>
        Object.values(get().ordersById)
          .filter((order) => !terminalStatuses.includes(order.status))
          .map((order) => order.orderId)
    }),
    {
      name: "bahiran-orders",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        ordersById: state.ordersById,
        activeOrderId: state.activeOrderId,
        ratingPromptOrderId: state.ratingPromptOrderId
      })
    }
  )
);
