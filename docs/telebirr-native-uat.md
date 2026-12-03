# Telebirr UAT debug APK

The supplied AAR is installed locally at
`android/app/libs/EthiopiaPaySdkModule-uat-release.aar` (ignored by Git).
SHA-256: `8DEF545406255861827160872E3CC58B0BB0E6CC95AD4DB176444A37B5B4D486`.

The SDK classes were inspected directly. This build calls the real
`PaymentManager.getInstance().setPayCallback(...)` and `.pay(activity, PayInfo)` API.
The SDK targets `com.ethiotelecom.telebirr.customer.uat` and checks for a minimum
version code of `10100313`. Its manifest supplies the package queries and exported
`PayService`; no duplicate service or invented SDK classes were added.

## Build isolation and behavior

- `debugImplementation` includes the UAT AAR only for debug.
- The real `TelebirrPay` plugin and registration exist in the debug source set.
- Release has a no-op registration and keeps web fallback. Production SDK support
  still requires the production vendor AAR and its own integration/validation.
- The plugin only accepts calls while the WebView is on the HTTPS
  `gbt.bahirandelivery.com` origin. It passes the server's three fields unchanged.
- SDK results resolve `{code, message}`. Only the PWA's backend verification can
  confirm payment. Duplicate native calls are refused, and missing callbacks expire
  after five minutes with an uncertainty error, preserving frontend recovery data.
- Existing package ID, versions, `singleTask`, release signing, Google/Apple login,
  and push configuration are unchanged.

To reproduce, supply the AAR at the path above, build the frontend, run
`node node_modules/@capacitor/cli/bin/capacitor sync android`, then run from `android/`:

```powershell
.\gradlew.bat :app:assembleDebug :app:testDebugUnitTest --console=plain
```

The APK is `android/app/build/outputs/apk/debug/app-debug.apk`. The native unit test
checks that the supplied vendor SDK preserves opaque payment fields. Compilation,
packaging and unit tests do not demonstrate a successful Telebirr transaction.

## Device test prerequisites

1. Deploy the updated React frontend to `https://gbt.bahirandelivery.com/` first.
   This shell loads that hosted URL: bundled assets do not replace its live website.
   Building this APK does not deploy the PWA or change backend configuration.
2. Confirm that the backend serving that frontend is configured for Telebirr UAT and
   a Cross-App/BuyGoods-enabled test merchant. Do not attempt payment against a
   production merchant using this UAT SDK.
3. Install the matching Telebirr UAT customer app and sign in with a test account.
4. Install the debug APK on a test device. It retains `com.bahirandelivery.app`;
   a differently signed existing installation cannot be upgraded with this debug APK.
   Use a test device/profile rather than uninstalling a user's app without consent.
5. Test successful SDK return (backend confirmation required), cancellation, missing
   or outdated Telebirr app fallback, and foreground/reload/network recovery.

No device was connected when checked. No app was installed and no payment was made.
The backend UAT/merchant settings and hosted frontend deployment remain unverified.

This document supersedes the earlier handoff's statement that no native plugin/AAR
was available: debug/UAT native support is now implemented; production and end-to-end
device payment validation remain outstanding.
