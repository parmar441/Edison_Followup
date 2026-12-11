import { useEffect, useState } from "react";
import CellInput from "../components/CellInput.jsx";
import { useDialog } from "../components/Dialog.jsx";
import ErrorBox from "../components/ErrorBox.jsx";
import Modal from "../components/Modal.jsx";
import { EditIcon, PlusIcon, SearchIcon } from "../components/icons.jsx";
import { createMember, deleteMember, getMember, listMembers, updateMember } from "../lib/api.js";
import { formatPhone, prettyDate } from "../lib/format.js";

// Members sheet: Name | Number | Email | Location | Follow-up 1 & 2 | Notes.
// Everyone sees it and can write notes on anyone. Admins fill in follow-ups and can add, edit
// and delete anyone; everyone else can add, edit and delete only their own record.
const empty = { name: "", phone: "", email: "", location: "", followup1: "", followup2: "", notes: "" };

export default function Members({ isAdmin }) {
  const [members, setMembers] = useState(null);
  const [form, setForm] = useState(null); // { id?, ...fields } while adding or editing
  const [openId, setOpenId] = useState(null); // member whose details are shown
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const { confirm } = useDialog();

  const load = () => listMembers().then(setMembers).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const me = (members || []).find((m) => m.mine);
  const canManage = (m) => isAdmin || m.mine;

  // Saves one cell (notes for anyone, follow-ups for admins) and updates the row in place.
  async function saveCell(m, changes) {
    try {
      const updated = await updateMember(m.id, changes);
      setMembers((list) => list.map((x) => (x.id === m.id ? updated : x)));
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setError("");
    try {
      const { id, mine, ...fields } = form;
      if (!isAdmin) { delete fields.followup1; delete fields.followup2; }
      if (id) await updateMember(id, fields);
      else await createMember(fields);
      setForm(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(m) {
    const self = m.mine && !isAdmin;
    if (!(await confirm({ title: self ? "Remove yourself?" : `Delete ${m.name}?`,
                          message: `${self ? "You" : "They"} will be removed from the members list and all attendance lists.`,
                          confirmLabel: self ? "Remove" : "Delete", danger: true }))) return;
    try {
      await deleteMember(m.id);
      setOpenId(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  const q = search.trim().toLowerCase();
  const shown = (members || []).filter(
    (m) => !q || [m.name, m.email, m.phone, m.location].some((v) => (v || "").toLowerCase().includes(q))
  );

  let addButton = null;
  if (members && !form) {
    if (isAdmin) addButton = <button className="small" onClick={() => setForm({ ...empty })}><PlusIcon size={16} /> Add member</button>;
    else if (me) addButton = <button className="small" onClick={() => setForm({ ...me })}><EditIcon size={16} /> Edit my details</button>;
    else addButton = <button className="small" onClick={() => setForm({ ...empty })}><PlusIcon size={16} /> Add myself</button>;
  }

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Members</h1>
          <p className="subtitle">{members ? `${members.length} people · tap a name for details` : "Everyone in the community"}</p>
        </div>
        {addButton}
      </div>
      <ErrorBox message={error} />

      {members === null ? <p>Loading…</p> : members.length === 0 ? (
        <p className="muted">No members yet.</p>
      ) : (
        <>
          <div className="search"><SearchIcon size={18} /><input placeholder="Search by name, number, email or location" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <div className="sheet-wrap">
            <table className="thal-sheet members-sheet">
              <thead>
                <tr>
                  <th rowSpan={2} className="col-name">Name</th>
                  <th rowSpan={2} className="col-phone">Number</th>
                  <th rowSpan={2}>Email</th>
                  <th rowSpan={2}>Location</th>
                  <th colSpan={2} className="col-group">Follow-up <span className="th-hint">(admins)</span></th>
                  <th rowSpan={2} className="col-notes">Notes</th>
                </tr>
                <tr>
                  <th className="col-fu">Follow-up 1</th>
                  <th className="col-fu">Follow-up 2</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((m) => (
                  <tr key={m.id} className={m.mine ? "mine" : ""}>
                    <td className="col-name">
                      <button type="button" className="name-link" onClick={() => setOpenId(m.id)}>{m.name}</button>
                      {m.mine && <span className="badge">You</span>}
                    </td>
                    <td className="col-phone" data-label="Number">{m.phone ? <a href={`tel:${m.phone}`}>{formatPhone(m.phone)}</a> : <span className="muted">—</span>}</td>
                    <td data-label="Email">{m.email ? <a href={`mailto:${m.email}`}>{m.email}</a> : <span className="muted">—</span>}</td>
                    <td data-label="Location">
                      {canManage(m) ? (
                        <CellInput value={m.location} label={`Location for ${m.name}`} placeholder="Add location…"
                                   onSave={(location) => saveCell(m, { location })} />
                      ) : <span className="cell-text">{m.location || <span className="muted">—</span>}</span>}
                    </td>
                    {["followup1", "followup2"].map((f, i) => (
                      <td key={f} className="col-fu" data-label={`Follow-up ${i + 1}`}>
                        {isAdmin ? (
                          <CellInput value={m[f]} label={`Follow-up ${i + 1} for ${m.name}`} placeholder="Add…"
                                     onSave={(v) => saveCell(m, { [f]: v })} />
                        ) : <span className="cell-text">{m[f] || <span className="muted">—</span>}</span>}
                      </td>
                    ))}
                    <td className="col-notes" data-label="Notes">
                      <CellInput value={m.notes} label={`Notes for ${m.name}`} placeholder="Add note…" maxLength={1000}
                                 onSave={(notes) => saveCell(m, { notes })} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {shown.length === 0 && <p className="muted">No one matches “{search}”.</p>}
        </>
      )}

      {openId && !form && (
        <MemberDetails id={openId} isAdmin={isAdmin} onClose={() => setOpenId(null)}
                       onEdit={(m) => setForm({ ...m })} onDelete={handleDelete} canManage={canManage} />
      )}

      {form && (
        <Modal title={form.id ? (form.mine && !isAdmin ? "Edit my details" : "Edit member") : isAdmin ? "Add member" : "Add myself"}
               onClose={() => setForm(null)}>
          <MemberForm form={form} setForm={setForm} isAdmin={isAdmin} error={error}
                      onSubmit={handleSave} onCancel={() => setForm(null)} />
        </Modal>
      )}
    </section>
  );
}

function MemberDetails({ id, isAdmin, onClose, onEdit, onDelete, canManage }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { getMember(id).then(setData).catch((e) => setError(e.message)); }, [id]);

  const m = data?.member;
  const row = (label, value) => (
    <div className="detail-row"><dt>{label}</dt><dd>{value || <span className="muted">—</span>}</dd></div>
  );

  return (
    <Modal title={m ? m.name : "Member"} subtitle={m?.mine ? "This is you" : undefined} onClose={onClose}>
      <ErrorBox message={error} />
      {!data ? !error && <p>Loading…</p> : (
        <>
          <dl className="details">
            {row("Number", m.phone && <a href={`tel:${m.phone}`}>{formatPhone(m.phone)}</a>)}
            {row("Email", m.email && <a href={`mailto:${m.email}`}>{m.email}</a>)}
            {row("Location", m.location)}
            {row("Follow-up 1", m.followup1)}
            {row("Follow-up 2", m.followup2)}
            {row("Notes", m.notes)}
          </dl>
          <p className="sheet-label">Events attended ({data.events.length})</p>
          {data.events.length === 0 ? <p className="muted">None yet.</p> : (
            <ul className="plain-list">
              {data.events.map((e) => <li key={e.id}><strong>{e.name}</strong> <span className="muted">· {prettyDate(e.date)}</span></li>)}
            </ul>
          )}
          {canManage(m) && (
            <div className="actions">
              <button className="small secondary" onClick={() => onEdit(m)}><EditIcon size={16} /> Edit</button>
              <button className="small danger" onClick={() => onDelete(m)}>{m.mine && !isAdmin ? "Remove me" : "Delete"}</button>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}

function MemberForm({ form, setForm, isAdmin, error, onSubmit, onCancel }) {
  const field = (key) => ({ value: form[key] || "", onChange: (e) => setForm({ ...form, [key]: e.target.value }) });
  return (
    <form onSubmit={onSubmit}>
      <ErrorBox message={error} />
      <label>Full name</label>
      <input {...field("name")} required autoFocus />
      <div className="grid2">
        <div><label>Number</label><input type="tel" {...field("phone")} /></div>
        <div><label>Email</label><input type="email" {...field("email")} /></div>
      </div>
      <label>Location</label>
      <input {...field("location")} placeholder="e.g. Edison, NJ" />
      {isAdmin && (
        <div className="grid2">
          <div><label>Follow-up 1</label><input {...field("followup1")} maxLength={500} /></div>
          <div><label>Follow-up 2</label><input {...field("followup2")} maxLength={500} /></div>
        </div>
      )}
      <label>Notes</label>
      <textarea rows={2} {...field("notes")} maxLength={1000} />
      {!isAdmin && form.mine && (
        <p className="muted small-print">If you sign in with Google, keep your email the same as your Google account.</p>
      )}
      <div className="actions">
        <button type="submit">Save</button>
        <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
