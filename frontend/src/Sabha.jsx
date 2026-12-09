import { useState } from "react";
import { updateFriday } from "./api.js";
import DateBlock from "./DateBlock.jsx";
import ErrorBox from "./ErrorBox.jsx";
import { thalStatus } from "./FridayCalendar.jsx";
import PastToggle from "./PastToggle.jsx";
import { prettyDate } from "./format.js";
import { EditIcon } from "./icons.jsx";
import { atLeast } from "./roles.js";
import { today, useFridays } from "./useFridays.js";

export default function Sabha({ user, onBookThal }) {
  const { fridays, error, run } = useFridays();
  const [showPast, setShowPast] = useState(false);
  const [editing, setEditing] = useState(null);
  const isAdmin = atLeast(user, "admin");

  async function handleSave(e) {
    e.preventDefault();
    const { date, topic, topic_description, isEvent, event, event_description } = editing;
    const changes = isEvent
      ? { topic, topic_description, event: event.trim(), event_description }
      : { topic, topic_description, event: "", event_description: "" };
    if (await run(() => updateFriday(date, changes))) setEditing(null);
  }

  if (!fridays) return <PageLoading title="Sabha topics" error={error} />;

  const t = today();
  const upcoming = fridays.filter((f) => f.date >= t);
  const next = upcoming[0];
  const rest = (showPast ? fridays : upcoming).filter((f) => f !== next);
  const field = (key) => ({ value: editing[key], onChange: (e) => setEditing({ ...editing, [key]: e.target.value }) });

  const editForm = () => (
    <form className="edit-form" onSubmit={handleSave}>
      <label className="check-row">
        <input type="checkbox" checked={editing.isEvent}
               onChange={(e) => setEditing({ ...editing, isEvent: e.target.checked })} />
        There's an event
      </label>
      {editing.isEvent ? (
        <>
          <label>Event name</label>
          <input {...field("event")} placeholder="e.g. Diwali celebration" required autoFocus />
          <label>Short description (optional)</label>
          <textarea rows={2} maxLength={500} {...field("event_description")} />
        </>
      ) : (
        <>
          <label>Topic</label>
          <input {...field("topic")} placeholder="e.g. The power of seva" autoFocus />
          <label>Short description (1–2 lines)</label>
          <textarea rows={2} maxLength={500} {...field("topic_description")} />
        </>
      )}
      <div className="actions">
        <button type="submit" className="small">Save</button>
        <button type="button" className="small secondary" onClick={() => setEditing(null)}>Cancel</button>
      </div>
    </form>
  );

  const editButton = (f) => isAdmin && editing?.date !== f.date && (
    <button className="ghost small" onClick={() => setEditing({ ...f, isEvent: !!f.event })}>
      <EditIcon size={16} /> {f.topic || f.event ? "Edit" : "Add topic"}
    </button>
  );

  // Events replace Sabha; if nobody has taken Thal yet, invite someone to.
  const needsThal = (f) => f.event && f.date >= t && thalStatus(f) === "open";
  const thalPrompt = (f) => needsThal(f) && (
    <div className="thal-prompt">
      <span>No one has booked a Thal for this event yet.</span>
      {onBookThal && <button className="small" onClick={() => onBookThal(f.date)}>Book Thal</button>}
    </div>
  );

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Sabha topics</h1>
          <p className="subtitle">Every Friday's topic and a short summary</p>
        </div>
        <PastToggle hasPast={fridays.length !== upcoming.length} showPast={showPast} setShowPast={setShowPast} />
      </div>
      <ErrorBox message={error} />

      {next && (
        <article className={`hero ${next.event ? "is-event" : ""}`}>
          <div className="hero-label">This Friday · {prettyDate(next.date)}</div>
          {editing?.date === next.date ? editForm() : (
            <>
              {next.event ? (
                <>
                  <span className="event-pill">★ Event · No Sabha</span>
                  <h2 className="hero-title">{next.event}</h2>
                  {next.event_description && <p className="hero-desc">{next.event_description}</p>}
                </>
              ) : (
                <>
                  <h2 className="hero-title">{next.topic || "Topic to be announced"}</h2>
                  {next.topic_description && <p className="hero-desc">{next.topic_description}</p>}
                </>
              )}
              {thalPrompt(next)}
              {editButton(next)}
            </>
          )}
        </article>
      )}

      <h3 className="section-label">{showPast ? "All Fridays" : "Coming up"}</h3>
      <div className="cards">
        {rest.map((f) => (
          <article key={f.date} className={`friday-card ${f.date < t ? "past" : ""} ${f.event ? "is-event" : ""}`}>
            <DateBlock day={f.date} />
            <div className="friday-body">
              {editing?.date === f.date ? editForm() : f.event ? (
                <>
                  <span className="event-pill">★ Event · No Sabha</span>
                  <h3 className="card-title">{f.event}</h3>
                  {f.event_description && <p className="card-desc">{f.event_description}</p>}
                  {thalPrompt(f)}
                </>
              ) : (
                <>
                  {f.topic ? <h3 className="card-title">{f.topic}</h3> : <p className="muted">Topic to be announced</p>}
                  {f.topic_description && <p className="card-desc">{f.topic_description}</p>}
                </>
              )}
            </div>
            <div className="friday-side">{editButton(f)}</div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function PageLoading({ title, error }) {
  return (
    <section>
      <div className="page-head"><h1>{title}</h1></div>
      <ErrorBox message={error} />
      {!error && <div className="skeleton-list">{[0, 1, 2].map((i) => <div key={i} className="skeleton" />)}</div>}
    </section>
  );
}
