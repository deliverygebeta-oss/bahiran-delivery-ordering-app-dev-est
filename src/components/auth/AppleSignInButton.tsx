import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { appleLogin } from "../../api/auth";
import { isAppleCancellation, nativeAppleSignIn } from "../../lib/nativeAppleAuth";
import { getRuntimePlatform, isNativeAndroid, isNativeIOS } from "../../lib/nativeAuthPlatform";
import { apiMessage } from "../../lib/utils";
import { useAuthStore } from "../../stores/authStore";
import { Button } from "../ui/Button";

type LocationState = {
  from?: string;
};

function appleAuthErrorMessage(error: unknown) {
  const status =
    typeof error === "object" && error && "response" in error
      ? (error as { response?: { status?: number; data?: { code?: string; message?: string; error?: string } } }).response?.status
      : undefined;
  const code =
    typeof error === "object" && error && "response" in error
      ? (error as { response?: { data?: { code?: string } } }).response?.data?.code
      : undefined;

  if (status === 409) {
    return apiMessage(error);
  }

  if (status === 403) {
    return "Account suspended.";
  }

  if (status === 503 || code === "APPLE_UNAVAILABLE") {
    return "Apple Sign-In is currently unavailable.";
  }

  if (status === 400 || status === 401) {
    return "Apple Sign-In failed. Please try again.";
  }

  return apiMessage(error);
}

export function AppleSignInButton() {
  const nativeAndroid = isNativeAndroid();
  const nativeIOS = isNativeIOS();
  const navigate = useNavigate();
  const location = useLocation();
  const setTokens = useAuthStore((state) => state.setTokens);
  const setUser = useAuthStore((state) => state.setUser);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!import.meta.env.DEV) {
      return;
    }

    console.debug("[Auth] runtime platform:", getRuntimePlatform());

    if (nativeIOS) {
      console.debug("[Auth] Apple path: native iOS");
    } else if (nativeAndroid) {
      console.debug("[Auth] Apple hidden on native Android");
    } else {
      console.debug("[Auth] Apple hidden on web");
    }
  }, [nativeAndroid, nativeIOS]);

  if (nativeAndroid || !nativeIOS) {
    return null;
  }

  async function handleAppleSignIn() {
    if (isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const { idToken, name } = await nativeAppleSignIn();
      const authResponse = await appleLogin(idToken, name);
      const access = authResponse.accessToken || authResponse.token;

      if (!access || !authResponse.refreshToken) {
        throw new Error("Missing auth tokens");
      }

      setTokens(access, authResponse.refreshToken);
      setUser(authResponse.user);
      toast.success("Welcome back");
      navigate((location.state as LocationState | null)?.from || "/", { replace: true });
    } catch (loginError) {
      if (isAppleCancellation(loginError)) {
        return;
      }

      const message = appleAuthErrorMessage(loginError);
      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-center" aria-busy={isSubmitting}>
        <Button
          type="button"
          variant="secondary"
          fullWidth
          loading={isSubmitting}
          onClick={handleAppleSignIn}
          aria-label="Continue with Apple"
          className="max-w-[320px] h-[100px] w-[100px] rounded-full bg-black px-4 text-white hover:bg-black/90"
        >
          <img src="/apple.webp" alt="" aria-hidden="true" className="h-10 w-10 object-contain" />
        </Button>
      </div>
      {error ? <p className="text-center font-body text-sm leading-5 text-red-600">{error}</p> : null}
    </div>
  );
}
