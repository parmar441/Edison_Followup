import { useEffect, useState } from "react";
import Brand from "../components/Brand.jsx";
import ErrorBox from "../components/ErrorBox.jsx";
import GoogleButton from "../components/GoogleButton.jsx";
import { ThalIcon } from "../components/icons.jsx";
import { getConfig, login, loginWithGoogle } from "../lib/api.js";

// Everyone logs in with a username and password: members use their email, admins and
// Kitchen Sevaks their first name. If Google sign-in is set up, members can use that too.
export default function LoginForm({ onLogin, onBook }) {
  const [clientId, setClientId] = useState(null); // null while loading, "" when Google isn't set up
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


  return (
    <div className="auth-page">
      <Brand />
      <main className="auth-card">
        <h1>Welcome</h1>
        <p className="subtitle">Log in to see Sabha topics, Thal and events.</p>
        <ErrorBox message={error} />
        <form onSubmit={(e) => { e.preventDefault(); attempt(() => login(username, password)); }}>
          <label htmlFor="username">Email or username</label>
          <input id="username" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username"
                 autoCapitalize="none" placeholder="Your email (admins: first name)" required />
          <label htmlFor="password">Password</label>
          <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                 autoComplete="current-password" required />
          <button type="submit" className="block" disabled={submitting}>{submitting ? "Logging in…" : "Log in"}</button>
        </form>
        {clientId && (
          <>
            <div className="divider">or</div>
            <GoogleButton clientId={clientId} onError={setError}
                          onCredential={(credential) => attempt(() => loginWithGoogle(credential))} />
          </>
        )}
        <div className="divider">or</div>
        <button className="secondary block" onClick={onBook}><ThalIcon size={18} /> Book a Thal, no login needed</button>
      </main>
    </div>
  );
}
