import { useEffect, useState } from "react";
import { createEvent, listEvents } from "./api.js";
import ErrorBox from "./ErrorBox.jsx";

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
      onOpen(created.id);
    } catch (err) {
      setError(err.message);
    }
  }

  const field = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  return (
    <section>
      <div className="row">
        <h1>Events</h1>
        {isAdmin && !form && <button className="small" onClick={() => setForm(empty())}>+ New event</button>}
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
        <ul className="list">
          {events.map((ev) => (
            <li key={ev.id} className="list-item clickable" onClick={() => onOpen(ev.id)}>
              <div>
                <strong>{ev.name}</strong>
                <div className="muted">{ev.date}{ev.location && ` · ${ev.location}`}</div>
              </div>
              <span className="count">{ev.present_count} present</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
