package com.bahirandelivery.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.animation.AccelerateDecelerateInterpolator;
import android.webkit.PermissionRequest;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.capacitorjs.plugins.network.NetworkPlugin;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import com.getcapacitor.BridgeWebViewClient;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginHandle;
import com.getcapacitor.WebViewListener;
import android.util.Log;
import ee.forgr.capacitor.social.login.GoogleProvider;
import ee.forgr.capacitor.social.login.ModifiedMainActivityForSocialLoginPlugin;
import ee.forgr.capacitor.social.login.SocialLoginPlugin;

public class MainActivity extends BridgeActivity implements ModifiedMainActivityForSocialLoginPlugin {

    private static final String COFFEE = "#5c3d2e";
    private static final String COFFEE_DARK = "#3b2a21";
    private static final String CREAM = "#fdf9f4";
    private static final String MUTED = "#82746e";
    private static final int MICROPHONE_PERMISSION_REQUEST_CODE = 4207;

    private ConnectivityManager connectivityManager;
    private ConnectivityManager.NetworkCallback networkCallback;
    private FrameLayout rootView;
    private View offlineView;
    private boolean showingFallback = false;
    private PermissionRequest pendingAudioPermissionRequest;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(NetworkPlugin.class);
        bridgeBuilder.addWebViewListener(
            new WebViewListener() {
                @Override
                public void onReceivedError(WebView webView) {
                    if (!isOnline()) {
                        showFallback("You're offline", "Check your connection, then tap Retry.");
                    }
                }

                @Override
                public void onReceivedHttpError(WebView webView) {
                    if (!isOnline()) {
                        showFallback("Couldn't reach the server", "We could not load Bahiran Delivery right now.");
                    }
                }

                @Override
                public void onPageLoaded(WebView webView) {
                    if (isOnline()) {
                        hideFallback();
                    }
                }
            }
        );

        super.onCreate(savedInstanceState);
        connectivityManager = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
        rootView = findViewById(android.R.id.content);
        installOfflineFallbackView();
        installOfflineAwareWebViewClient();
        installWebRtcPermissionBridge();
        ensureMicrophonePermission();
        registerNetworkCallback();

        if (!isOnline()) {
            WebView webView = getBridge() != null ? getBridge().getWebView() : null;
            if (webView != null) {
                webView.stopLoading();
            }
            showFallback("You're offline", "Connect to the internet and we'll bring Bahiran Delivery back.");
        }
    }

    @Override
    public void onDestroy() {
        if (connectivityManager != null && networkCallback != null) {
            try {
                connectivityManager.unregisterNetworkCallback(networkCallback);
            } catch (RuntimeException ignored) {
                // Callback may already be unregistered during activity teardown.
            }
        }
        super.onDestroy();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);

        if (requestCode != MICROPHONE_PERMISSION_REQUEST_CODE || pendingAudioPermissionRequest == null) {
            return;
        }

        PermissionRequest request = pendingAudioPermissionRequest;
        pendingAudioPermissionRequest = null;

        if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
            grantAudioCapture(request);
        } else {
            request.deny();
        }
    }

    @Override
    public void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);

        if (
            requestCode >= GoogleProvider.REQUEST_AUTHORIZE_GOOGLE_MIN &&
            requestCode < GoogleProvider.REQUEST_AUTHORIZE_GOOGLE_MAX
        ) {
            PluginHandle pluginHandle = getBridge().getPlugin("SocialLogin");

            if (pluginHandle == null) {
                Log.i("Google Activity Result", "SocialLogin login handle is null");
                return;
            }

            Plugin plugin = pluginHandle.getInstance();

            if (!(plugin instanceof SocialLoginPlugin)) {
                Log.i("Google Activity Result", "SocialLogin plugin instance is not SocialLoginPlugin");
                return;
            }

            ((SocialLoginPlugin) plugin).handleGoogleLoginIntent(requestCode, data);
        }
    }

    @Override
    public void IHaveModifiedTheMainActivityForTheUseWithSocialLoginPlugin() {}

    private void installOfflineAwareWebViewClient() {
        Bridge currentBridge = getBridge();
        if (currentBridge == null) {
            return;
        }

        currentBridge.setWebViewClient(
            new BridgeWebViewClient(currentBridge) {
                @Override
                public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                    super.onReceivedError(view, request, error);
                    if (request.isForMainFrame() || isRemoteScriptRequest(request)) {
                        showFallback(
                            isOnline() ? "Couldn't reach the server" : "You're offline",
                            isOnline()
                                ? "Some app files did not load. Tap Retry and we'll try again."
                                : "Check your connection, then tap Retry."
                        );
                    }
                }
            }
        );
    }

    private void installWebRtcPermissionBridge() {
        Bridge currentBridge = getBridge();
        if (currentBridge == null || currentBridge.getWebView() == null) {
            return;
        }

        currentBridge.getWebView().setWebChromeClient(
            new BridgeWebChromeClient(currentBridge) {
                @Override
                public void onPermissionRequest(final PermissionRequest request) {
                    Log.i("BahiranVoiceCall", "WebView permission request: " + String.join(",", request.getResources()));
                    if (isAudioOnlyCaptureRequest(request)) {
                        runOnUiThread(() -> handleAudioCaptureRequest(request));
                        return;
                    }

                    super.onPermissionRequest(request);
                }
            }
        );
    }

    private boolean isAudioOnlyCaptureRequest(PermissionRequest request) {
        boolean hasAudio = false;
        for (String resource : request.getResources()) {
            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) {
                hasAudio = true;
            }
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) {
                return false;
            }
        }
        return hasAudio;
    }

    private void ensureMicrophonePermission() {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            Log.i("BahiranVoiceCall", "Android RECORD_AUDIO already granted");
            return;
        }

        Log.i("BahiranVoiceCall", "Requesting Android RECORD_AUDIO permission");
        ActivityCompat.requestPermissions(
            this,
            new String[] { Manifest.permission.RECORD_AUDIO },
            MICROPHONE_PERMISSION_REQUEST_CODE
        );
    }

    private void handleAudioCaptureRequest(PermissionRequest request) {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            Log.i("BahiranVoiceCall", "Granting WebView audio capture");
            grantAudioCapture(request);
            return;
        }

        Log.i("BahiranVoiceCall", "Android RECORD_AUDIO missing during WebView request");
        pendingAudioPermissionRequest = request;
        ActivityCompat.requestPermissions(
            this,
            new String[] { Manifest.permission.RECORD_AUDIO },
            MICROPHONE_PERMISSION_REQUEST_CODE
        );
    }

    private void grantAudioCapture(PermissionRequest request) {
        request.grant(request.getResources());
    }

    private boolean isRemoteScriptRequest(WebResourceRequest request) {
        String url = request.getUrl() != null ? request.getUrl().toString() : "";
        return url.startsWith("http") && url.contains("/assets/") && url.endsWith(".js");
    }

    private void registerNetworkCallback() {
        if (connectivityManager == null) {
            return;
        }

        networkCallback =
            new ConnectivityManager.NetworkCallback() {
                @Override
                public void onAvailable(Network network) {
                    runOnUiThread(() -> {
                        if (showingFallback) {
                            retryRemoteLoad();
                        }
                    });
                }

                @Override
                public void onLost(Network network) {
                    runOnUiThread(() ->
                        showFallback("You're offline", "Connect to the internet and we'll bring Bahiran Delivery back.")
                    );
                }
            };

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            connectivityManager.registerDefaultNetworkCallback(networkCallback);
            return;
        }

        NetworkRequest request = new NetworkRequest.Builder().addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET).build();
        connectivityManager.registerNetworkCallback(request, networkCallback);
    }

    private boolean isOnline() {
        if (connectivityManager == null) {
            return false;
        }

        Network network = connectivityManager.getActiveNetwork();
        if (network == null) {
            return false;
        }

        NetworkCapabilities capabilities = connectivityManager.getNetworkCapabilities(network);
        return capabilities != null && capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
    }

    private void retryRemoteLoad() {
        if (!isOnline()) {
            Toast.makeText(this, "You're still offline.", Toast.LENGTH_SHORT).show();
            return;
        }

        Bridge currentBridge = getBridge();
        WebView webView = currentBridge != null ? currentBridge.getWebView() : null;
        if (webView == null) {
            return;
        }

        hideFallback();
        webView.stopLoading();
        webView.clearCache(false);
        webView.loadUrl(currentBridge.getAppUrl());
    }

    private void installOfflineFallbackView() {
        if (rootView == null || offlineView != null) {
            return;
        }

        FrameLayout overlay = new FrameLayout(this);
        overlay.setBackgroundColor(Color.parseColor(CREAM));
        overlay.setVisibility(View.GONE);
        overlay.setAlpha(0f);
        overlay.setClickable(true);

        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER_HORIZONTAL);
        panel.setPadding(dp(24), dp(28), dp(24), dp(24));
        panel.setBackgroundColor(Color.WHITE);
        panel.setElevation(dp(10));

        TextView icon = new TextView(this);
        icon.setText("!");
        icon.setGravity(Gravity.CENTER);
        icon.setTextColor(Color.WHITE);
        icon.setTextSize(28);
        icon.setTypeface(Typeface.DEFAULT_BOLD);
        icon.setBackgroundColor(Color.parseColor(COFFEE));
        LinearLayout.LayoutParams iconParams = new LinearLayout.LayoutParams(dp(58), dp(58));
        iconParams.bottomMargin = dp(18);
        panel.addView(icon, iconParams);

        TextView title = new TextView(this);
        title.setGravity(Gravity.CENTER);
        title.setTextColor(Color.parseColor(COFFEE_DARK));
        title.setTextSize(22);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        panel.addView(title, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        TextView message = new TextView(this);
        message.setGravity(Gravity.CENTER);
        message.setTextColor(Color.parseColor(MUTED));
        message.setTextSize(14);
        message.setLineSpacing(dp(2), 1.0f);
        LinearLayout.LayoutParams messageParams = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        messageParams.setMargins(0, dp(10), 0, dp(20));
        panel.addView(message, messageParams);

        ProgressBar pulse = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        pulse.setIndeterminate(true);
        LinearLayout.LayoutParams pulseParams = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(8));
        pulseParams.bottomMargin = dp(18);
        panel.addView(pulse, pulseParams);

        Button retry = new Button(this);
        retry.setText("Retry");
        retry.setAllCaps(false);
        retry.setTextColor(Color.WHITE);
        retry.setTextSize(15);
        retry.setTypeface(Typeface.DEFAULT_BOLD);
        retry.setBackgroundColor(Color.parseColor(COFFEE));
        retry.setOnClickListener((view) -> retryRemoteLoad());
        panel.addView(retry, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(50)));

        TextView hint = new TextView(this);
        hint.setGravity(Gravity.CENTER);
        hint.setText("We'll reconnect automatically when your network returns.");
        hint.setTextColor(Color.parseColor(MUTED));
        hint.setTextSize(11);
        LinearLayout.LayoutParams hintParams = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        hintParams.topMargin = dp(14);
        panel.addView(hint, hintParams);

        overlay.setTag(new TextView[] { title, message });

        FrameLayout.LayoutParams panelParams = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        panelParams.gravity = Gravity.CENTER;
        panelParams.setMargins(dp(20), 0, dp(20), 0);
        overlay.addView(panel, panelParams);

        rootView.addView(overlay, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        offlineView = overlay;
    }

    private void showFallback(String title, String message) {
        if (offlineView == null) {
            return;
        }

        Object tag = offlineView.getTag();
        if (tag instanceof TextView[]) {
            TextView[] labels = (TextView[]) tag;
            labels[0].setText(title);
            labels[1].setText(message);
        }

        showingFallback = true;
        offlineView.setVisibility(View.VISIBLE);
        offlineView.animate().alpha(1f).translationY(0f).setDuration(220).setInterpolator(new AccelerateDecelerateInterpolator()).start();
    }

    private void hideFallback() {
        if (offlineView == null || !showingFallback) {
            return;
        }

        showingFallback = false;
        offlineView
            .animate()
            .alpha(0f)
            .translationY(dp(8))
            .setDuration(180)
            .withEndAction(() -> {
                if (!showingFallback) {
                    offlineView.setVisibility(View.GONE);
                }
            })
            .start();
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
