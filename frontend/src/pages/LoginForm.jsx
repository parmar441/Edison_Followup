import { useEffect, useState } from "react";
import Brand from "../components/Brand.jsx";
import ErrorBox from "../components/ErrorBox.jsx";
import GoogleButton from "../components/GoogleButton.jsx";
import { ThalIcon } from "../components/icons.jsx";
import { getConfig, login, loginWithGoogle } from "../lib/api.js";

// Members sign in with Google; admins and Kitchen Sevaks use their username and password.
// Until Google sign-in is set up on the server, everyone uses the password form.
export default function LoginForm({ onLogin, onBook }) {
  const [clientId, setClientId] = useState(null); // null while loading, "" when Google isn't set up
  const [showStaff, setShowStaff] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    getConfig().then((c) => setClientId(c.google_client_id || "")).catch(() => setClientId(""));
  }, []);

  async function attempt(action) {
    setError("");
    setSubmitting(true);
    try {
      onLogin(await action());
    } catch (err) {
      setError(err.message);
      setPassword("");
    } finally {
      setSubmitting(false);
    }
  }

  const passwordForm = (staff) => (
    <form onSubmit={(e) => { e.preventDefault(); attempt(() => login(username, password)); }}>
      <label htmlFor="username">{staff ? "Username" : "Phone number or username"}</label>
      <input id="username" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username"
             autoCapitalize="none" placeholder={staff ? "Your first name" : "Phone number (admins: first name)"}
             required autoFocus={staff} />
      <label htmlFor="password">Password</label>
      <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
             autoComplete="current-password" required />
      <button type="submit" className="block" disabled={submitting}>{submitting ? "Logging in…" : "Log in"}</button>
    </form>
  );

  return (
    <div className="auth-page">
      <Brand />
      <main className="auth-card">
        <h1>Welcome</h1>
        <p className="subtitle">Log in to see Sabha topics, Thal and events.</p>
        <ErrorBox message={error} />
        {clientId === null ? <div className="spinner center-spinner" aria-label="Loading" /> : clientId ? (
          <>
            <p className="login-hint">Members: sign in with the Google account for the email you gave us.</p>
            <GoogleButton clientId={clientId} onError={setError}
                          onCredential={(credential) => attempt(() => loginWithGoogle(credential))} />
            {submitting && !showStaff && <p className="muted center-text">Signing you in…</p>}
            {showStaff ? (
              <div className="staff-login">
                <h2 className="staff-title">Admin or Kitchen Sevak</h2>
                {passwordForm(true)}
              </div>
            ) : (
              <button className="link center" onClick={() => { setError(""); setShowStaff(true); }}>
                Admin or Kitchen Sevak? Log in with username
              </button>
            )}
          </>
        ) : passwordForm(false)}
        <div className="divider">or</div>
        <button className="secondary block" onClick={onBook}><ThalIcon size={18} /> Book a Thal, no login needed</button>
      </main>
    </div>
  );
}
