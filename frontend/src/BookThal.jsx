import { useEffect, useState } from "react";
import { bookThalPublic, listPublicFridays } from "./api.js";
import Brand from "./Brand.jsx";
import ErrorBox from "./ErrorBox.jsx";
import { formatPhone, prettyDate } from "./format.js";

const STATUS_LABEL = { pending: "Requested", approved: "Confirmed" };

function summary(bookings) {
  if (bookings.length === 0) return { label: "Open", className: "open" };
  const n = bookings.length;
  return { label: `${n} booked`, className: bookings.some((b) => b.status === "approved") ? "approved" : "pending" };
}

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
      setFridays((list) => list.map((f) => (f.date === result.date
        ? { ...f, bookings: [...f.bookings, { name: result.name, status: "pending" }] } : f)));
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const selected = fridays?.find((f) => f.date === form.date);
  const field = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  if (done) {
    return (
      <div className="auth-page">
        <Brand />
        <main className="auth-card center-text">
          <div className="success-mark" aria-hidden="true">✓</div>
          <h1>Thank you, {done.name}!</h1>
          <p>Your Thal request for <strong>{prettyDate(done.date)}</strong> has been received.</p>
          <p className="muted">An admin will review and confirm it.</p>
          {done.login && (
            <div className="login-box">
              <strong>You can now log in</strong> to see Sabha topics and Thal:
              <dl>
                <dt>Username</dt><dd>{formatPhone(done.login.username)}</dd>
                <dt>Password</dt><dd>{done.login.password}</dd>
              </dl>
              <span className="muted">Please change your password under <em>Account</em> after logging in.</span>
            </div>
          )}
          <button className="block" onClick={() => { setDone(null); setForm({ ...form, date: "" }); }}>Book another Friday</button>
          <button className="link center" onClick={onLogin}>Log in</button>
        </main>
      </div>
    );
  }

  return (
    <div className="auth-page">
    <Brand />
    <main className="auth-card wide">
      <h1>Book a Thal</h1>
      <p className="subtitle">Pick a Friday and tell us who you are. More than one family can bring Thal on the same Friday. An admin will confirm your request.</p>
      <ErrorBox message={error} />
      <form onSubmit={handleSubmit}>
        <label>Friday</label>
        {fridays === null ? <p>Loading…</p> : (
          <div className="friday-picker" role="radiogroup">
            {fridays.map((f) => {
              const s = summary(f.bookings);
              return (
                <button type="button" key={f.date} role="radio" aria-checked={form.date === f.date}
                        className={`friday ${form.date === f.date ? "selected" : ""}`}
                        onClick={() => setForm({ ...form, date: f.date })}>
                  <span className="friday-main">
                    <span>{prettyDate(f.date)}</span>
                    <span className={`chip ${s.className}`}>{s.label}</span>
                  </span>
                  {f.bookings.length > 0 && (
                    <span className="friday-names">{f.bookings.map((b) => b.name).join(", ")}</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
        {selected && selected.bookings.length > 0 && (
          <div className="taken">
            Already booked for {prettyDate(selected.date)} (you can still add yourself):
            <div className="chips">
              {selected.bookings.map((b, i) => (
                <span key={i} className={`chip ${b.status}`}>{b.name} · {STATUS_LABEL[b.status]}</span>
              ))}
            </div>
          </div>
        )}
        <label htmlFor="b-name">Full name</label>
        <input id="b-name" {...field("name")} autoComplete="name" required />
        <label htmlFor="b-phone">Phone number</label>
        <input id="b-phone" type="tel" {...field("phone")} autoComplete="tel" placeholder="(732) 555-1234" required />
        <label htmlFor="b-email">Email</label>
        <input id="b-email" type="email" {...field("email")} autoComplete="email" required />
        <button type="submit" className="block" disabled={submitting}>{submitting ? "Sending…" : "Request Thal"}</button>
      </form>
      <button className="link center" onClick={onLogin}>Already have an account? Log in</button>
    </main>
    </div>
  );
}
