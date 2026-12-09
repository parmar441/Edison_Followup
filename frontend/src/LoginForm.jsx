import { useState } from "react";
import { login } from "./api.js";
import ErrorBox from "./ErrorBox.jsx";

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
    <main className="card narrow">
      <h1>Log in</h1>
      <ErrorBox message={error} />
      <form onSubmit={handleSubmit}>
        <label htmlFor="username">Phone number or username</label>
        <input id="username" value={username} onChange={(e) => setUsername(e.target.value)}
               autoComplete="username" placeholder="Phone number (admins: first name)" required autoFocus />
        <label htmlFor="password">Password</label>
        <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
               autoComplete="current-password" required />
        <button type="submit" disabled={submitting}>{submitting ? "Logging in…" : "Log in"}</button>
      </form>
      <div className="divider">or</div>
      <button className="secondary full" onClick={onBook}>Book a Thal (no login needed)</button>
    </main>
  );
}
