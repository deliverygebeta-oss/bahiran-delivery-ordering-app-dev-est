import { SocialLogin } from "@capgo/capacitor-social-login";
import { getRuntimePlatform } from "./nativeAuthPlatform";
import { initializeNativeSocialAuth, isNativeSocialAuthAvailable } from "./nativeSocialAuth";

export function isNativeGoogleAuthCancellation(error: unknown) {
  const values: string[] = [];

  if (error instanceof Error) {
    values.push(error.message);
  }

  if (typeof error === "object" && error) {
    const record = error as Record<string, unknown>;
    for (const key of ["message", "code", "error", "errorMessage"]) {
      const value = record[key];
      if (typeof value === "string" || typeof value === "number") {
        values.push(String(value));
      }
    }
  }

  const detail = values.join(" ").toLowerCase();
  return detail.includes("1001") || detail.includes("cancel") || detail.includes("canceled") || detail.includes("cancelled") || detail.includes("closed");
}

export function initializeNativeGoogleAuth() {
  return initializeNativeSocialAuth();
}

export async function nativeGoogleSignIn() {
  if (!isNativeSocialAuthAvailable()) {
    throw new Error("Native Google Sign-In is only available on Android or iOS.");
  }

  await initializeNativeGoogleAuth();

  if (import.meta.env.DEV) {
    console.debug(`[Auth] using native Google Sign-In on ${getRuntimePlatform()}`);
  }

  const login = await SocialLogin.login({
    provider: "google",
    options: {}
  });

  if (login.result.responseType !== "online" || !login.result.idToken) {
    throw new Error("Google did not return an ID token.");
  }

  return login.result.idToken;
}
