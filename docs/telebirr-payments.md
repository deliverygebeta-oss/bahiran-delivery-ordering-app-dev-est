# Telebirr customer payment integration

Update: the supplied UAT AAR is now integrated into debug Android builds. See
[the native UAT handoff](telebirr-native-uat.md) for the plugin, APK and device-test prerequisites.

Implemented against the supplied `TELEBIRR_PWA_INTEGRATION.md`, with the accompanying
`TELEBIRR_FRONTEND_GUIDE.md` used to check the native contract. The React application
does not use the legacy vanilla-JavaScript directory layout.

## Behavior

- `payment:methods` controls whether **Pay with Telebirr** is visible. Opening the
  payment card or receiving `payment:checkout` never initiates Telebirr.
- Delivery requires `driver_found` or a backend payment state. Restaurant acceptance
  unlocks takeaway/dine-in, not delivery. Only server-provided deadlines are displayed.
- A browser click opens a blank tab synchronously, then posts `{}` using authenticated
  Axios. A valid HTTPS checkout URL and `X-Payment-Tx-Ref` are required. The signed
  URL is passed unchanged. Blocked popups use same-tab navigation.
- The client never supplies an amount, title, currency, or merchant credentials.
- JSON errors retain the backend message. Already-paid HTTP responses refresh the order
  without opening checkout. SDK success and redirect status never mark an order paid.
- Verification uses the Socket.IO acknowledgement. Successful acknowledgements refresh
  the order; authoritative payment/cooking events update the order. Pending/network
  results retain recovery data. Manual checks omit `txRef`; redirects/recovery include it.
  An explicitly stale reference is removed and retried once without the reference.
- `order:latePaymentRefund` shows the server message through the existing notification
  system. Reliable notification acknowledgements remain in place. A refund without a
  transaction reference does not clear a potentially newer pending attempt.

## Recovery and concurrency

`bahiran_chapa_pending` stores `{orderId, txRef, method: "telebirr", at}` before checkout
navigation or SDK invocation. Existing `bahiran-payment-checkout` state is preserved.
Recovery runs on boot, authentication/token changes, socket reconnection, visibility,
network restoration, and native foreground events. It waits a bounded eight seconds
for socket connectivity, with one recovery/verification flight and no polling loop.

Only one unresolved Telebirr payment is allowed per browser profile. New Telebirr,
default-provider, and wallet order payments are blocked while that entry exists.
The card links to the pending order if it belongs to another order. Matching order/reference
checks prevent a late verification from clearing another attempt. Persistence failure
stops navigation. Malformed or older-than-30-minute entries are discarded; revisiting
the same return URL does not extend their original retention period.

Confirmed payments, explicit SDK cancellation, invalid/stale references and manual
sign-out clear recovery data. Involuntary session expiry preserves it. Closing checkout
does not send `payment:failed`. Failed, timed-out or cancelled orders retain unresolved
recovery data until authoritative settlement, invalidation or expiry, allowing late-payment
reconciliation. This follows the PWA guide's restrictive clearing rules; the secondary
frontend guide's timeout checklist is less conservative.

HTTP, session initialization, order sockets and voice sockets share one refresh operation.
A 401 retries its original request once. Refresh network/429/5xx failures make at most
three attempts and retain the session. Definitive 401/403 refresh rejection expires it.
`session:reauthRequired` refreshes and reconnects through the existing handshake, rejoining
orders. `session:expired` preserves pending recovery while signing out.

## Existing providers

Chapa's explicit initiation and `payment:chapaCheckout` navigation remain supported.
The generic `payment:checkout` event opens payment choices rather than navigating to
the server's pre-initiated default checkout. Delayed Chapa events cannot overwrite an
active Telebirr attempt. Wallet payment calls and balance refresh remain in place.
Stripe wallet components, PaymentIntent polling and its return branch are unchanged.
Automated mocks cover Chapa/wallet contracts; live provider regression testing is required.

## Backend and native release gates

**Return origin is unverified.** This repository contains no Telebirr backend configuration.
The guide defines `{PUBLIC_BASE}/pwa/user`, while this frontend is hosted at
`https://gbt.bahirandelivery.com/`. The guide lists separate API hosts; do not assume
their `/pwa/user` serves this React app. Have the backend owner inspect the actual signed
checkout redirect configuration and configure/proxy the return to the hosted React origin.
The new `/pwa/user` route only works once the request reaches this app. The existing
Nginx fallback supports direct SPA routes. No backend setting has been changed.

Verify CORS exposes `X-Payment-Tx-Ref` to the PWA origin, both endpoints accept bearer
authentication, acknowledgements use the documented shape, socket rooms enforce ownership,
and webhook verification is configured. No live transaction or backend integration test
was performed. Localhost may receive no redirect; use manual verification there.

The PWA-side `TelebirrPay` adapter is implemented and mocked. Native completion requires:

1. Ethio Telecom's UAT/production AAR supplied separately and matched to the corresponding
   Telebirr app/environment; never ship the UAT AAR in a production build.
2. A real registered `TelebirrPay` Capacitor plugin implementing
   `pay({appId, shortCode, receiveCode}) -> {code, message}` and returning all outcomes.
3. Android package visibility, vendor manifest/service entries and Proguard rules per
   the vendor/native guide. Existing `singleTask`, package ID and signing are unchanged.
4. Device testing of cancellation, SDK errors, nonnegative results and -10/-11 fallback.

`server.allowNavigation` no longer contains `*`. The hosted PWA and existing Chapa
domains retain WebView navigation. Unknown payment hosts open externally, without granting
them the native bridge. No Telebirr hostname is guessed. The manifest has no HTTPS App Link
filter: an external checkout may return to the browser, not directly to the native app.
Reopening Bahiran resumes verification. Automatic native return needs verified App Links
and domain association configured separately. Test existing Chapa and Stripe on a device
before distributing a shell with the navigation change. Hosted PWA origin and
`com.bahirandelivery.app` remain unchanged.

## Validation

- `npm test`: 71 passing tests, including 30 new API, storage, UI, native-outcome,
  Socket.IO and authentication tests. Suites run in separate Bun processes because
  existing module mocks otherwise leak between suites. No real payments are made.
- Production and Capacitor-mode Vite/TypeScript builds were exercised; no APK signing,
  native SDK compilation or device payment testing is implied by the Capacitor-mode build.
- Standalone TypeScript check of `capacitor.config.ts` passes after removing obsolete
  `bundledWebRuntime`.
- ESLint's missing TypeScript parser was added. All changed TypeScript files pass.
  Whole-repository lint still reports 71 pre-existing unused-declaration errors and 7 hook warnings
  in unrelated components; those have not been suppressed or broadly rewritten.
- Bun prints a sandbox `EPERM` diagnostic for the parent user directory even when suites
  finish with zero failures and exit 0. Build warnings include existing chunk size and
  stale Browserslist data.
- npm dependency installation required `--legacy-peer-deps` because the existing
  Capacitor 7 core / push-notifications 8 peer mismatch predates this change. Native
  dependency alignment remains a separate prerequisite for a clean Android installation.

## UAT and deployment

1. Use a UAT backend/merchant and customer account. Confirm return origin, CORS, webhook,
   Socket.IO ownership and server availability before enabling the method.
2. Test all payable order types, disabled Telebirr, popup allowed/blocked, double taps,
   already paid, and every documented HTTP error. Confirm request bodies are `{}`.
3. Complete a UAT payment; confirm success comes from a backend event/ack. Test delayed
   webhook, manual verification, redirect with pending status, invalid/stale references,
   timeout and late/duplicate refund. Check unrelated return query/hash state survives.
4. Reload/background/kill the PWA or WebView during checkout. Test offline return,
   15-minute token expiry, 401 refresh rejection, sign-in recovery and manual sign-out.
5. Regression-test Chapa, wallet and Stripe with their test environments. On Android,
   check external checkout plus manually reopening Bahiran; test native SDK only after
   the real plugin/assets are supplied.
6. Run `npm test`, changed-file lint, `npm run build`, and `npm run build:android`.
   Build the production PWA with the intended `VITE_API_BASE_URL` and publish `dist/`
   through the existing hosting pipeline, preserving SPA rewrites and service-worker
   updates. The Dockerfile has its own API default and disables PWA generation; confirm
   those deployment choices. No deployment was performed in this task.
7. A native navigation change requires syncing/building/distributing the shell separately;
   a hosted PWA deploy alone does not change installed native configuration.

## Files

New: `src/api/telebirr.ts`, `src/native/telebirr.ts`, `src/services/telebirrPayment.ts`,
`src/hooks/usePaymentRecovery.ts`, `src/lib/paymentEligibility.ts`,
`tests/telebirr.test.ts`, `tests/paymentAuth.test.ts`, `tests/paymentUi.test.tsx`,
`tests/run-tests.mjs`, and this document.

Modified: `src/App.tsx`, `src/api/auth.ts`, `src/lib/axios.ts`,
`src/components/shared/{PaymentRequiredCard,GlobalPaymentPrompt,PaymentReturnHandler}.tsx`,
`src/pages/OrderStatusPage.tsx`, `src/hooks/useSessionInit.ts`,
`src/services/{paymentSocket,orderSocketEvents,socket,voiceCallSocket}.ts`,
`src/stores/{paymentStore,orderStore,authStore}.ts`, `capacitor.config.ts`,
`eslint.config.js`, `package.json` and dependency lockfiles.
