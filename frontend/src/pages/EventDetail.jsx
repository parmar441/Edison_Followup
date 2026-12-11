import { useEffect, useState } from "react";
import { useDialog } from "../components/Dialog.jsx";
import ErrorBox from "../components/ErrorBox.jsx";
import { deleteEvent, getEvent, setAttendance, updateEvent } from "../lib/api.js";
import { formatPhone } from "../lib/format.js";

export default function EventDetail({ id, isAdmin, startTaking = false, onBack }) {
  const [data, setData] = useState(null);
  const [taking, setTaking] = useState(startTaking); // attendance checklist open
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const { confirm } = useDialog();

  useEffect(() => {
    getEvent(id).then(setData).catch((e) => setError(e.message));
  }, [id]);

  async function toggle(member) {
    const present = !member.present;
    // Update right away; roll back if the server refuses.
    const apply = (value) => setData((d) => ({
      ...d,
      members: d.members.map((m) => (m.id === member.id ? { ...m, present: value } : m)),
    }));
    apply(present);
    try {
      await setAttendance(id, member.id, present);
    } catch (err) {
      apply(!present);
      setError(err.message);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    try {
      const event = await updateEvent(id, editing);
      setData((d) => ({ ...d, event }));
      setEditing(null);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete() {
    if (!(await confirm({ title: "Delete event?", message: `"${data.event.name}" and its attendance will be deleted. This can't be undone.`,
                          confirmLabel: "Delete", danger: true }))) return;
    try {
      await deleteEvent(id);
      onBack();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!data) return <section><button className="back" onClick={onBack}>← Events</button><ErrorBox message={error} />{!error && <p>Loading…</p>}</section>;

  const { event, members } = data;
  const presentCount = members.filter((m) => m.present).length;
  const q = search.trim().toLowerCase();
  const shown = q
    ? members.filter((m) => [m.name, m.email, m.phone].some((v) => v.toLowerCase().includes(q)))
    : members;
  const field = (key) => ({ value: editing[key], onChange: (e) => setEditing({ ...editing, [key]: e.target.value }) });

  return (
    <section>
      <button className="back" onClick={onBack}>← Events</button>
      <ErrorBox message={error} />

      {editing ? (
        <form className="card" onSubmit={handleSave}>
          <h2>Edit event</h2>
          <label>Name</label>
          <input {...field("name")} required />
          <div className="grid2">
            <div><label>Date</label><input type="date" {...field("date")} required /></div>
            <div><label>Location</label><input {...field("location")} /></div>
          </div>
          <label>Description</label>
          <textarea rows={3} {...field("description")} />
          <div className="actions">
            <button type="submit">Save</button>
            <button type="button" className="secondary" onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </form>
      ) : (
        <>
          <div className="page-head">
            <h1>{event.name}</h1>
            {isAdmin && (
              <span className="actions">
                <button className="small secondary" onClick={() => setEditing(event)}>Edit</button>
                <button className="small danger" onClick={handleDelete}>Delete</button>
              </span>
            )}
          </div>
          <p className="muted">
            {event.date}{event.location && ` · ${event.location}`} · created by {event.created_by}
          </p>
          {event.description && <p>{event.description}</p>}
        </>
      )}

      {!isAdmin ? (
        <>
          <h2>Who attended ({members.length})</h2>
          {members.length === 0 ? <p className="muted">No attendance recorded yet.</p> : (
            <ul className="list">
              {members.map((m) => <li key={m.id} className="list-item">{m.name}</li>)}
            </ul>
          )}
        </>
      ) : (
      <>
      <div className="attendance-bar">
        <h2>Attendance <span className="count">{presentCount} / {members.length} present</span></h2>
        {members.length > 0 && (
          <button className={`small ${taking ? "" : "secondary"}`} onClick={() => { setTaking(!taking); setSearch(""); }}>
            {taking ? "Done" : "Take attendance"}
          </button>
        )}
      </div>
      {members.length === 0 ? (
        <p className="muted">No members yet. Add them in the Members tab, then take attendance here.</p>
      ) : taking ? (
        <>
          <p className="muted">Tap each person who is here. Changes save right away.</p>
          <input placeholder="Search by name, email or phone" value={search} onChange={(e) => setSearch(e.target.value)} />
          <ul className="list">
            {shown.map((m) => (
              <li key={m.id} className={`list-item clickable ${m.present ? "present" : ""}`} onClick={() => toggle(m)}>
                <div>
                  <strong>{m.name}</strong>
                  <div className="muted">{[formatPhone(m.phone), m.email, m.location].filter(Boolean).join(" · ")}</div>
                </div>
                <input type="checkbox" checked={m.present} readOnly aria-label={`${m.name} present`} />
              </li>
            ))}
          </ul>
        </>
      ) : presentCount === 0 ? (
        <p className="muted">No attendance taken yet. Tap “Take attendance” to mark who came.</p>
      ) : (
        <ul className="list">
          {members.filter((m) => m.present).map((m) => <li key={m.id} className="list-item">{m.name}</li>)}
        </ul>
      )}
      </>
      )}
    </section>
  );
}
