const GOOGLE_IDENTITY_SCRIPT_ID = "google-identity-services-script";
const GOOGLE_IDENTITY_SCRIPT_SRC = "https://accounts.google.com/gsi/client";
const GOOGLE_IDENTITY_TIMEOUT_MS = 12000;

let googleScriptPromise: Promise<void> | null = null;

function hasGoogleIdentity() {
  return Boolean(window.google?.accounts?.id);
}

export function loadGoogleIdentityScript() {
  if (hasGoogleIdentity()) {
    return Promise.resolve();
  }

  if (googleScriptPromise) {
    return googleScriptPromise;
  }

  googleScriptPromise = new Promise((resolve, reject) => {
    let script = document.getElementById(GOOGLE_IDENTITY_SCRIPT_ID) as HTMLScriptElement | null;

    if (!script) {
      script = Array.from(document.querySelectorAll<HTMLScriptElement>("script")).find((candidate) => candidate.src === GOOGLE_IDENTITY_SCRIPT_SRC) ?? null;
    }

    const cleanup = () => {
      window.clearTimeout(timeoutId);
      script?.removeEventListener("load", handleLoad);
      script?.removeEventListener("error", handleError);
    };

    const fail = () => {
      cleanup();
      googleScriptPromise = null;
      reject(new Error("Google sign-in is unavailable right now. Please try again later."));
    };

    const handleLoad = () => {
      if (hasGoogleIdentity()) {
        cleanup();
        resolve();
        return;
      }

      fail();
    };

    const handleError = () => {
      fail();
    };

    const timeoutId = window.setTimeout(fail, GOOGLE_IDENTITY_TIMEOUT_MS);

    if (!script) {
      script = document.createElement("script");
      script.id = GOOGLE_IDENTITY_SCRIPT_ID;
      script.src = GOOGLE_IDENTITY_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    script.addEventListener("load", handleLoad, { once: true });
    script.addEventListener("error", handleError, { once: true });
  });

  return googleScriptPromise;
}
