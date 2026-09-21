package com.bahirandelivery.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.capacitorjs.plugins.pushnotifications.MessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

/** Handles calls without requiring a running WebView. Other pushes retain Capacitor behavior. */
public class CallMessagingService extends MessagingService {
    private static final String CHANNEL_ID = "bahiran-incoming-calls-v1";

    @Override
    public void onMessageReceived(@NonNull RemoteMessage message) {
        Map<String, String> data = message.getData();
        String type = data.get("type");
        String callId = data.get("callId");
        if (callId == null || callId.isEmpty()
            || !("INCOMING_CALL".equals(type) || "CALL_ENDED".equals(type))) {
            super.onMessageReceived(message);
            return;
        }

        NotificationManagerCompat notifications = NotificationManagerCompat.from(this);
        if ("CALL_ENDED".equals(type)) {
            notifications.cancel(callId, 1);
            super.onMessageReceived(message);
            return;
        }

        long expiresAt = message.getSentTime() + 60_000;
        try {
            if (data.containsKey("expiresAt")) expiresAt = Long.parseLong(data.get("expiresAt"));
        } catch (NumberFormatException invalidExpiry) {
            return;
        }
        long remaining = expiresAt - System.currentTimeMillis();
        if (remaining <= 0) return;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID, "Incoming voice calls", NotificationManager.IMPORTANCE_HIGH);
            channel.setDescription("Incoming calls from Bahiran support");
            channel.enableVibration(true);
            channel.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE),
                new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).build());
            getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }

        Intent intent = new Intent(this, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        intent.setAction("com.bahirandelivery.app.CALL." + callId);
        for (Map.Entry<String, String> entry : data.entrySet()) {
            intent.putExtra(entry.getKey(), entry.getValue());
        }
        // Capacitor uses this key to deliver retained notification tap events on cold start.
        intent.putExtra("google.message_id", message.getMessageId() == null ? callId : message.getMessageId());
        intent.putExtra("expiresAt", Long.toString(expiresAt));
        PendingIntent openCall = PendingIntent.getActivity(this, 0, intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String caller = data.get("callerName");
        if (caller == null || caller.isEmpty()) caller = "Bahiran support";
        NotificationCompat.Builder notification = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.notification_tab_icon)
            .setContentTitle("Incoming voice call")
            .setContentText(caller + " is calling")
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE))
            .setVibrate(new long[] { 0, 500, 500, 500 })
            .setContentIntent(openCall)
            .addAction(0, "Open call", openCall)
            .setAutoCancel(true)
            .setOnlyAlertOnce(true)
            .setTimeoutAfter(remaining);
        try {
            notifications.notify(callId, 1, notification.build());
        } catch (SecurityException denied) {
            // The user can disable notification permission at any time.
        }
        super.onMessageReceived(message);
    }
}
