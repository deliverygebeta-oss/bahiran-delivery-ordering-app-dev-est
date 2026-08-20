# Wallet Top-Up Workflow

This PWA implements wallet add-money for customer accounts using Stripe Payment Element and the existing authenticated wallet REST API.

## Configuration

The frontend resolves the Stripe publishable key in this order:

1. `document.documentElement.dataset.stripePk`
2. `import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY`

If no publishable key is available, the app does not initialize Stripe and the Add Money flow is unavailable.

## User Flow

1. The authenticated user opens `/wallet`.
2. The page loads the authoritative wallet balance from `GET /api/wallet/summary`.
3. The user taps Add Money and enters a USD amount between `$1` and `$500`.
4. The app creates a deposit intent with `POST /api/wallet/deposit/intent` and sends `{ "amountUsd": value }`.
5. The backend returns a PaymentIntent `clientSecret`, a `paymentIntentId`, and display-only FX estimate fields.
6. The app mounts Stripe Payment Element with the returned `clientSecret`.
7. The user confirms payment through Stripe.

## Credit Confirmation

Stripe success is not treated as wallet credit.

When Stripe reports `paymentIntent.status === "succeeded"`, the UI moves to:

`Payment received — crediting your wallet...`

The wallet balance changes only after one of these backend confirmations:

1. Socket event `wallet:depositConfirmed` with `newBalance`
2. Status polling response from `GET /api/wallet/deposit/status/:paymentIntentId` where `credited === true`

If Stripe succeeds but the backend status returns `credited === false`, the UI keeps the payment in a processing/crediting state. This is expected while the webhook finishes.

## Polling Fallback

After Stripe succeeds or after a redirect return, the frontend polls:

`GET /api/wallet/deposit/status/:paymentIntentId`

The polling helper tries 5 times with a 1500 ms delay between attempts. If none of the attempts return `credited === true`, the app does not mark the deposit failed. It tells the user the payment is still processing and waits for the socket event or a later refresh.

## Redirect Returns

Stripe redirect returns may include:

- `payment_intent`
- `payment_intent_client_secret`
- `redirect_status`

The global `PaymentReturnHandler` detects `payment_intent`, starts backend status polling, and removes Stripe query parameters from the visible URL with `history.replaceState`.

## Socket Events

Wallet socket listeners are registered globally while the user is authenticated:

- `wallet:depositConfirmed`: updates balance, marks deposit credited, refreshes wallet activity, and shows success.
- `wallet:depositFailed`: marks the deposit failed and shows the backend-safe message.
- `wallet:depositReversed`: updates balance immediately, refreshes wallet activity, and notifies the user.

`wallet:depositReversed` is global because reversals can arrive long after the Add Money sheet is closed.

## Transaction History

The wallet page loads activity from:

`GET /api/wallet/transactions?page=1&limit=30`

The UI displays only fields the frontend can safely infer: id, trigger, amount, date, description, and message. Deposits use `trigger = "deposit"` and reversals use `trigger = "deposit_reversal"`.

## Security Rules

- No Stripe secret key is exposed.
- No webhook secret is exposed.
- Card details stay inside Stripe Payment Element.
- PaymentIntent `clientSecret` is not persisted to local storage.
- Wallet credit is never calculated client-side.
- Wallet balance is never credited from Stripe client success.
