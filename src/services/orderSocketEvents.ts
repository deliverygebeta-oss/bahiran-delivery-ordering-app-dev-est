import { toast } from "sonner";
import { getWalletSummary } from "../api/wallet";
import { useNotificationStore } from "../stores/notificationStore";
import { type DriverDetails, type OrderLifecycleStatus, type OrderType, useOrderStore } from "../stores/orderStore";
import { useWalletStore } from "../stores/walletStore";
import { onReliableSocket } from "./socket";
import { joinTracking } from "./trackingSocket";
import { usePaymentStore } from "../stores/paymentStore";
import { showNativeOrderNotification } from "../native/nativeNotifications";
import { closePaymentBrowser, openPaymentUrl } from "../native/paymentBrowser";

type OrderEventPayload = {
  orderId?: string;
  _id?: string;
  id?: string;
  status?: string;
  orderCode?: string;
  orderType?: OrderType;
  totalAmount?: number;
  feeBreakdown?: Record<string, number | string | undefined>;
  discountAmount?: number;
  reason?: string;
  message?: string;
  error?: string;
  deliveryVerificationCode?: string;
  deliveryHandoffCode?: string;
  takeawayPickupCode?: string;
  pickupCode?: string;
  estimatedPrepTime?: number;
  newEstimatedPrepTime?: number;
  couponSaving?: number;
  deadline?: number | string;
  paymentDeadline?: number | string | null;
  paymentUnlocked?: boolean;
  driverId?: string;
  driver?: {
    id?: string;
    name?: string;
    phone?: string;
    photo?: string;
    rating?: number;
    vehicleClass?: string;
    vehicleLabel?: string;
  };
  driverDetails?: DriverDetails;
  driverName?: string;
  vehicleType?: string;
  vehiclePlate?: string;
  rating?: number;
  photo?: string;
  round?: number;
  totalRounds?: number;
  driversFound?: number;
  driversByVehicle?: Record<string, number>;
  suggestTipIncrease?: boolean;
  newTipAmount?: number;
  tipAmount?: number;
  checkoutUrl?: string;
  txRef?: string;
  breakdown?: Record<string, number | string | undefined>;
  [key: string]: unknown;
};

type RegisteredListener = () => void;

const notifyEvents: Record<string, { title: string; status?: OrderLifecycleStatus }> = {
  "order:restaurantAcceptedRequest": { title: "Order confirmed", status: "restaurant_accepted_request" },
  "order:driverFound": { title: "Driver found", status: "driver_found" },
  "order:driverNotFound": { title: "No drivers available", status: "cancelled" },
  "order:paymentComplete": { title: "Payment confirmed", status: "cooking" },
  "order:preparationDone": { title: "Food is ready", status: "ready_for_pickup" },
  "order:foodReady": { title: "Food is ready", status: "ready_for_pickup" },
  "order:pickedUp": { title: "Order picked up", status: "picked_up" },
  "order:driverPickedUp": { title: "Order picked up", status: "picked_up" },
  "order:delivered": { title: "Order delivered", status: "delivered" },
  "order:cancelled": { title: "Order cancelled", status: "cancelled" },
  "order:restaurantRejected": { title: "Restaurant rejected order", status: "cancelled" },
  "order:ratingPrompt": { title: "Rate your order" }
};

function orderId(payload: OrderEventPayload) {
  return payload.orderId || payload._id || payload.id;
}

function message(payload: OrderEventPayload, fallback: string) {
  return payload.message || payload.reason || payload.error || fallback;
}

function isViewingOrderStatus(orderId?: string) {
  if (!orderId || typeof window === "undefined") {
    return false;
  }

  const normalizedPath = window.location.pathname.replace(/\/+$/, "");
  return normalizedPath === `/orders/${encodeURIComponent(orderId)}`;
}

function notify(event: string, payload: OrderEventPayload, title: string, fallbackMessage?: string) {
  const id = orderId(payload);
  const body = fallbackMessage || payload.message || payload.reason || payload.error;
  const notificationId = `${event}:${id || "global"}:${Date.now()}`;
  useNotificationStore.getState().addNotification({
    id: notificationId,
    orderId: id,
    event,
    title,
    message: body
  });
  void showNativeOrderNotification({
    id: notificationId,
    orderId: id,
    event,
    title,
    body
  });
  if (!isViewingOrderStatus(id)) {
    toast(title, body ? { description: body } : undefined);
  }
}

function deadlineMs(payload: OrderEventPayload) {
  const rawDeadline = payload.deadline ?? payload.paymentDeadline;
  if (rawDeadline === null || rawDeadline === undefined) {
    return undefined;
  }

  const numericDeadline = typeof rawDeadline === "string" ? Number(rawDeadline) : rawDeadline;
  if (Number.isFinite(numericDeadline)) {
    return numericDeadline;
  }

  const parsedDeadline = Date.parse(String(rawDeadline));
  return Number.isFinite(parsedDeadline) ? parsedDeadline : undefined;
}

function driverDetails(payload: OrderEventPayload): DriverDetails | undefined {
  if (payload.driverDetails) {
    return payload.driverDetails;
  }

  if (payload.driver) {
    return {
      id: payload.driver.id || payload.driverId,
      name: payload.driver.name,
      driverName: payload.driver.name,
      phone: payload.driver.phone,
      photo: payload.driver.photo,
      rating: payload.driver.rating,
      vehicleClass: payload.driver.vehicleClass,
      vehicleLabel: payload.driver.vehicleLabel,
      vehicleType: payload.driver.vehicleLabel || payload.driver.vehicleClass
    };
  }

  if (payload.driverName || payload.vehicleType || payload.vehiclePlate || payload.rating || payload.photo || payload.driverId) {
    return {
      id: payload.driverId,
      driverName: payload.driverName,
      vehicleType: payload.vehicleType,
      vehiclePlate: payload.vehiclePlate,
      rating: payload.rating,
      photo: payload.photo
    };
  }

  return undefined;
}

function patchOrder(event: string, payload: OrderEventPayload, status?: OrderLifecycleStatus) {
  const id = orderId(payload);
  if (!id) {
    return;
  }
  const paymentTimeoutDeadline = deadlineMs(payload);
  const nextDriverDetails = driverDetails(payload);

  useOrderStore.getState().upsertOrder({
    orderId: id,
    ...(status ? { status } : {}),
    orderCode: payload.orderCode,
    orderType: payload.orderType,
    totalAmount: payload.totalAmount,
    feeBreakdown: payload.feeBreakdown,
    discountAmount: payload.discountAmount,
    ...(paymentTimeoutDeadline ? { paymentTimeoutDeadline } : {}),
    ...(nextDriverDetails ? { driverDetails: nextDriverDetails } : {}),
    cancellationReason: payload.reason || payload.error || payload.message,
    estimatedPrepTime: payload.newEstimatedPrepTime ?? payload.estimatedPrepTime,
    lastEvent: event
  });
}

function register(event: string, handler: (payload: OrderEventPayload) => void) {
  return onReliableSocket<OrderEventPayload>(event, handler);
}

async function refreshWalletBalanceAfterPayment() {
  try {
    const summary = await getWalletSummary();
    useWalletStore.getState().setBalance(summary.currentBalance);
    useWalletStore.getState().refreshTransactions();
  } catch {
    // Order payment success remains authoritative even if wallet sync fails.
  }
}

export function registerOrderSocketEvents() {
  const listeners: RegisteredListener[] = [];

  listeners.push(
    register("order:currentStatus", (payload) => {
      if (payload.orderId) {
        useOrderStore.getState().reconcileCurrentStatus({
          orderId: payload.orderId,
          status: payload.status,
          orderType: payload.orderType,
          orderCode: payload.orderCode
        });
      }
    })
  );

  listeners.push(
    register("order:created", (payload) => {
      patchOrder("order:created", payload, "pending");
      notify("order:created", payload, "Order sent to restaurant");
    }),
    register("order:sentToRestaurant", (payload) => {
      patchOrder("order:sentToRestaurant", payload, "pending");
    }),
    register("order:restaurantAcceptedRequest", (payload) => {
      patchOrder("order:restaurantAcceptedRequest", payload, "restaurant_accepted_request");
      notify("order:restaurantAcceptedRequest", payload, "Order confirmed");
    }),
    register("order:restaurantRejected", (payload) => {
      patchOrder("order:restaurantRejected", payload, "cancelled");
      notify("order:restaurantRejected", payload, "Restaurant rejected order", message(payload, "The restaurant could not accept your order."));
    }),
    register("order:proceedToPayment", (payload) => {
      patchOrder("order:proceedToPayment", payload, "payment_pending");
    })
  );

  listeners.push(
    register("order:deliverySummary", (payload) => {
      const id = orderId(payload);
      if (!id) return;
      useOrderStore.getState().upsertOrder({ orderId: id, deliverySummary: payload, lastEvent: "order:deliverySummary" });
    }),
    register("order:searchProgress", (payload) => {
      const id = orderId(payload);
      if (!id) return;
      useOrderStore.getState().upsertOrder({
        orderId: id,
        searchProgress: {
          round: payload.round,
          totalRounds: payload.totalRounds,
          driversFound: payload.driversFound,
          driversByVehicle: payload.driversByVehicle,
          message: payload.message
        },
        lastEvent: "order:searchProgress"
      });
    }),
    register("order:driverFound", (payload) => {
      const id = orderId(payload);
      if (!id) return;
      const nextDriverDetails = driverDetails(payload);
      useOrderStore.getState().transitionOrder(id, "driver_found", {
        paymentTimeoutDeadline: deadlineMs(payload) ?? Date.now() + 300000,
        ...(nextDriverDetails ? { driverDetails: nextDriverDetails } : {}),
        lastEvent: "order:driverFound"
      });
      notify("order:driverFound", payload, "Driver found", message(payload, "Please complete payment within 5 minutes."));
    }),
    register("order:driverConfirmed", (payload) => {
      const id = orderId(payload);
      if (!id) return;
      const nextDriverDetails = driverDetails(payload);
      useOrderStore.getState().transitionOrder(id, "driver_found", {
        paymentTimeoutDeadline: deadlineMs(payload) ?? Date.now() + 300000,
        ...(nextDriverDetails ? { driverDetails: nextDriverDetails } : {}),
        lastEvent: "order:driverConfirmed"
      });
      notify("order:driverConfirmed", payload, "Driver confirmed", message(payload, "Complete payment within 5 minutes."));
    }),
    register("order:paymentUnlocked", (payload) => {
      const id = orderId(payload);
      if (!id) return;
      const nextDriverDetails = driverDetails(payload);
      useOrderStore.getState().transitionOrder(id, "driver_found", {
        paymentTimeoutDeadline: deadlineMs(payload) ?? Date.now() + 300000,
        ...(nextDriverDetails ? { driverDetails: nextDriverDetails } : {}),
        lastEvent: "order:paymentUnlocked"
      });
      notify("order:paymentUnlocked", payload, "Payment unlocked", message(payload, "Complete payment within 5 minutes."));
    }),
    register("order:driverDetails", (payload) => {
      const id = orderId(payload);
      if (!id) return;
      const nextDriverDetails = driverDetails(payload);
      useOrderStore.getState().upsertOrder({
        orderId: id,
        ...(nextDriverDetails ? { driverDetails: nextDriverDetails } : {}),
        lastEvent: "order:driverDetails"
      });
    }),
    register("order:driverNotFound", (payload) => {
      const id = orderId(payload);
      if (!id) return;
      useOrderStore.getState().upsertOrder({
        orderId: id,
        status: "cancelled",
        cancellationReason: message(payload, "No drivers available. Try increasing your tip."),
        searchProgress: undefined,
        lastEvent: "order:driverNotFound"
      });
      notify("order:driverNotFound", payload, "No drivers available", message(payload, "No drivers available. Try increasing your tip."));
    }),
    register("order:driverSearchRestarted", (payload) => {
      const id = orderId(payload);
      if (!id) return;
      useOrderStore.getState().upsertOrder({
        orderId: id,
        status: "restaurant_accepted_request",
        ...(typeof payload.newTipAmount === "number" || typeof payload.tipAmount === "number"
          ? {
              feeBreakdown: {
                ...useOrderStore.getState().ordersById[id]?.feeBreakdown,
                tipAmount: payload.newTipAmount ?? payload.tipAmount
              }
            }
          : {}),
        searchProgress: undefined,
        cancellationReason: undefined,
        lastEvent: "order:driverSearchRestarted"
      });
      notify("order:driverSearchRestarted", payload, "Driver search restarted");
    })
  );

  listeners.push(
    register("order:awaitingUserPayment", (payload) => {
      patchOrder("order:awaitingUserPayment", payload, "payment_pending");
      notify("order:awaitingUserPayment", payload, "Payment required", message(payload, "Complete payment within 5 minutes."));
    }),
    register("payment:chapaCheckout", (payload) => {
      const id = orderId(payload);
      if (id) {
        useOrderStore.getState().upsertOrder({
          orderId: id,
          status: "payment_pending",
          feeBreakdown: payload.breakdown,
          totalAmount: payload.totalAmount,
          lastEvent: "payment:chapaCheckout"
        });
      }
      if (typeof payload.checkoutUrl === "string") {
        usePaymentStore.getState().openCheckout(payload.checkoutUrl, id);
        void openPaymentUrl(payload.checkoutUrl);
      }
    }),
    register("order:paymentComplete", (payload) => {
      void closePaymentBrowser();
      patchOrder("order:paymentComplete", payload, "cooking");
      void refreshWalletBalanceAfterPayment();
      notify("order:paymentComplete", payload, "Payment confirmed", typeof payload.couponSaving === "number" ? `You saved ETB ${payload.couponSaving}.` : undefined);
    }),
    register("order:paymentFailed", (payload) => {
      void closePaymentBrowser();
      patchOrder("order:paymentFailed", payload, "payment_failed");
      notify("order:paymentFailed", payload, "Payment failed", message(payload, "Please try again."));
    }),
    register("order:paymentTimeout", (payload) => {
      void closePaymentBrowser();
      patchOrder("order:paymentTimeout", payload, "cancelled");
      notify("order:paymentTimeout", payload, "Payment window expired", "Your order has been cancelled.");
    })
  );

  listeners.push(
    register("order:cookingStarted", (payload) => patchOrder("order:cookingStarted", payload, "cooking")),
    register("order:deliveryHandoffCode", (payload) => {
      const id = orderId(payload);
      if (!id) return;
      useOrderStore.getState().upsertOrder({
        orderId: id,
        deliveryHandoffCode: payload.deliveryHandoffCode || payload.deliveryVerificationCode,
        lastEvent: "order:deliveryHandoffCode"
      });
    }),
    register("order:takeawayPickupCode", (payload) => {
      const id = orderId(payload);
      if (!id) return;
      useOrderStore.getState().upsertOrder({
        orderId: id,
        takeawayPickupCode: payload.takeawayPickupCode || payload.pickupCode,
        lastEvent: "order:takeawayPickupCode"
      });
    }),
    register("order:preparationDone", (payload) => {
      patchOrder("order:preparationDone", payload, "ready_for_pickup");
      notify("order:preparationDone", payload, "Food is ready");
    }),
    register("order:foodReady", (payload) => {
      patchOrder("order:foodReady", payload, "ready_for_pickup");
      notify("order:foodReady", payload, "Food is ready");
    }),
    register("order:prepTimeUpdated", (payload) => patchOrder("order:prepTimeUpdated", payload))
  );

  listeners.push(
    register("tracking:started", (payload) => {
      const id = orderId(payload);
      if (id) {
        joinTracking(id);
      }
    }),
    register("order:pickedUp", (payload) => {
      patchOrder("order:pickedUp", payload, "picked_up");
      notify("order:pickedUp", payload, "Order picked up");
    }),
    register("order:driverPickedUp", (payload) => {
      patchOrder("order:driverPickedUp", payload, "picked_up");
      notify("order:driverPickedUp", payload, "Order picked up");
    }),
    register("order:delivered", (payload) => {
      patchOrder("order:delivered", payload, "delivered");
      notify("order:delivered", payload, "Order delivered");
    }),
    register("order:completed", (payload) => patchOrder("order:completed", payload, "completed")),
    register("order:customerHandoffVerified", (payload) => patchOrder("order:customerHandoffVerified", payload, "completed")),
    register("order:ratingPrompt", (payload) => {
      const id = orderId(payload);
      if (id) {
        useOrderStore.getState().setRatingPrompt(id);
      }
      notify("order:ratingPrompt", payload, "Rate your order");
    }),
    register("order:ratingSubmitted", (payload) => {
      patchOrder("order:ratingSubmitted", payload, "completed");
      if (payload.orderId) {
        useOrderStore.getState().clearTerminalActiveOrder(payload.orderId);
      }
      if (!isViewingOrderStatus(orderId(payload))) {
        toast.success("Thanks for your feedback!");
      }
    }),
    register("order:cancelled", (payload) => {
      patchOrder("order:cancelled", payload, "cancelled");
      notify("order:cancelled", payload, "Order cancelled", message(payload, "Your order was cancelled."));
    }),
    register("order:releasedDriver", (payload) => {
      const id = orderId(payload);
      if (!id) return;
      useOrderStore.getState().upsertOrder({ orderId: id, driverDetails: undefined, lastEvent: "order:releasedDriver" });
    }),
    register("order:issueReceived", (payload) => notify("order:issueReceived", payload, "Issue reported")),
    register("order:partialRefundInitiated", (payload) => notify("order:partialRefundInitiated", payload, "Refund request submitted"))
  );

  return () => {
    listeners.forEach((teardown) => teardown());
  };
}
