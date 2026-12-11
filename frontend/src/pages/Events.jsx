import { useEffect, useState } from "react";
import DateBlock from "../components/DateBlock.jsx";
import ErrorBox from "../components/ErrorBox.jsx";
import { PinIcon, PlusIcon } from "../components/icons.jsx";
import { createEvent, listEvents } from "../lib/api.js";

const today = () => new Date().toISOString().slice(0, 10);
const empty = () => ({ name: "", date: today(), location: "", description: "" });

export default function Events({ isAdmin, onOpen }) {
  const [events, setEvents] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    listEvents().then(setEvents).catch((e) => setError(e.message));
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    try {
      const created = await createEvent(form);
      setForm(null);
      onOpen(created.id, true);
    } catch (err) {
      setError(err.message);
    }
  }

  const field = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Events</h1>
          <p className="subtitle">{isAdmin ? "Create events and take attendance" : "Events and who attended"}</p>
        </div>
        {isAdmin && !form && <button className="small" onClick={() => setForm(empty())}><PlusIcon size={16} /> New event</button>}
      </div>
      <ErrorBox message={error} />

      {form && (
        <form className="card" onSubmit={handleCreate}>
          <h2>New event</h2>
          <label>Name</label>
          <input {...field("name")} required autoFocus />
          <div className="grid2">
            <div><label>Date</label><input type="date" {...field("date")} required /></div>
            <div><label>Location</label><input {...field("location")} /></div>
          </div>
          <label>Description</label>
          <textarea rows={3} {...field("description")} />
          <div className="actions">
            <button type="submit">Create and take attendance</button>
            <button type="button" className="secondary" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      {events === null ? <p>Loading…</p> : events.length === 0 ? (
        <p className="muted">No events yet.{isAdmin && " Create one to start taking attendance."}</p>
      ) : (
        <div className="cards">
          {events.map((ev) => (
            <article key={ev.id} className="friday-card clickable" onClick={() => onOpen(ev.id)}
                     tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onOpen(ev.id)}>
              <DateBlock day={ev.date} />
              <div className="friday-body">
                <h3 className="card-title">{ev.name}</h3>
                {ev.location && <p className="card-desc"><PinIcon size={14} /> {ev.location}</p>}
              </div>
              <div className="friday-side">
                <span className="count-pill">{ev.present_count} attended</span>
                {isAdmin && (
                  <button type="button" className="small ghost" onClick={(e) => { e.stopPropagation(); onOpen(ev.id, true); }}>
                    Take attendance
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
