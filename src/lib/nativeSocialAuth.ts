import { SocialLogin } from "@capgo/capacitor-social-login";
import { getRuntimePlatform, isNativeAndroid, isNativeIOS } from "./nativeAuthPlatform";

const GOOGLE_WEB_CLIENT_ID = "523755975366-26vcvrqqgcd8ndaagnrvp5b5ubad5ukt.apps.googleusercontent.com";
const GOOGLE_IOS_CLIENT_ID = "523755975366-usidd7covkd6fa6qnt5it18fg2eee9df.apps.googleusercontent.com";
const APPLE_IOS_CLIENT_ID = "com.bahirandelivery.app";

let initializationPromise: Promise<void> | null = null;

export function isNativeSocialAuthAvailable() {
  return isNativeAndroid() || isNativeIOS();
}

export function getGoogleBackendClientId() {
  return import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || GOOGLE_WEB_CLIENT_ID;
}

export function initializeNativeSocialAuth() {
  if (!isNativeSocialAuthAvailable()) {
    return Promise.resolve();
  }

  if (initializationPromise) {
    return initializationPromise;
  }

  const platform = getRuntimePlatform();
  const webClientId = getGoogleBackendClientId();

  if (import.meta.env.DEV) {
    console.debug("[Auth] runtime platform:", platform);
    console.debug("[Auth] initializing native SocialLogin");
  }

  initializationPromise = SocialLogin.initialize({
    google: {
      webClientId,
      ...(platform === "ios"
        ? {
            iOSClientId: GOOGLE_IOS_CLIENT_ID,
            iOSServerClientId: webClientId
          }
        : {}),
      mode: "online"
    },
    ...(platform === "ios"
      ? {
          apple: {
            clientId: APPLE_IOS_CLIENT_ID
          }
        }
      : {})
  }).catch((error: unknown) => {
    initializationPromise = null;
    throw error;
  });

  return initializationPromise;
}
