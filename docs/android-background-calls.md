# Incoming calls outside the Android app

The React overlay can only display inside the app. `CallMessagingService` displays
a high-priority Android call notification while the app is backgrounded or its
process is stopped. Tapping **Open call** opens the app and asks the signaling
server to restore the call; the existing overlay supplies Accept and Decline.
This is a heads-up/lock-screen notification, not an automatic full-screen call UI.
Notification permission and the incoming-call channel must be enabled by the user.

## Required backend changes (backend is not in this repository)

For every admin call, send a **data-only**, high-priority FCM message to the
recipient's registered token, in addition to the existing socket invite. Do not
include a top-level `notification` payload: Android bypasses the custom service
for that payload when backgrounded. Example Firebase Admin SDK message:

```js
await messaging.send({
  token: recipient.fcmToken,
  android: { priority: "high", ttl: 60000 },
  data: {
    type: "INCOMING_CALL",
    callId: call.id,
    callerName: "Bahiran support",
    expiresAt: String(call.expiresAt.getTime())
  }
});
```

`expiresAt` is an absolute Unix timestamp in milliseconds. Match TTL to the call's
remaining ringing duration. Without `expiresAt`, Android uses FCM sent time plus
60 seconds. Repeated pushes replace the notification for the same call.

Implement `call:resume` on the authenticated `/calls` Socket.IO namespace:

1. Validate that the authenticated user is the requested call's recipient.
2. Confirm that the call is still ringing and has not expired or ended.
3. Replay `call:invite` (including the real `from` participant), `call:offer`, and
   stored ICE candidates to the reconnecting recipient, or obtain a fresh offer
   and candidates from the admin. Existing client handlers restore the overlay.
4. If the call is no longer live, do not replay an invite.

The client deliberately waits for the authoritative invite instead of showing a
possibly ended call based solely on an old notification. `call:resume` is a new
integration contract; answering after a cold start will not work until the
backend implements it. Keep calls available while recipients are offline.

Send a data-only `CALL_ENDED` message with the same `callId` when a call is
cancelled, answered, rejected, or times out, to remove the Android notification.
Continue sending the existing `call:hangup` socket event when appropriate.

## Build and device verification

Run `bun run android:sync`, rebuild the APK, and install it. Native service changes
require a new APK. Use the existing Firebase configuration and token registration.
Verify foreground, Home-button background, swiped-away process, and locked device
calls. Check tapping a notification restores signaling and two-way audio, expired
pushes are ignored, duplicate pushes replace one notification, and `CALL_ENDED`
removes it. Check ordinary order pushes still work.

Android force-stop, disabled notifications, Do Not Disturb, offline devices, and
manufacturer battery restrictions can prevent or delay notifications. This change
does not implement browser Web Push or iOS CallKit/PushKit.

References: [Firebase message handling](https://firebase.google.com/docs/cloud-messaging/android/receive-messages)
and [Android time-sensitive notifications](https://developer.android.com/develop/ui/views/notifications/time-sensitive).
