package com.bahirandelivery.app;

import com.getcapacitor.BridgeActivity;
import com.bahirandelivery.app.telebirr.TelebirrPayPlugin;

/** Debug builds use the separately supplied UAT vendor SDK. */
public final class TelebirrRegistration {
    private TelebirrRegistration() {}

    public static void register(BridgeActivity activity) {
        activity.registerPlugin(TelebirrPayPlugin.class);
    }
}
