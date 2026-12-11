import { useRef, useState } from "react";
import ErrorBox from "../components/ErrorBox.jsx";
import FridayCalendar, { thalStatus } from "../components/FridayCalendar.jsx";
import PageLoading from "../components/PageLoading.jsx";
import { EditIcon } from "../components/icons.jsx";
import { updateFriday } from "../lib/api.js";
import { prettyDate } from "../lib/format.js";
import { atLeast } from "../lib/roles.js";
import { today, useFridays } from "../lib/useFridays.js";

// The big card on top shows one Friday (this Friday to start with); the calendar below picks which.
// Dates are marked by whether a topic or an event has been added, so there's no long list to scroll.
const MONTHS_SHOWN = 3; // months of calendar shown before "Show more months"

const sabhaDayInfo = (f) => {
  if (f.event) return { status: "event", label: `Event: ${f.event}` };
  if (f.topic) return { status: "topic", label: `Topic: ${f.topic}` };
  return { status: "empty", label: "Topic not announced yet" };
};

export default function Sabha({ user, onBookThal }) {
  const { fridays, error, run } = useFridays();
  const [picked, setPicked] = useState(null); // date shown in the big card; null = this Friday
  const [showPast, setShowPast] = useState(false);
  const [allMonths, setAllMonths] = useState(false);
  const [editing, setEditing] = useState(null);
  const heroRef = useRef(null);
  const isAdmin = atLeast(user, "admin");

  async function handleSave(e) {
    e.preventDefault();
    const { date, topic, topic_description, isEvent, event, event_description } = editing;
    const changes = isEvent
      ? { topic, topic_description, event: event.trim(), event_description }
      : { topic, topic_description, event: "", event_description: "" };
    if (await run(() => updateFriday(date, changes))) setEditing(null);
  }

  if (!fridays) return <PageLoading title="Sabha" error={error} />;

  const t = today();
  const upcoming = fridays.filter((f) => f.date >= t);
  const next = upcoming[0] || fridays.at(-1);
  const shownDate = picked || next?.date;
  const f = fridays.find((x) => x.date === shownDate) || next;

  function pick(day) {
    setEditing(null);
    setPicked(day === next?.date ? null : day);
    heroRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // Calendar: upcoming Fridays (or all, with past), a few months at a time.
  const calendarDays = showPast ? fridays : upcoming;
  const months = [...new Set(calendarDays.map((x) => x.date.slice(0, 7)))];
  const visibleMonths = new Set(allMonths || showPast ? months : months.slice(0, MONTHS_SHOWN));
  const shownDays = calendarDays.filter((x) => visibleMonths.has(x.date.slice(0, 7)));
  const announced = upcoming.filter((x) => x.topic || x.event).length;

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

  const isNext = f?.date === next?.date && f.date >= t;
  const label = isNext ? "This Friday" : f && f.date < t ? "Past Friday" : "Coming up";
  // Events replace Sabha; if nobody has taken Thal yet, invite someone to.
  const needsThal = f && f.event && f.date >= t && thalStatus(f) === "open";

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Sabha</h1>
          <p className="subtitle">Tap a Friday in the calendar to see its topic</p>
        </div>
      </div>
      <ErrorBox message={error} />

      {f && (
        <article ref={heroRef} className={`hero ${f.event ? "is-event" : ""}`}>
          <div className="hero-label">{label} · {prettyDate(f.date)}</div>
          {editing?.date === f.date ? editForm() : (
            <>
              {f.event ? (
                <>
                  <span className="event-pill">★ Event · No Sabha</span>
                  <h2 className="hero-title">{f.event}</h2>
                  {f.event_description && <p className="hero-desc">{f.event_description}</p>}
                </>
              ) : (
                <>
                  <h2 className="hero-title">{f.topic || "Topic to be announced"}</h2>
                  {f.topic_description && <p className="hero-desc">{f.topic_description}</p>}
                </>
              )}
              {needsThal && (
                <div className="thal-prompt">
                  <span>No one has booked a Thal for this event yet.</span>
                  {onBookThal && <button className="small" onClick={() => onBookThal(f.date)}>Book Thal</button>}
                </div>
              )}
              <div className="hero-actions">
                {isAdmin && (
                  <button className="ghost small" onClick={() => setEditing({ ...f, isEvent: !!f.event })}>
                    <EditIcon size={16} /> {f.topic || f.event ? "Edit" : "Add topic or event"}
                  </button>
                )}
                {!isNext && next && next.date >= t && (
                  <button className="ghost small" onClick={() => pick(next.date)}>Back to this Friday</button>
                )}
              </div>
            </>
          )}
        </article>
      )}

      <div className="row sabha-cal-head">
        <h3 className="section-label">Fridays</h3>
        <span className="muted small-print">{announced} of {upcoming.length} upcoming announced</span>
      </div>
      <div className="cal-legend">
        <span><i className="dot topic" /> Topic added</span>
        <span><i className="star">★</i> Event (no Sabha)</span>
        <span><i className="dot empty" /> Not announced</span>
      </div>
      <div className="sabha-cal">
        <FridayCalendar fridays={shownDays} selected={f?.date} onSelect={pick} today={t} dayInfo={sabhaDayInfo} />
      </div>
      <div className="cal-more">
        {months.length > MONTHS_SHOWN && !showPast && (
          <button className="ghost small" onClick={() => setAllMonths(!allMonths)}>
            {allMonths ? "Show fewer months" : `Show all ${months.length} months`}
          </button>
        )}
        {fridays.length !== upcoming.length && (
          <button className="ghost small" onClick={() => setShowPast(!showPast)}>
            {showPast ? "Hide past Fridays" : "Show past Fridays"}
          </button>
        )}
      </div>
    </section>
  );
}
