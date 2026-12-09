import { useState } from "react";
import Brand from "../components/Brand.jsx";
import ErrorBox from "../components/ErrorBox.jsx";
import { ThalIcon } from "../components/icons.jsx";
import { login } from "../lib/api.js";

export default function LoginForm({ onLogin, onBook }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      onLogin(await login(username, password));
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
        <form onSubmit={handleSubmit}>
          <label htmlFor="username">Phone number or username</label>
          <input id="username" value={username} onChange={(e) => setUsername(e.target.value)}
                 autoComplete="username" placeholder="Phone number (admins: first name)" required autoFocus />
          <label htmlFor="password">Password</label>
          <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                 autoComplete="current-password" required />
          <button type="submit" className="block" disabled={submitting}>{submitting ? "Logging in…" : "Log in"}</button>
        </form>
        <div className="divider">or</div>
        <button className="secondary block" onClick={onBook}><ThalIcon size={18} /> Book a Thal, no login needed</button>
      </main>
    </div>
  );
}
