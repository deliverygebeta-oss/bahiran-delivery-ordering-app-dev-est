package com.bahirandelivery.app.telebirr;

import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.huawei.ethiopia.pay.sdk.api.core.data.PayInfo;
import com.huawei.ethiopia.pay.sdk.api.core.utils.PaymentManager;

/** Reports SDK outcomes only. Payment confirmation always belongs to the backend. */
@CapacitorPlugin(name = "TelebirrPay")
public final class TelebirrPayPlugin extends Plugin {
    private final Handler main = new Handler(Looper.getMainLooper());
    private PluginCall pendingCall;
    private Runnable timeout;

    @PluginMethod
    public void pay(PluginCall call) {
        String appId = call.getString("appId");
        String shortCode = call.getString("shortCode");
        String receiveCode = call.getString("receiveCode");
        if (appId == null || appId.trim().isEmpty() || shortCode == null || shortCode.trim().isEmpty()
                || receiveCode == null || !receiveCode.startsWith("TELEBIRR$")) {
            call.reject("appId, shortCode and an unchanged TELEBIRR receiveCode are required.");
            return;
        }
        main.post(() -> {
            Uri page = Uri.parse(bridge.getWebView().getUrl() == null ? "" : bridge.getWebView().getUrl());
            if (!"https".equals(page.getScheme()) || !"gbt.bahirandelivery.com".equals(page.getHost())) {
                call.reject("Telebirr is available only from the trusted Bahiran application origin.");
                return;
            }
            if (pendingCall != null) {
                resolve(call, -1, "A Telebirr payment is already in progress. Verify that payment first.");
                return;
            }
            if (getActivity() == null || getActivity().isFinishing()) {
                resolve(call, -1, "The application is not ready for payment. Please return and verify payment.");
                return;
            }
            pendingCall = call;
            // A missing vendor callback is uncertainty, not customer cancellation or payment failure.
            timeout = () -> finish(call, -1, "Telebirr did not return a result. Please verify payment in Bahiran.");
            main.postDelayed(timeout, 5 * 60 * 1000L);
            try {
                PaymentManager.getInstance().setPayCallback((code, message) ->
                    main.post(() -> finish(call, code, message)));
                PayInfo info = new PayInfo.Builder()
                    .setAppId(appId)
                    .setShortCode(shortCode)
                    .setReceiveCode(receiveCode)
                    .build();
                PaymentManager.getInstance().pay(getActivity(), info);
            } catch (RuntimeException error) {
                finish(call, -1, "Unable to launch Telebirr. Please verify payment before trying again.");
            }
        });
    }

    private void finish(PluginCall call, int code, String message) {
        if (pendingCall != call) return;
        pendingCall = null;
        if (timeout != null) main.removeCallbacks(timeout);
        timeout = null;
        PaymentManager.getInstance().setPayCallback(null);
        resolve(call, code, message);
    }

    private void resolve(PluginCall call, int code, String message) {
        JSObject result = new JSObject();
        result.put("code", code);
        result.put("message", message == null ? "" : message);
        call.resolve(result);
    }

    @Override
    protected void handleOnDestroy() {
        main.post(() -> {
            if (pendingCall != null) finish(pendingCall, -1, "Payment was interrupted. Verify it when the app reopens.");
        });
    }
}
