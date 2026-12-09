import { useEffect, useState } from "react";
import { bookThalPublic, listPublicFridays } from "./api.js";
import Brand from "./Brand.jsx";
import ErrorBox from "./ErrorBox.jsx";
import FridayCalendar, { CalendarLegend, thalStatus } from "./FridayCalendar.jsx";
import { formatPhone, prettyDate } from "./format.js";
import Modal from "./Modal.jsx";

const STATUS_LABEL = { pending: "Requested", approved: "Already approved" };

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
      setFridays((list) => list.map((f) => (f.date === result.date
        ? { ...f, bookings: [...f.bookings, { name: result.name, status: "pending" }] } : f)));
      setOpen(null);
      setDone(result);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const selected = fridays?.find((f) => f.date === open);
  const locked = selected && thalStatus(selected.bookings) === "approved";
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
            <CalendarLegend />
            <FridayCalendar fridays={fridays} selected={open}
                            onSelect={(day) => { setFormError(""); setOpen(day); }} />
          </>
        )}
        <button className="link center" onClick={onLogin}>Already have an account? Log in</button>
      </main>

      {selected && (
        <Modal title={prettyDate(selected.date)} subtitle={locked ? "Already approved" : "Book a Thal for this Friday"} onClose={() => setOpen(null)}>
          {selected.bookings.length === 0 ? (
            <div className="taken">No one has booked yet, so you'd be the first.</div>
          ) : locked ? (
            <div className="locked">
              This Friday is already approved, so no more Thals can be added.
              <div className="chips">
                {selected.bookings.map((b, i) => (
                  <span key={i} className={`chip ${b.status}`}>{b.name} · {STATUS_LABEL[b.status]}</span>
                ))}
              </div>
              <p className="muted" style={{ margin: ".5rem 0 0" }}>Please pick another Friday.</p>
            </div>
          ) : (
            <div className="taken">
              Already booked (you can still add yourself):
              <div className="chips">
                {selected.bookings.map((b, i) => (
                  <span key={i} className={`chip ${b.status}`}>{b.name} · {STATUS_LABEL[b.status]}</span>
                ))}
              </div>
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
