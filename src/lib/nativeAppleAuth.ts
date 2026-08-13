import { SocialLogin } from "@capgo/capacitor-social-login";
import { getRuntimePlatform, isNativeIOS } from "./nativeAuthPlatform";
import { initializeNativeSocialAuth } from "./nativeSocialAuth";

export function isAppleCancellation(error: unknown) {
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
  return detail.includes("1001") || detail.includes("cancel") || detail.includes("canceled") || detail.includes("cancelled");
}

export function initializeNativeAppleAuth() {
  return initializeNativeSocialAuth();
}

export async function nativeAppleSignIn() {
  if (!isNativeIOS()) {
    throw new Error("Native Apple Sign-In is only available on iOS.");
  }

  await initializeNativeAppleAuth();

  if (import.meta.env.DEV) {
    console.debug("[Auth] using native Apple Sign-In");
  }

  const response = await SocialLogin.login({
    provider: "apple",
    options: {
      scopes: ["email", "name"]
    }
  });

  if (response.provider !== "apple" || !response.result.idToken) {
    throw new Error("Apple did not return an ID token.");
  }

  const name = [response.result.profile?.givenName, response.result.profile?.familyName].filter(Boolean).join(" ").trim();

  return {
    idToken: response.result.idToken,
    name: name || undefined
  };
}
