import { useEffect, useState } from "react";
import { useDialog } from "../components/Dialog.jsx";
import ErrorBox from "../components/ErrorBox.jsx";
import { PlusIcon, SearchIcon } from "../components/icons.jsx";
import { createMember, deleteMember, listMembers, updateMember } from "../lib/api.js";
import { formatPhone } from "../lib/format.js";

const empty = { name: "", email: "", phone: "", notes: "" };

export default function Members({ isAdmin }) {
  const [members, setMembers] = useState(null);
  const [form, setForm] = useState(null); // { id?, ...fields }
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const { confirm } = useDialog();

  const load = () => listMembers().then(setMembers).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  async function handleSave(e) {
    e.preventDefault();
    setError("");
    try {
      const { id, ...fields } = form;
      if (id) await updateMember(id, fields);
      else await createMember(fields);
      setForm(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(m) {
    if (!(await confirm({ title: `Delete ${m.name}?`, message: "They will also be removed from all attendance lists.",
                          confirmLabel: "Delete", danger: true }))) return;
    try {
      await deleteMember(m.id);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  const field = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });
  const q = search.trim().toLowerCase();
  const shown = (members || []).filter(
    (m) => !q || [m.name, m.email, m.phone].some((v) => v.toLowerCase().includes(q))
  );

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Members</h1>
          <p className="subtitle">{members ? `${members.length} people` : "Everyone in the community"}</p>
        </div>
        {isAdmin && !form && <button className="small" onClick={() => setForm({ ...empty })}><PlusIcon size={16} /> Add member</button>}
      </div>
      <ErrorBox message={error} />

      {form && (
        <form className="card" onSubmit={handleSave}>
          <h2>{form.id ? "Edit member" : "Add member"}</h2>
          <label>Full name</label>
          <input {...field("name")} required autoFocus />
          <div className="grid2">
            <div><label>Email</label><input type="email" {...field("email")} /></div>
            <div><label>Phone</label><input type="tel" {...field("phone")} /></div>
          </div>
          <label>Notes</label>
          <textarea rows={2} {...field("notes")} />
          <div className="actions">
            <button type="submit">Save</button>
            <button type="button" className="secondary" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      {members === null ? <p>Loading…</p> : members.length === 0 ? (
        <p className="muted">No members yet.{isAdmin && " Add them here; Excel import is coming."}</p>
      ) : (
        <>
          <div className="search"><SearchIcon size={18} /><input placeholder="Search by name, email or phone" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <ul className="list">
            {shown.map((m) => (
              <li key={m.id} className="list-item">
                <div>
                  <strong>{m.name}</strong>
                  <div className="muted">{[m.email, formatPhone(m.phone)].filter(Boolean).join(" · ")}</div>
                  {m.notes && <div className="muted">{m.notes}</div>}
                </div>
                {isAdmin && (
                  <span className="actions">
                    <button className="small secondary" onClick={() => setForm({ ...m })}>Edit</button>
                    <button className="small danger" onClick={() => handleDelete(m)}>Delete</button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
