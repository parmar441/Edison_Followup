import { useEffect, useState } from "react";
import { cancelThal, decideThal, listFridays, requestThal, updateFriday } from "./api.js";
import ErrorBox from "./ErrorBox.jsx";
import { atLeast } from "./roles.js";

const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in local time
const pretty = (day) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
const STATUS_LABEL = { pending: "Waiting for approval", approved: "Approved", rejected: "Not approved" };

export default function Schedule({ user }) {
  const [fridays, setFridays] = useState(null);
  const [showPast, setShowPast] = useState(false);
  const [editing, setEditing] = useState(null); // { date, topic, topic_description, menu }
  const [error, setError] = useState("");
  const isAdmin = atLeast(user, "admin");
  const isSuper = atLeast(user, "superadmin");

  useEffect(() => {
    listFridays().then(setFridays).catch((e) => setError(e.message));
  }, []);

  // Each action returns the updated Friday; swap it into the list.
  async function run(action) {
    setError("");
    try {
      const updated = await action();
      setFridays((list) => list.map((f) => (f.date === updated.date ? updated : f)));
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }

  function handleBook(f) {
    let name;
    if (isAdmin) {
      name = prompt("Whose Thal is it? Leave as is to book for yourself.", user.name);
      if (name === null) return;
    }
    run(() => requestThal(f.date, name?.trim()));
  }

  async function handleSave(e) {
    e.preventDefault();
    const { date, topic, topic_description, menu } = editing;
    const changes = { topic, topic_description, ...(isSuper ? { menu } : {}) };
    if (await run(() => updateFriday(date, changes))) setEditing(null);
  }

  if (!fridays) return <section><h1>Fridays</h1><ErrorBox message={error} />{!error && <p>Loading…</p>}</section>;

  const t = today();
  const upcoming = fridays.filter((f) => f.date >= t);
  const shown = showPast ? fridays : upcoming;
  const nextDate = upcoming[0]?.date;
  const field = (key) => ({ value: editing[key], onChange: (e) => setEditing({ ...editing, [key]: e.target.value }) });

  return (
    <section>
      <div className="row">
        <h1>Fridays · Sabha &amp; Thal</h1>
        {fridays.length !== upcoming.length && (
          <button className="small secondary" onClick={() => setShowPast(!showPast)}>
            {showPast ? "Hide past Fridays" : "Show past Fridays"}
          </button>
        )}
      </div>
      <p className="muted legend">
        <span className="chip pending">Waiting for approval</span>
        <span className="chip approved">Approved</span>
        {isAdmin && <span className="chip rejected">Not approved</span>}
      </p>
      <ErrorBox message={error} />

      <div className="table-wrap">
        <table className="schedule">
          <thead>
            <tr><th>Date</th><th>Sabha topic</th><th>Thal menu</th><th>Thal by</th></tr>
          </thead>
          <tbody>
            {shown.map((f) => {
              const past = f.date < t;
              const iAsked = f.bookings.some((b) => b.mine && b.status !== "rejected");
              if (editing?.date === f.date) {
                return (
                  <tr key={f.date} className="editing">
                    <td colSpan={4}>
                      <form onSubmit={handleSave}>
                        <strong>{pretty(f.date)}</strong>
                        <div className="grid2">
                          <div>
                            <label>Sabha topic</label>
                            <input {...field("topic")} autoFocus />
                            <label>Short description (1–2 lines)</label>
                            <textarea rows={2} maxLength={500} {...field("topic_description")} />
                          </div>
                          <div>
                            <label>Thal menu {!isSuper && <span className="muted">(super admins only)</span>}</label>
                            <textarea rows={4} maxLength={500} {...field("menu")} disabled={!isSuper} />
                          </div>
                        </div>
                        <div className="actions">
                          <button type="submit">Save</button>
                          <button type="button" className="secondary" onClick={() => setEditing(null)}>Cancel</button>
                        </div>
                      </form>
                    </td>
                  </tr>
                );
              }
              return (
                <tr key={f.date} className={`${f.date === nextDate ? "next" : ""} ${past ? "past" : ""}`}>
                  <td className="date">
                    {pretty(f.date)}
                    {f.date === nextDate && <div className="badge">Next</div>}
                  </td>
                  <td>
                    {f.topic ? <strong>{f.topic}</strong> : <span className="muted">Not set yet</span>}
                    {f.topic_description && <div className="desc">{f.topic_description}</div>}
                    {isAdmin && (
                      <button className="link small-link" onClick={() => setEditing({ ...f })}>
                        {isSuper ? "Edit topic & menu" : "Edit topic"}
                      </button>
                    )}
                  </td>
                  <td className="menu">{f.menu || <span className="muted">Not set yet</span>}</td>
                  <td>
                    <div className="chips">
                      {f.bookings.map((b) => (
                        <span key={b.id} className={`chip ${b.status}`}
                              title={`${STATUS_LABEL[b.status]}${b.booked_by && b.booked_by !== b.name ? ` · added by ${b.booked_by}` : ""}`}>
                          {b.name}
                          {isAdmin && b.status !== "approved" && (
                            <button className="chip-btn" title="Approve" onClick={() => run(() => decideThal(f.date, b.id, "approved"))}>✓</button>
                          )}
                          {isAdmin && b.status === "pending" && (
                            <button className="chip-btn" title="Don't approve" onClick={() => run(() => decideThal(f.date, b.id, "rejected"))}>✕</button>
                          )}
                          {isAdmin && b.status === "approved" && (
                            <button className="chip-btn" title="Undo approval" onClick={() => run(() => decideThal(f.date, b.id, "pending"))}>↺</button>
                          )}
                          {(isAdmin || (b.mine && b.status !== "approved")) && (
                            <button className="chip-btn" title="Remove"
                                    onClick={() => confirm(`Remove ${b.name}'s Thal request?`) && run(() => cancelThal(f.date, b.id))}>🗑</button>
                          )}
                        </span>
                      ))}
                    </div>
                    {(!past || isAdmin) && (isAdmin || !iAsked) && (
                      <button className="small book" onClick={() => handleBook(f)}>
                        {isAdmin ? "+ Add Thal" : "I'll bring Thal"}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
