import { useState } from "react";
import ErrorBox from "./ErrorBox.jsx";
import { changePassword } from "../lib/api.js";

// Change-password form, shown in a pop-up from the name menu.
export default function ChangePassword({ onDone }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirmNext, setConfirmNext] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (next !== confirmNext) return setError("The new passwords don't match.");
    try {
      await changePassword(current, next);
      setSaved(true);
    } catch (err) {
      setError(err.message);
    }
  }

  if (saved) {
    return (
      <>
        <div className="notice">Your password has been changed.</div>
        <button className="block" onClick={onDone}>Done</button>
      </>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <ErrorBox message={error} />
      <label htmlFor="cur">Current password</label>
      <input id="cur" type="password" value={current} onChange={(e) => setCurrent(e.target.value)}
             autoComplete="current-password" required autoFocus />
      <label htmlFor="new">New password (at least 8 characters)</label>
      <input id="new" type="password" value={next} onChange={(e) => setNext(e.target.value)}
             autoComplete="new-password" minLength={8} required />
      <label htmlFor="new2">Type the new password again</label>
      <input id="new2" type="password" value={confirmNext} onChange={(e) => setConfirmNext(e.target.value)}
             autoComplete="new-password" minLength={8} required />
      <button type="submit" className="block">Change password</button>
    </form>
  );
}
