import { expect, test } from "bun:test";
import { getOrderProgressStage, orderProgressSteps } from "../src/lib/orderProgress";
import { createOrderNotificationGate, orderNotificationRule } from "../src/services/orderNotificationPolicy";

test("delivery timeline groups intermediate statuses into four milestones", () => {
  expect(orderProgressSteps.map((step) => step.label)).toEqual(["Order placed", "Looking for driver", "Preparing", "Completed"]);
  expect(getOrderProgressStage("pending", true)).toBe("placed");
  expect(getOrderProgressStage("pending", true, true)).toBe("searching");
  for (const status of ["restaurant_accepted_request", "driver_found", "payment_pending", "payment_failed"] as const) {
    expect(getOrderProgressStage(status, true)).toBe("searching");
    expect(getOrderProgressStage(status, false)).toBe("placed");
  }
  for (const status of ["cooking", "ready_for_pickup", "picked_up"] as const) {
    expect(getOrderProgressStage(status, true)).toBe("preparing");
  }
  expect(getOrderProgressStage("delivered", true)).toBe("completed");
  expect(getOrderProgressStage("completed", false)).toBe("completed");
  expect(getOrderProgressStage("cancelled", true)).toBeNull();
  expect(getOrderProgressStage("idle", false)).toBeNull();
});

test("normal delivery emits four milestones plus one actionable payment alert", () => {
  const gate = createOrderNotificationGate();
  const events = ["created", "restaurantAcceptedRequest", "driverFound", "driverConfirmed", "paymentUnlocked", "awaitingUserPayment", "paymentComplete", "cookingStarted", "preparationDone", "foodReady", "pickedUp", "driverPickedUp", "delivered", "completed", "customerHandoffVerified", "ratingPrompt"];
  const announced = events.flatMap((event) => {
    const rule = orderNotificationRule(`order:${event}`, "delivery");
    return rule && gate("order-1", rule, "in-app", 100) ? [rule.key] : [];
  });
  expect(announced).toEqual(["placed", "searching", "payment-required", "preparing", "completed"]);
});

test("takeaway keeps pickup alerts and omits driver search", () => {
  expect(orderNotificationRule("order:restaurantAcceptedRequest", "takeaway")).toBeNull();
  expect(orderNotificationRule("order:foodReady", "takeaway")?.title).toBe("Ready for pickup");
  expect(orderNotificationRule("order:foodReady", "delivery")).toBeNull();
});

test("native duplicates are suppressed independently of inbox updates and other orders", () => {
  const gate = createOrderNotificationGate();
  const rule = orderNotificationRule("order:paymentComplete")!;
  expect(gate("one", rule, "native", 0)).toBe(true);
  expect(gate("one", rule, "in-app", 1)).toBe(true);
  expect(gate("one", orderNotificationRule("order:cookingStarted")!, "native", 2)).toBe(false);
  expect(gate("two", rule, "native", 2)).toBe(true);
});

test("failures remain actionable, including after another payment attempt", () => {
  const gate = createOrderNotificationGate();
  for (const event of ["order:paymentFailed", "order:cancelled", "order:driverNotFound", "order:paymentTimeout", "order:partialRefundInitiated"]) {
    const rule = orderNotificationRule(event)!;
    expect(rule).not.toBeNull();
    expect(gate("one", rule, "in-app", 0)).toBe(true);
    expect(gate("one", rule, "in-app", 1)).toBe(false);
    expect(gate("one", rule, "in-app", 11000)).toBe(true);
  }
});
