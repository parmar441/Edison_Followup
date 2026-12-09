import { useEffect, useState } from "react";
import Brand from "../components/Brand.jsx";
import ErrorBox from "../components/ErrorBox.jsx";
import FridayCalendar, { CalendarLegend, EventsNeedingThal, thalStatus } from "../components/FridayCalendar.jsx";
import Modal from "../components/Modal.jsx";
import { bookThalPublic, listPublicFridays } from "../lib/api.js";
import { formatPhone, prettyDate } from "../lib/format.js";

export default function BookThal({ onLogin }) {
  const [fridays, setFridays] = useState(null);
  const [open, setOpen] = useState(null); // date whose pop-up is showing
  const [person, setPerson] = useState({ name: "", phone: "", email: "" });
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [done, setDone] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    listPublicFridays().then(setFridays).catch((e) => setError(e.message));
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    setSubmitting(true);
    try {
      const result = await bookThalPublic({ date: open, ...person });
      setFridays((list) => list.map((f) => (f.date === result.date && f.thal_status === "open"
        ? { ...f, thal_status: "requested" } : f)));
      setOpen(null);
      setDone(result);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const selected = fridays?.find((f) => f.date === open);
  const status = selected && thalStatus(selected);
  const locked = status === "approved";
  const openDay = (day) => { setFormError(""); setOpen(day); };
  const field = (key) => ({ value: person[key], onChange: (e) => setPerson({ ...person, [key]: e.target.value }) });

  if (done) {
    return (
      <div className="auth-page">
        <Brand />
        <main className="auth-card center-text">
          <div className="success-mark" aria-hidden="true">✓</div>
          <h1>Thank you, {done.name}!</h1>
          <p>Your Thal request for <strong>{prettyDate(done.date)}</strong> has been received.</p>
          <p className="muted">An admin will review and confirm it.</p>
          {done.login?.google ? (
            <div className="login-box">
              <strong>You can now log in</strong> to see Sabha topics and Thal. Use <em>Sign in with Google</em>
              {done.login.email ? <> with <strong>{done.login.email}</strong></> : null}.
            </div>
          ) : done.login && (
            <div className="login-box">
              <strong>You can now log in</strong> to see Sabha topics and Thal:
              <dl>
                <dt>Username</dt><dd>{formatPhone(done.login.username)}</dd>
                <dt>Password</dt><dd>{done.login.password}</dd>
              </dl>
              <span className="muted">You can change your password from the menu under your name after logging in.</span>
            </div>
          )}
          <button className="block" onClick={() => setDone(null)}>Book another Friday</button>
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
        <p className="subtitle">Pick any Friday to book a Thal. You can book as many Fridays as you like. We'll confirm your booking.</p>
        <ErrorBox message={error} />
        {fridays === null ? (!error && <div className="spinner center-spinner" aria-label="Loading" />) : (
          <>
            <EventsNeedingThal fridays={fridays} today="" onBook={openDay} />
            <CalendarLegend />
            <FridayCalendar fridays={fridays} selected={open} onSelect={openDay} />
          </>
        )}
        <button className="link center" onClick={onLogin}>Already have an account? Log in</button>
      </main>

      {selected && (
        <Modal title={prettyDate(selected.date)}
               subtitle={locked ? "Not available" : selected.event ? `Event: ${selected.event}` : "Book a Thal for this Friday"}
               onClose={() => setOpen(null)}>
          {selected.event && <div className="event-note">★ <strong>{selected.event}</strong> (no Sabha this Friday)</div>}
          {locked ? (
            <div className="locked">
              Not available. A Thal is already approved for this Friday.
              <p className="muted" style={{ margin: ".5rem 0 0" }}>Please pick another Friday.</p>
            </div>
          ) : (
            <div className={`status-note ${status}`}>
              {status === "open" ? "No one has booked yet, so you'd be the first."
                : "Someone has already requested this Friday. You can still request it too."}
            </div>
          )}
          <ErrorBox message={formError} />
          {!locked && <form onSubmit={handleSubmit}>
            <label htmlFor="b-name">Full name</label>
            <input id="b-name" {...field("name")} autoComplete="name" required autoFocus />
            <label htmlFor="b-phone">Phone number</label>
            <input id="b-phone" type="tel" {...field("phone")} autoComplete="tel" placeholder="(732) 555-1234" required />
            <label htmlFor="b-email">Email</label>
            <input id="b-email" type="email" {...field("email")} autoComplete="email" required />
            <button type="submit" className="block" disabled={submitting}>{submitting ? "Sending…" : "Request Thal"}</button>
          </form>}
        </Modal>
      )}
    </div>
  );
}
