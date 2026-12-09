import { useState } from "react";
import { changePassword } from "./api.js";
import ErrorBox from "./ErrorBox.jsx";
import { ROLE_LABEL } from "./roles.js";

export default function Account({ user, onLogout }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirmNext, setConfirmNext] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (next !== confirmNext) return setError("The new passwords don't match.");
    try {
      await changePassword(current, next);
      setCurrent(""); setNext(""); setConfirmNext("");
      setNotice("Password changed.");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>My account</h1>
          <p className="subtitle">Your details and password</p>
        </div>
        <button className="ghost small" onClick={onLogout}>Log out</button>
      </div>
      <p className="muted">
        {user.name} · username <strong>{user.username}</strong> · {ROLE_LABEL[user.role]}
      </p>
      <form className="card narrow-form" onSubmit={handleSubmit}>
        <h2>Change password</h2>
        <ErrorBox message={error} />
        {notice && <div className="notice">{notice}</div>}
        <label htmlFor="cur">Current password</label>
        <input id="cur" type="password" value={current} onChange={(e) => setCurrent(e.target.value)}
               autoComplete="current-password" required />
        <label htmlFor="new">New password</label>
        <input id="new" type="password" value={next} onChange={(e) => setNext(e.target.value)}
               autoComplete="new-password" minLength={8} required />
        <label htmlFor="new2">Confirm new password</label>
        <input id="new2" type="password" value={confirmNext} onChange={(e) => setConfirmNext(e.target.value)}
               autoComplete="new-password" minLength={8} required />
        <button type="submit">Change password</button>
      </form>
    </section>
  );
}
