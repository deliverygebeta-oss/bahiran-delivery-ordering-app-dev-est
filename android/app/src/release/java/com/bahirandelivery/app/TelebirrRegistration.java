package com.bahirandelivery.app;

import com.getcapacitor.BridgeActivity;

/** No production SDK was supplied. Release retains the PWA web-checkout fallback. */
public final class TelebirrRegistration {
    private TelebirrRegistration() {}

    public static void register(BridgeActivity activity) {
        // Intentionally no plugin: never ship or advertise the UAT integration in release.
    }
}
