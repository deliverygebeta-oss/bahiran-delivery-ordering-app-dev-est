import { useEffect, useRef, useState } from "react";
import { FcGoogle } from "react-icons/fc";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { googleLogin } from "../../api/auth";
import { loadGoogleIdentityScript } from "../../lib/googleIdentityScript";
import { isNativeGoogleAuthCancellation, nativeGoogleSignIn } from "../../lib/nativeGoogleAuth";
import { getRuntimePlatform, isNativeAndroid, isNativeIOS } from "../../lib/nativeAuthPlatform";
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
  const nativeIOS = isNativeIOS();
  const useNativeGoogle = nativeAndroid || nativeIOS;
  const buttonRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const setTokens = useAuthStore((state) => state.setTokens);
  const setUser = useAuthStore((state) => state.setUser);
  const [scriptReady, setScriptReady] = useState(useNativeGoogle || Boolean(window.google?.accounts?.id));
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
      if (isNativeGoogleAuthCancellation(loginError)) {
        return;
      }

      const message = googleAuthErrorMessage(loginError);
      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  useEffect(() => {
    if (!import.meta.env.DEV) {
      return;
    }

    console.debug("[Auth] runtime platform:", getRuntimePlatform());

    if (nativeIOS) {
      console.debug("[Auth] Google path: native iOS");
    } else if (nativeAndroid) {
      console.debug("[Auth] Google path: native Android");
    } else {
      console.debug("[Auth] Google path: GIS");
    }
  }, [nativeAndroid, nativeIOS]);

  useEffect(() => {
    if (useNativeGoogle || scriptReady) {
      return;
    }

    let active = true;
    loadGoogleIdentityScript()
      .then(() => {
        if (active) {
          setScriptReady(true);
        }
      })
      .catch((scriptError) => {
        if (active) {
          setError(apiMessage(scriptError));
        }
      });

    return () => {
      active = false;
    };
  }, [scriptReady, useNativeGoogle]);

  useEffect(() => {
    if (useNativeGoogle || !scriptReady || !buttonRef.current) {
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
  }, [googleClientId, scriptReady, useNativeGoogle]);

  if (!useNativeGoogle && !googleClientId) {
    return <p className="text-center font-body text-sm text-muted">Google sign-in is not configured yet.</p>;
  }

  return (
    <div className="space-y-3">
      {!useNativeGoogle ? (
        <div className="flex justify-center" aria-busy={isSubmitting}>
          <Button
            type="button"
            variant="secondary"
            fullWidth
            loading={isSubmitting}
            onClick={handleNativeGoogleSignIn}
            aria-label="Continue with Google"
            className="max-w-[320px] rounded-full bg-white text-md text-coffee-dark"
          >
            <div className="flex min-h-12  items-center p-2 px-0 justify-center">
              <FcGoogle className="h-10 w-10" />
              {/* <span className="sr- font-bold  text-coffee-dark">Continue with Google!</span> */}
            </div>
          </Button>
        </div>
      ) : (
        <div className="flex justify-center" aria-busy={isSubmitting}>
          <div className="relative min-h-12 w-full max-w-[320px] overflow-hidden rounded-full border border-coffee/35 bg-white transition">
            <div className="flex gap-4 px-4 min-h-12 items-center p-2 justify-center">
              <FcGoogle className="h-10 w-10" />
              {/* <span className="sr- font-bold  text-coffee-dark">Continue with Google</span> */}
            </div>
            <div ref={buttonRef} className="absolute inset-0 z-10 opacity-0" />
          </div>
        </div>
      )}
      {error ? <p className="text-center font-body text-sm leading-5 text-red-600">{error}</p> : null}
    </div>
  );
}
