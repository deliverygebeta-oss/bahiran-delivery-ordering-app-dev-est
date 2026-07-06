<<<<<<< HEAD
You are building the user-facing frontend for Bahiran Delivery, an Ethiopian food delivery app.
The UI shell already exists (built with Splash). Your job is to wire up all real-time ordering
logic using Socket.IO, implement the full order state machine, and connect every screen to the
correct socket events. Do not redesign any screens — only add logic, state, and socket wiring.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
TECH CONSTRAINTS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- Socket.IO client (same base URL as REST API: http://app.bahirandelivery.com)
- Auth via JWT: pass as query string ?token=<accessToken> OR header Authorization: Bearer <token>
- State management: your choice (Zustand preferred), but the order state machine must be explicit
- Map: whatever SDK is already in the project for live driver tracking
- Currency: all amounts are in ETB (Ethiopian Birr)
- Payment: Chapa hosted checkout (open in WebView or browser tab)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SOCKET SERVICE — BUILD THIS FIRST
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Create a singleton socket service (socketService.ts or similar) that:

1. Connects with JWT auth:
   io('http://app.bahirandelivery.com', { auth: { token: getAccessToken() } })

2. Handles auth errors on connect_error:
   - code === 'TOKEN_EXPIRED'  → call POST /api/auth/refresh, reconnect with new token
   - code === 'AUTH_INVALID'   → redirect to login, do not retry
   - code === 'AUTH_REQUIRED'  → redirect to login, do not retry

3. On every 'connect' event (including reconnects):
   - Emit order:rejoinMultiple with { orderIds: <all active order IDs from local state> }
   - If currently mid-delivery, emit tracking:join with the active orderId

4. After processing any socket event that includes an nqId field:
   - Emit nq:ack with { nqId } to remove it from the server's notification queue
   - If you skip this, the server replays the event on every reconnect forever

5. Expose typed emit and on/off wrappers used by the rest of the app

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ORDER STATE MACHINE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Implement a strict state machine. Every socket event must trigger a state transition.
Never drive UI directly from raw socket events.

Valid states:
  idle
  pending
  restaurant_accepted_request
  driver_found
  payment_pending
  payment_failed          ← retryable, NOT terminal
  cooking
  ready_for_pickup
  picked_up
  delivered
  completed
  cancelled               ← terminal

Delivery order transitions:
  idle                        → pending                    (user emits order:place)
  pending                     → restaurant_accepted_request (recv order:restaurantAcceptedRequest)
  pending                     → cancelled                  (recv order:restaurantRejected OR order:cancelled)
  restaurant_accepted_request → driver_found               (recv order:driverFound)
  restaurant_accepted_request → cancelled                  (recv order:cancelled or no driver after 4 waves)
  driver_found                → payment_pending            (user emits payment:initiate)
  payment_pending             → payment_failed             (recv order:paymentFailed) ← retryable
  payment_failed              → payment_pending            (user retries payment:initiate)
  payment_pending             → cooking                    (recv order:paymentComplete)
  driver_found                → cancelled                  (recv order:paymentTimeout) ← NOT retryable
  cooking                     → ready_for_pickup           (recv order:preparationDone)
  ready_for_pickup            → picked_up                  (recv order:pickedUp)
  picked_up                   → delivered                  (recv order:delivered)
  delivered                   → completed                  (recv order:ratingSubmitted)

Takeaway / Dine-in transitions (no driver states):
  idle                        → pending                    (order:place)
  pending                     → restaurant_accepted_request (order:restaurantAcceptedRequest)
  restaurant_accepted_request → payment_pending            (recv order:proceedToPayment)
  payment_pending             → cooking                    (recv order:paymentComplete)
  cooking                     → ready_for_pickup           (recv order:preparationDone)
  ready_for_pickup            → completed                  (recv order:customerHandoffVerified OR order:completed)

State that must be persisted in the order object alongside status:
  orderId, orderCode, orderType, totalAmount, feeBreakdown,
  driverDetails (delivery only), deliveryHandoffCode (delivery — shown to driver at door),
  takeawayPickupCode (takeaway/dine-in — shown at counter),
  estimatedPrepTime, paymentTimeoutDeadline (Unix ms, for countdown display)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SOCKET EVENTS — COMPLETE USER-SIDE REFERENCE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Format: DIRECTION  event:name  →  what to do

── ORDER PLACEMENT ──────────────────────────────────────────

EMIT  order:place
  Payload:
    restaurantId        string   required
    items               array    required — [{ menuItemId, name, price, quantity }]
    orderType           string   required — "delivery" | "takeaway" | "dine_in"
    deliveryAddress     object   required if delivery — { address: string, location: { lat, lng } }
    tableNumber         string   required if dine_in
    tipAmount           number   optional, default 0
    preferredVehicleClass string optional — "motor" | "bicycle" | "car"
    couponCode          string   optional

RECV  order:created
  Save: orderId, orderCode, orderType, totalAmount, feeBreakdown, discountAmount
  feeBreakdown shape: { foodTotal, deliveryFee, serviceFee, packagingFee,
                        vatAmount, tipAmount, distanceKm, vehicleClass }
  → Transition to: pending

RECV  order:sentToRestaurant
  → Show: "waiting for restaurant to confirm" with a 2-minute countdown timer
  → If countdown hits 0 with no response, order will auto-cancel via order:restaurantRejected

── RESTAURANT RESPONSE ──────────────────────────────────────

RECV  order:restaurantAcceptedRequest
  → Transition to: restaurant_accepted_request
  → Show: "Order confirmed!"
  → (Delivery) driver search begins automatically on server side

RECV  order:restaurantRejected
  → Transition to: cancelled
  → Show rejection reason from event payload
  → Offer user option to reorder

RECV  order:proceedToPayment        (takeaway / dine_in only)
  → Transition to: payment_pending
  → Prompt user to pay immediately — no driver step for these order types

── DRIVER SEARCH (DELIVERY ONLY) ────────────────────────────

RECV  order:deliverySummary
  Save: deliveryFee, tipAmount, preferredVehicleClass, searchScopeMode
  → Show: delivery config summary while search runs

RECV  order:searchProgress
  Fields: round (1-4), totalRounds (4), driversFound, driversByVehicle, message
  → Show live progress: "Wave {round} of 4 — {driversFound} drivers notified"
  → Update progress indicator each wave (server runs up to 4 waves × 30s = max 2 min)

RECV  order:driverFound
  → Transition to: driver_found
  → Show: "Driver found! Please complete payment"
  → Start 5-minute payment countdown immediately (save deadline = Date.now() + 300000)

RECV  order:driverDetails
  Fields: driverName, vehicleType, vehiclePlate, rating, photo (optional)
  → Save driverDetails to order state
  → Show driver card with name, vehicle, rating

RECV  order:driverNotFound
  Fields: suggestTipIncrease (true), message
  → Show: "No drivers available" with tip increase prompt
  → Render tip increase input and a "Search again" button

EMIT  order:increaseTip
  Payload: { orderId, newTipAmount: number }
  → After emit, show "Searching again..." and resume showing order:searchProgress

RECV  order:driverSearchRestarted
  → Show: "Search restarted with new tip"

── PAYMENT ──────────────────────────────────────────────────

EMIT  payment:initiate
  Payload: { orderId }
  → Triggers Chapa checkout

RECV  payment:chapaCheckout
  Fields: checkoutUrl, txRef, totalAmount, breakdown
  breakdown shape: { food, vat, service, packaging, delivery, tip, discount, couponCode, total }
  → Open checkoutUrl in WebView or browser tab
  → Show fee breakdown before redirecting so user sees what they're paying

EMIT  payment:verify
  Payload: { orderId }
  → Emit this after user returns from the Chapa page (on WebView close or returnUrl landing)
  → Always emit this on return — let server determine if payment succeeded

RECV  order:paymentComplete
  Fields: couponSaving (if discount > 0)
  → Transition to: cooking
  → Show: "Payment confirmed!" + savings message if couponSaving > 0

RECV  order:cookingStarted
  → Show: "Restaurant is preparing your order"
  → Show estimatedPrepTime if available

RECV  order:deliveryHandoffCode   (delivery only)
  → Save to order state — this is the 6-digit code the user shows the driver at their door
  → Display it clearly during picked_up phase

RECV  order:takeawayPickupCode    (takeaway / dine_in)
  → Save to order state — this is the 6-digit code shown at the restaurant counter
  → Display it prominently once order is ready_for_pickup

EMIT  payment:failed
  Payload: { orderId, error: string }
  → Emit this if user closes the Chapa WebView/tab without completing payment
  → Transition to: payment_failed (retryable — show "Try again" button)

RECV  order:paymentFailed
  → Transition to: payment_failed
  → Show retry button — user can call payment:initiate again
  ⚠️  This is NOT the same as order:paymentTimeout

RECV  order:paymentTimeout
  → Transition to: cancelled (TERMINAL — cannot retry)
  → Show: "Payment window expired. Your order has been cancelled."
  ⚠️  Do NOT show a retry button here — the order is gone

── COOKING & READY ──────────────────────────────────────────

RECV  order:preparationDone
  → Transition to: ready_for_pickup
  → (Delivery) Show: "Food is ready — driver is coming to collect it"
  → (Takeaway) Show: "Your order is ready — come pick it up!" + show takeawayPickupCode
  → Consider triggering a push notification here

RECV  order:prepTimeUpdated
  Fields: newEstimatedPrepTime (minutes)
  → Update prep time display without changing state

── LIVE TRACKING (DELIVERY ONLY) ────────────────────────────

RECV  tracking:started
  → Driver is heading to restaurant
  → Activate map view
  → Emit tracking:join to start receiving GPS updates

EMIT  tracking:join
  Payload: { orderId }
  → Join tracking room
  → Response includes currentLocation { lat, lng, heading, speed, updatedAt } and isStale flag
  → If isStale is true, show "Last known location" label on map pin

RECV  tracking:locationUpdate
  Fields: lat, lng, heading, speed, driverId, updatedAt
  → Update driver pin on map (fires every ~4 seconds)
  → Smooth the pin movement — do not jump abruptly

RECV  tracking:locationStale
  → Show a "Signal weak" indicator on the map
  → Keep last known pin visible

RECV  tracking:driverUnreachable
  → Show "Driver is unreachable" warning on map

RECV  tracking:driverDisconnected
  → Show "Driver disconnected" warning
  → Keep UI active — driver may reconnect

EMIT  tracking:leave
  Payload: { orderId }
  → Emit when user leaves the tracking screen

── PICKUP & DELIVERY ────────────────────────────────────────

RECV  order:pickedUp
  → Transition to: picked_up
  → Show: "Driver has your food and is on the way!"
  → Display deliveryHandoffCode prominently — driver will ask for this at the door

RECV  order:customerHandoffVerified
  → Driver verified the handoff code — delivery confirmed on driver side

RECV  order:delivered
  → Transition to: delivered
  → Show: delivery confirmed screen

── COMPLETION & RATING ──────────────────────────────────────

RECV  order:completed         (takeaway / dine_in)
  → Transition to: completed

RECV  order:ratingPrompt
  → Show rating modal
  → Delivery: rate both restaurant (1–5) and driver (1–5)
  → Takeaway / Dine-in: rate restaurant only

EMIT  order:submitRating
  Payload: { orderId, restaurantRating: number, driverRating?: number, comment?: string }

RECV  order:ratingSubmitted
  → Show: "Thanks for your feedback!"
  → Transition to: completed
  → Clear active order from state

── CANCELLATION ─────────────────────────────────────────────

EMIT  order:cancel
  Payload: { orderId }
  → Only available in states: pending, restaurant_accepted_request
  → Disabled / hidden in all other states (especially after payment)

RECV  order:cancelled
  → Transition to: cancelled
  → Determine cause from context:
      - Before restaurant response → "Restaurant didn't respond"
      - After restaurant rejected → show rejection reason
      - After driver search failed → "No drivers available"
      - After restaurant cancelled (post-payment) → "Restaurant cancelled — refund processing"
      - After payment timeout → "Payment window expired"
  → Show appropriate message + option to reorder

── ISSUE REPORTING ──────────────────────────────────────────

EMIT  order:reportIssue
  Payload: { orderId, issue: string, requestRefund?: boolean }
  → Available after order reaches cooking state

RECV  order:issueReceived
  → Show: "Issue reported"

RECV  order:partialRefundInitiated
  → Show: "Refund request submitted"

── CONNECTION ───────────────────────────────────────────────

RECV  order:currentStatus   (after rejoin on reconnect)
  Fields: orderId, status, orderType, orderCode
  → Patch local order state to match server status
  → Re-render current screen based on reconciled status

EMIT  nq:ack
  Payload: { nqId }
  → Send after processing any event that contains an nqId field
  → Critical: prevents event replay on reconnect

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
UI SCREENS & WHAT EACH ONE NEEDS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Wire the existing Splash screens to these states:

ORDER SCREEN (idle → pending)
  - Build and submit order:place payload from cart
  - Show order type selector (delivery / takeaway / dine_in)
  - For delivery: capture delivery address + location {lat,lng}
  - For dine_in: capture tableNumber
  - Optional: coupon code input, tip slider, vehicle class selector

WAITING FOR RESTAURANT (pending)
  - Show 2-minute countdown timer
  - Show "Cancel order" button (only available here and in restaurant_accepted_request)
  - On order:restaurantRejected → navigate to cancelled screen

DRIVER SEARCH (restaurant_accepted_request — delivery only)
  - Show wave progress: "Wave N of 4"
  - Animate a search radius expanding on a small map if possible
  - If order:driverNotFound fires → show tip increase UI inline

PAYMENT SCREEN (driver_found / payment_pending)
  - Show driver card (photo, name, vehicle, rating)
  - Show full fee breakdown from feeBreakdown:
      Food total, Delivery fee, Service fee, Packaging fee, VAT (15%),
      Tip, Discount (if coupon applied), Total
  - Show 5-minute countdown (deadline = Date.now() + 300000 when driver_found fires)
  - "Pay now" button → emit payment:initiate → open checkoutUrl in WebView
  - On WebView close → emit payment:verify
  - On payment:failed → show "Payment failed. Try again" + retry button
  - On paymentTimeout → navigate to cancelled, no retry

COOKING SCREEN (cooking)
  - Show estimatedPrepTime countdown
  - Update if order:prepTimeUpdated arrives
  - For delivery: show driver details again
  - For takeaway: show takeawayPickupCode prominently (user will need this at counter)

TRACKING SCREEN (ready_for_pickup → picked_up — delivery only)
  - Full-screen map with driver pin
  - Pin updates every ~4s from tracking:locationUpdate
  - Smooth pin movement (animate between coordinates)
  - Show driver name and ETA if calculable
  - Show signal status: normal / "Signal weak" / "Driver unreachable"
  - Show deliveryHandoffCode in a card at the bottom — "Show this to your driver"

DELIVERY CONFIRMED (delivered)
  - "Your order has arrived!"
  - Transition to rating prompt

PICKUP READY (ready_for_pickup — takeaway / dine_in)
  - Show takeawayPickupCode very large — user shows phone at counter
  - Show "Your order is ready!" notification banner

RATING SCREEN (delivered / completed)
  - Star rating for restaurant (1–5)
  - Star rating for driver (1–5, delivery only)
  - Optional comment text input
  - Submit → emit order:submitRating

CANCELLED SCREEN
  - Context-aware message (see cancellation section above)
  - "Reorder" button → pre-fill cart with same items

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CRITICAL RULES — READ BEFORE WRITING ANY CODE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
1. NEVER trust client prices. totalAmount and all fees come from the server response to
   order:place. Never calculate or display client-computed totals.

2. ALWAYS rejoin order rooms on reconnect. Wire this to Socket.IO's 'connect' event,
   not 'reconnect'. emit order:rejoinMultiple every single time connect fires.

3. ALWAYS emit nq:ack after processing any event with an nqId. Check every event handler.

4. DISTINGUISH payment:failed vs order:paymentTimeout:
   - payment:failed  → retryable, show "Try again"
   - paymentTimeout  → terminal, show cancellation, no retry button

5. DISTINGUISH order:cancel (user action, pre-payment only) vs order:cancelled (broadcast,
   can arrive from restaurant or timeout). Handle both.

6. The deliveryHandoffCode (delivery) and takeawayPickupCode (takeaway/dine_in) arrive at
   different times and mean different things:
   - deliveryHandoffCode → arrives with order:paymentComplete → shown during picked_up phase to driver
   - takeawayPickupCode  → arrives with order:paymentComplete → shown at counter when ready

7. payment_failed is NOT a state to stay on — always show the retry path clearly.

8. Track driver GPS only while in a tracking room. Leave the room (tracking:leave) when
   navigating away from the map screen to avoid unnecessary battery drain.

9. The 5-minute payment timer is server-enforced. Your UI countdown is cosmetic only —
   do not cancel the order client-side when it reaches 0. Wait for order:paymentTimeout.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FILE STRUCTURE SUGGESTION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
src/
  services/
    socket.ts          ← singleton socket service, auth, reconnect logic
    orderSocket.ts     ← all order-related emit/on wrappers
    trackingSocket.ts  ← tracking:join/leave/locationUpdate wrappers
    paymentSocket.ts   ← payment:initiate/verify/failed wrappers
  store/
    orderStore.ts      ← order state machine + all order state
    socketStore.ts     ← connection status
  hooks/
    useOrderSocket.ts  ← subscribes to events, drives state machine
    useTracking.ts     ← manages tracking room lifecycle
  screens/             ← existing Splash screens, just wired up

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
IMAGES PROVIDED
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
I am attaching screenshots of every screen. Use them only as visual reference for:
- Which UI elements already exist on each screen
- Where to render dynamic data (order status, countdown, codes, driver card, fee breakdown)
- What to show/hide per state

Do not change layouts, colors, or fonts. Only inject data and add logic.

Start with socket.ts and orderStore.ts. Once those are solid, wire screens one at a time
starting with the order placement → waiting → payment flow.
=======

>>>>>>> aa67409aa323766ad9a6090a7e9066562631f0de
