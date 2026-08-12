import { Capacitor } from "@capacitor/core";
import { SocialLogin } from "@capgo/capacitor-social-login";

let initializationPromise: Promise<void> | null = null;

export function isNativeAndroid() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
}

export function isNativeGoogleAuthCancellation(error: unknown) {
  const values: string[] = [];

  if (error instanceof Error) {
    values.push(error.message);
  }

  if (typeof error === "object" && error) {
    const record = error as Record<string, unknown>;
    for (const key of ["message", "code", "error", "errorMessage"]) {
      const value = record[key];
      if (typeof value === "string") {
        values.push(value);
      }
    }
  }

  const detail = values.join(" ").toLowerCase();
  return detail.includes("cancel") || detail.includes("canceled") || detail.includes("cancelled") || detail.includes("closed");
}

export function initializeNativeGoogleAuth() {
  if (!isNativeAndroid()) {
    return Promise.resolve();
  }

  if (initializationPromise) {
    return initializationPromise;
  }

  const webClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
  if (!webClientId) {
    return Promise.reject(new Error("Google Sign-In is not configured."));
  }

  initializationPromise = SocialLogin.initialize({
    google: {
      webClientId,
      mode: "online"
    }
  }).catch((error: unknown) => {
    initializationPromise = null;
    throw error;
  });

  return initializationPromise;
}

export async function nativeGoogleSignIn() {
  if (!isNativeAndroid()) {
    throw new Error("Native Google Sign-In is only available on Android.");
  }

  await initializeNativeGoogleAuth();

  const login = await SocialLogin.login({
    provider: "google",
    options: {}
  });

  if (login.result.responseType !== "online" || !login.result.idToken) {
    throw new Error("Google did not return an ID token.");
  }

  return login.result.idToken;
}
