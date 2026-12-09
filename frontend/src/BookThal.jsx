import { useEffect, useState } from "react";
import { bookThalPublic, listPublicFridays } from "./api.js";
import ErrorBox from "./ErrorBox.jsx";
import { prettyDate } from "./format.js";

const STATUS = {
  open: { label: "Open", className: "open" },
  requested: { label: "Requested", className: "pending" },
  confirmed: { label: "Confirmed", className: "approved" },
};

export default function BookThal({ onLogin }) {
  const [fridays, setFridays] = useState(null);
  const [form, setForm] = useState({ date: "", name: "", phone: "", email: "" });
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    listPublicFridays().then(setFridays).catch((e) => setError(e.message));
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.date) return setError("Please pick a Friday.");
    setError("");
    setSubmitting(true);
    try {
      const result = await bookThalPublic(form);
      setDone(result);
      setFridays((list) => list.map((f) => (f.date === result.date && f.status === "open" ? { ...f, status: "requested" } : f)));
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const field = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  if (done) {
    return (
      <main className="card narrow">
        <h1>Thank you, {done.name}!</h1>
        <p>Your Thal request for <strong>{prettyDate(done.date)}</strong> has been received.</p>
        <p className="muted">An admin will review and confirm it.</p>
        <button onClick={() => { setDone(null); setForm({ ...form, date: "" }); }}>Book another Friday</button>
        <button className="link center" onClick={onLogin}>Admin log in</button>
      </main>
    );
  }

  return (
    <main className="card narrow wide">
      <h1>Book a Thal</h1>
      <p className="muted">Pick a Friday and tell us who you are. An admin will confirm your request.</p>
      <ErrorBox message={error} />
      <form onSubmit={handleSubmit}>
        <label>Friday</label>
        {fridays === null ? <p>Loading…</p> : (
          <div className="friday-picker" role="radiogroup">
            {fridays.map((f) => (
              <button type="button" key={f.date} role="radio" aria-checked={form.date === f.date}
                      className={`friday ${form.date === f.date ? "selected" : ""}`}
                      onClick={() => setForm({ ...form, date: f.date })}>
                <span>{prettyDate(f.date)}</span>
                <span className={`chip ${STATUS[f.status].className}`}>{STATUS[f.status].label}</span>
              </button>
            ))}
          </div>
        )}
        <label htmlFor="b-name">Full name</label>
        <input id="b-name" {...field("name")} autoComplete="name" required />
        <label htmlFor="b-phone">Phone number</label>
        <input id="b-phone" type="tel" {...field("phone")} autoComplete="tel" placeholder="(732) 555-1234" required />
        <label htmlFor="b-email">Email</label>
        <input id="b-email" type="email" {...field("email")} autoComplete="email" required />
        <button type="submit" disabled={submitting}>{submitting ? "Sending…" : "Request Thal"}</button>
      </form>
      <button className="link center" onClick={onLogin}>Admin log in</button>
    </main>
  );
}
