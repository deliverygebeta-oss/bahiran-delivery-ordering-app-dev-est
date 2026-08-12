import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { googleLogin } from "../../api/auth";
import { isNativeGoogleAuthCancellation, nativeGoogleSignIn } from "../../lib/nativeGoogleAuth";
import { isNativeAndroid } from "../../lib/nativeAuthPlatform";
import { apiMessage } from "../../lib/utils";
import { useAuthStore } from "../../stores/authStore";
import { Button } from "../ui/Button";

const GOOGLE_BUTTON_WIDTH = 320;

type LocationState = {
  from?: string;
};

function googleAuthErrorMessage(error: unknown) {
  const status =
    typeof error === "object" && error && "response" in error
      ? (error as { response?: { status?: number } }).response?.status
      : undefined;

  if (status === 409) {
    return "This email is already linked to a phone/password account. Please log in with your phone number and password.";
  }

  if (status === 403) {
    return "This account is currently restricted. Please contact support.";
  }

  if (status === 400 || status === 401) {
    return "Google sign-in failed. Please try again.";
  }

  if (status === 500) {
    return "Server error. Please try again later.";
  }

  return apiMessage(error);
}

export function GoogleSignInButton() {
  const nativeAndroid = isNativeAndroid();
  const buttonRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const setTokens = useAuthStore((state) => state.setTokens);
  const setUser = useAuthStore((state) => state.setUser);
  const [scriptReady, setScriptReady] = useState(nativeAndroid || Boolean(window.google?.accounts?.id));
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  async function completeGoogleLogin(idToken: string) {
    const authResponse = await googleLogin(idToken);
    const access = authResponse.accessToken || authResponse.token;

    if (!access || !authResponse.refreshToken) {
      throw new Error("Missing auth tokens");
    }

    setTokens(access, authResponse.refreshToken);
    setUser(authResponse.user);
    toast.success("Welcome back");
    navigate((location.state as LocationState | null)?.from || "/", { replace: true });
  }

  async function handleNativeGoogleSignIn() {
    if (isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const idToken = await nativeGoogleSignIn();
      await completeGoogleLogin(idToken);
    } catch (loginError) {
      const message = isNativeGoogleAuthCancellation(loginError)
        ? "Google sign-in was cancelled."
        : googleAuthErrorMessage(loginError);
      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  useEffect(() => {
    if (nativeAndroid) {
      return;
    }

    if (scriptReady) {
      return;
    }

    let attempts = 0;
    const interval = window.setInterval(() => {
      attempts += 1;

      if (window.google?.accounts?.id) {
        setScriptReady(true);
        window.clearInterval(interval);
        return;
      }

      if (attempts >= 50) {
        setError("Google sign-in is unavailable right now. Please try again later.");
        window.clearInterval(interval);
      }
    }, 100);

    return () => window.clearInterval(interval);
  }, [nativeAndroid, scriptReady]);

  useEffect(() => {
    if (nativeAndroid) {
      return;
    }

    if (!scriptReady || !buttonRef.current) {
      return;
    }

    if (!googleClientId) {
      setError("Google sign-in is not configured yet.");
      return;
    }

    const buttonElement = buttonRef.current;
    buttonElement.innerHTML = "";
    setError(null);

    window.google?.accounts?.id.initialize({
      client_id: googleClientId,
      callback: async (response) => {
        if (!response.credential) {
          const message = "Google sign-in failed. Please try again.";
          setError(message);
          toast.error(message);
          return;
        }

        // console.info("Google ID token:", response.credential);
        setIsSubmitting(true);
        setError(null);

        try {
          await completeGoogleLogin(response.credential);
        } catch (loginError) {
          const message = googleAuthErrorMessage(loginError);
          setError(message);
          toast.error(message);
        } finally {
          setIsSubmitting(false);
        }
      }
    });

    window.google?.accounts?.id.renderButton(buttonElement, {
      type: "standard",
      theme: "outline",
      size: "large",
      text: "continue_with",
      shape: "pill",
      width: GOOGLE_BUTTON_WIDTH
    });
  }, [googleClientId, nativeAndroid, scriptReady]);

  if (!googleClientId) {
    return <p className="text-center font-body text-sm text-muted">Google sign-in is not configured yet.</p>;
  }

  return (
    <div className="space-y-3">
      {nativeAndroid ? (
        <div className="flex justify-center" aria-busy={isSubmitting}>
          <Button
            type="button"
            variant="secondary"
            fullWidth
            loading={isSubmitting}
            onClick={handleNativeGoogleSignIn}
            className="max-w-[320px] rounded-full bg-white text-coffee-dark"
          >
            Continue with Google
          </Button>
        </div>
      ) : (
        <div className="flex justify-center" aria-busy={isSubmitting}>
          <div ref={buttonRef} className="min-h-[44px] w-full max-w-[320px]" />
        </div>
      )}
      {error ? <p className="text-center font-body text-sm leading-5 text-red-600">{error}</p> : null}
    </div>
  );
}
