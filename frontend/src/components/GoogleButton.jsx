import { useEffect, useRef, useState } from "react";

const SCRIPT_URL = "https://accounts.google.com/gsi/client";
let scriptPromise = null;

function loadGoogleScript() {
  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = resolve;
    script.onerror = () => { scriptPromise = null; reject(new Error("Couldn't load Google sign-in. Check your connection.")); };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

// Google's own "Sign in with Google" button. Calls onCredential with the ID token Google returns.
export default function GoogleButton({ clientId, onCredential, onError }) {
  const ref = useRef(null);
  const callback = useRef(onCredential);
  callback.current = onCredential;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadGoogleScript().then(() => {
      if (cancelled || !ref.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => callback.current(response.credential),
      });
      window.google.accounts.id.renderButton(ref.current, {
        theme: "outline", size: "large", shape: "pill", text: "signin_with",
        width: Math.min(ref.current.offsetWidth || 320, 400),
      });
      setReady(true);
    }).catch((err) => onError?.(err.message));
    return () => { cancelled = true; };
  }, [clientId]);

  return (
    <div className="google-btn">
      <div ref={ref} />
      {!ready && <div className="spinner" aria-label="Loading Google sign-in" />}
    </div>
  );
}
