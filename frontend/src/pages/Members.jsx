import { useEffect, useState } from "react";
import CellInput from "../components/CellInput.jsx";
import { useDialog } from "../components/Dialog.jsx";
import ErrorBox from "../components/ErrorBox.jsx";
import Modal from "../components/Modal.jsx";
import { CheckIcon, EditIcon, PlusIcon, SearchIcon, TrashIcon } from "../components/icons.jsx";
import {
  bulkDeleteMembers, bulkUpdateMembers, createMember, deleteMember, getMember, importMembers,
  listAdminNames, listMembers, updateMember,
} from "../lib/api.js";
import { formatPhone, prettyDate } from "../lib/format.js";

// Members: everyone sees name cards (tap one for details) and can write notes on anyone.
// Admins also get a Follow-ups view (Follow-up 1 free text, Follow-up 2 one of the admins),
// Bulk add from a CSV / Excel file, and Select to edit or delete several people at once.
// Everyone else can add, edit and remove only themselves.
const empty = { name: "", phone: "", email: "", location: "", notes: "" };
const sortByName = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
const initials = (name) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");

export default function Members({ isAdmin }) {
  const [members, setMembers] = useState(null);
  const [admins, setAdmins] = useState([]);
  const [view, setView] = useState("cards"); // "cards" or "followups" (admins)
  const [search, setSearch] = useState("");
  const [fu2Filter, setFu2Filter] = useState(""); // "", "none" or an admin's name
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const [form, setForm] = useState(null); // add / edit one member
  const [openId, setOpenId] = useState(null); // member whose details are shown
  const [bulkEdit, setBulkEdit] = useState(false);
  const [bulkAdd, setBulkAdd] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const { confirm } = useDialog();

  const load = () => listMembers().then((list) => setMembers(sortByName(list))).catch((e) => setError(e.message));
  useEffect(() => {
    load();
    if (isAdmin) listAdminNames().then(setAdmins).catch(() => {});
  }, [isAdmin]);

  const me = (members || []).find((m) => m.mine);
  const canManage = (m) => isAdmin || m.mine;

  async function run(action, message) {
    setError("");
    setNotice("");
    try {
      await action();
      if (message) setNotice(message);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }

  // Saves one field and updates that member in place.
  async function saveField(m, changes) {
    try {
      const updated = await updateMember(m.id, changes);
      setMembers((list) => sortByName(list.map((x) => (x.id === m.id ? updated : x))));
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    const { id, mine, followup1, followup2, ...fields } = form;
    const ok = await run(() => (id ? updateMember(id, fields) : createMember(fields)), id ? "Saved." : `Added ${fields.name}.`);
    if (ok) { setForm(null); load(); }
  }

  async function handleDelete(m) {
    const self = m.mine && !isAdmin;
    if (!(await confirm({ title: self ? "Remove yourself?" : `Delete ${m.name}?`,
                          message: `${self ? "You" : "They"} will be removed from the members list and all attendance lists.`,
                          confirmLabel: self ? "Remove" : "Delete", danger: true }))) return;
    if (await run(() => deleteMember(m.id), self ? "You were removed." : `Deleted ${m.name}.`)) { setOpenId(null); load(); }
  }

  // ----- Select -----
  function stopSelecting() { setSelecting(false); setSelected(new Set()); }
  function toggle(id) {
    setSelected((s) => { const next = new Set(s); next.has(id) ? next.delete(id) : next.add(id); return next; });
  }
  const chosen = (members || []).filter((m) => selected.has(m.id));

  function editSelected() {
    if (chosen.length === 1) setForm({ ...chosen[0] });
    else setBulkEdit(true);
  }

  async function deleteSelected() {
    const n = chosen.length;
    if (!(await confirm({ title: `Delete ${n} member${n === 1 ? "" : "s"}?`,
                          message: `${chosen.slice(0, 5).map((m) => m.name).join(", ")}${n > 5 ? ` and ${n - 5} more` : ""} will be removed from the members list and all attendance lists. This can't be undone.`,
                          confirmLabel: "Delete", danger: true }))) return;
    if (await run(() => bulkDeleteMembers(chosen.map((m) => m.id)), `Deleted ${n} member${n === 1 ? "" : "s"}.`)) {
      stopSelecting();
      load();
    }
  }

  // ----- What to show -----
  const q = search.trim().toLowerCase();
  let shown = (members || []).filter((m) => !q || m.name.toLowerCase().includes(q));
  if (view === "followups" && fu2Filter) {
    shown = shown.filter((m) => (fu2Filter === "none" ? !m.followup2 : m.followup2 === fu2Filter));
  }
  const allShownSelected = shown.length > 0 && shown.every((m) => selected.has(m.id));
  function selectAllShown() {
    setSelected((s) => {
      const next = new Set(s);
      shown.forEach((m) => (allShownSelected ? next.delete(m.id) : next.add(m.id)));
      return next;
    });
  }
  const openOrToggle = (m) => (selecting ? toggle(m.id) : setOpenId(m.id));

  return (
    <section className={selecting ? "is-selecting" : ""}>
      <div className="page-head">
        <div>
          <h1>Members</h1>
          <p className="subtitle">{members ? `${members.length} people · tap a name for details` : "Everyone in the community"}</p>
        </div>
      </div>

      {members && !selecting && (
        <div className="member-actions">
          {isAdmin ? (
            <>
              <button className="small" onClick={() => { setError(""); setForm({ ...empty }); }}><PlusIcon size={16} /> Add member</button>
              <button className="small secondary" onClick={() => { setError(""); setBulkAdd(true); }}>Bulk add</button>
              {members.length > 0 && <button className="small ghost" onClick={() => setSelecting(true)}>Select</button>}
            </>
          ) : me ? (
            <button className="small" onClick={() => setForm({ ...me })}><EditIcon size={16} /> Edit my details</button>
          ) : (
            <button className="small" onClick={() => setForm({ ...empty })}><PlusIcon size={16} /> Add myself</button>
          )}
        </div>
      )}

      <ErrorBox message={error} />
      {notice && <div className="notice">{notice}</div>}

      {isAdmin && members && members.length > 0 && (
        <div className="segmented" role="tablist" aria-label="Members view">
          <button role="tab" aria-selected={view === "cards"} className={view === "cards" ? "on" : ""} onClick={() => setView("cards")}>Members</button>
          <button role="tab" aria-selected={view === "followups"} className={view === "followups" ? "on" : ""} onClick={() => setView("followups")}>Follow-ups</button>
        </div>
      )}

      {members === null ? <p>Loading…</p> : members.length === 0 ? (
        <p className="muted">No members yet.{isAdmin && " Use Add member or Bulk add to fill the list."}</p>
      ) : (
        <>
          <div className="member-tools">
            <div className="search"><SearchIcon size={18} /><input placeholder="Search by name" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
            {view === "followups" && (
              <select className="fu-filter" value={fu2Filter} onChange={(e) => setFu2Filter(e.target.value)} aria-label="Filter by Follow-up 2">
                <option value="">Follow-up 2: everyone</option>
                <option value="none">Follow-up 2: not assigned</option>
                {admins.map((a) => <option key={a} value={a}>Follow-up 2: {a}</option>)}
              </select>
            )}
          </div>

          {selecting && (
            <div className="select-bar">
              <span className="select-count">{selected.size} selected</span>
              <button className="small ghost" onClick={selectAllShown}>{allShownSelected ? "Unselect all" : "Select all"}</button>
              <span className="select-actions">
                <button className="small secondary" disabled={!selected.size} onClick={editSelected}><EditIcon size={16} /> Edit</button>
                <button className="small danger" disabled={!selected.size} onClick={deleteSelected}><TrashIcon size={16} /> Delete</button>
                <button className="small" onClick={stopSelecting}>Done</button>
              </span>
            </div>
          )}

          {shown.length === 0 ? <p className="muted">No one matches.</p> : view === "cards" ? (
            <ul className="member-grid">
              {shown.map((m) => (
                <li key={m.id}>
                  <button type="button" className={`member-card ${selected.has(m.id) ? "selected" : ""} ${m.mine ? "mine" : ""}`}
                          onClick={() => openOrToggle(m)} aria-pressed={selecting ? selected.has(m.id) : undefined}>
                    {selecting ? (
                      <span className={`select-tick ${selected.has(m.id) ? "on" : ""}`} aria-hidden="true">
                        {selected.has(m.id) && <CheckIcon size={16} />}
                      </span>
                    ) : <span className="avatar" aria-hidden="true">{initials(m.name)}</span>}
                    <span className="member-card-name">{m.name}</span>
                    {m.mine && <span className="badge">You</span>}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <FollowUps members={shown} admins={admins} selecting={selecting} selected={selected}
                       onToggle={toggle} onOpen={(m) => setOpenId(m.id)} onSave={saveField} />
          )}
        </>
      )}

      {openId && !form && (
        <MemberDetails id={openId} isAdmin={isAdmin} canManage={canManage} onClose={() => setOpenId(null)}
                       onEdit={(m) => { setError(""); setForm({ ...m }); }} onDelete={handleDelete}
                       onNotesSaved={(m) => setMembers((list) => list.map((x) => (x.id === m.id ? { ...x, notes: m.notes } : x)))} />
      )}

      {form && (
        <Modal title={form.id ? (form.mine && !isAdmin ? "Edit my details" : "Edit member") : isAdmin ? "Add member" : "Add myself"}
               onClose={() => setForm(null)}>
          <MemberForm form={form} setForm={setForm} isAdmin={isAdmin} error={error}
                      onSubmit={handleSave} onCancel={() => setForm(null)} />
        </Modal>
      )}

      {bulkEdit && (
        <BulkEdit members={chosen} admins={admins} onClose={() => setBulkEdit(false)}
                  onDone={(n) => { setBulkEdit(false); setNotice(`Updated ${n} member${n === 1 ? "" : "s"}.`); stopSelecting(); load(); }} />
      )}

      {bulkAdd && (
        <BulkAdd onClose={() => setBulkAdd(false)}
                 onDone={(n) => { setBulkAdd(false); setNotice(`Added ${n} member${n === 1 ? "" : "s"}.`); load(); }} />
      )}
    </section>
  );
}

// Admins only: Name | Follow-up 1 (anyone's name, typed) | Follow-up 2 (one of the admins).
function FollowUps({ members, admins, selecting, selected, onToggle, onOpen, onSave }) {
  return (
    <div className="sheet-wrap">
      <table className="thal-sheet followups-sheet">
        <thead>
          <tr>
            {selecting && <th className="col-check" aria-label="Selected" />}
            <th className="col-name">Name</th>
            <th>Follow-up 1</th>
            <th>Follow-up 2</th>
          </tr>
        </thead>
        <tbody>
          {members.map((m) => (
            <tr key={m.id} className={selected.has(m.id) ? "selected" : ""}>
              {selecting && (
                <td className="col-check">
                  <input type="checkbox" checked={selected.has(m.id)} onChange={() => onToggle(m.id)} aria-label={`Select ${m.name}`} />
                </td>
              )}
              <td className="col-name">
                <button type="button" className="name-link" onClick={() => (selecting ? onToggle(m.id) : onOpen(m))}>{m.name}</button>
              </td>
              <td data-label="Follow-up 1">
                <CellInput value={m.followup1} label={`Follow-up 1 for ${m.name}`} placeholder="Add a name…"
                           onSave={(followup1) => onSave(m, { followup1 })} />
              </td>
              <td data-label="Follow-up 2">
                <AdminSelect value={m.followup2} admins={admins} label={`Follow-up 2 for ${m.name}`}
                             onSave={(followup2) => onSave(m, { followup2 })} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AdminSelect({ value, admins, label, onSave }) {
  const [saving, setSaving] = useState(false);
  // Keep showing an older value even if that person is no longer an admin.
  const options = value && !admins.includes(value) ? [...admins, value] : admins;
  return (
    <select className="cell-select" value={value || ""} aria-label={label} disabled={saving}
            onChange={async (e) => { setSaving(true); await onSave(e.target.value); setSaving(false); }}>
      <option value="">— Not assigned —</option>
      {options.map((a) => <option key={a} value={a}>{a}</option>)}
    </select>
  );
}

function MemberDetails({ id, isAdmin, canManage, onClose, onEdit, onDelete, onNotesSaved }) {
  const [data, setData] = useState(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    getMember(id).then((d) => { setData(d); setNotes(d.member.notes || ""); }).catch((e) => setError(e.message));
  }, [id]);

  async function saveNotes() {
    setSaving(true);
    setError("");
    try {
      const m = await updateMember(id, { notes });
      setData((d) => ({ ...d, member: { ...d.member, notes: m.notes } }));
      onNotesSaved(m);
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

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
          </dl>
          <label htmlFor="member-notes" className="sheet-label">Notes</label>
          <textarea id="member-notes" rows={3} maxLength={1000} value={notes} placeholder="Anyone can add a note"
                    onChange={(e) => setNotes(e.target.value)} />
          {notes.trim() !== (m.notes || "").trim() || saved ? (
            <div className="actions notes-actions">
              <button className="small" disabled={saving || saved} onClick={saveNotes}>{saved ? "Saved ✓" : saving ? "Saving…" : "Save note"}</button>
            </div>
          ) : null}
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
      <label>Notes</label>
      <textarea rows={2} {...field("notes")} maxLength={1000} />
      {!isAdmin && form.mine && (
        <p className="muted small-print">Your email is your username for logging in.</p>
      )}
      <div className="actions">
        <button type="submit">Save</button>
        <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

// Admins: set location / follow-ups on several selected members at once. Blank = leave as it is.
function BulkEdit({ members, admins, onClose, onDone }) {
  const [changes, setChanges] = useState({ location: "", followup1: "", followup2: "keep" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const body = {};
    if (changes.location.trim()) body.location = changes.location;
    if (changes.followup1.trim()) body.followup1 = changes.followup1;
    if (changes.followup2 !== "keep") body.followup2 = changes.followup2;
    if (!Object.keys(body).length) { setError("Fill in at least one thing to change."); return; }
    setSaving(true);
    try {
      const r = await bulkUpdateMembers(members.map((m) => m.id), body);
      onDone(r.updated);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  const field = (key) => ({ value: changes[key], onChange: (e) => setChanges({ ...changes, [key]: e.target.value }) });
  return (
    <Modal title={`Edit ${members.length} members`} subtitle="Anything left blank stays as it is" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <ErrorBox message={error} />
        <p className="muted small-print">{members.map((m) => m.name).join(", ")}</p>
        <label>Location</label>
        <input {...field("location")} placeholder="Leave blank to keep" />
        <label>Follow-up 1</label>
        <input {...field("followup1")} placeholder="Leave blank to keep" maxLength={500} />
        <label>Follow-up 2</label>
        <select {...field("followup2")}>
          <option value="keep">Keep as it is</option>
          <option value="">— Not assigned —</option>
          {admins.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <div className="actions">
          <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
          <button type="button" className="secondary" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

const TEMPLATE = "Name,Number,Email,Location,Notes,Follow-up 1,Follow-up 2\nRavi Patel,7325551234,ravi@example.com,\"Edison, NJ\",,,\n";

// Admins: upload a CSV or Excel file, check what will be added, then add them all.
function BulkAdd({ onClose, onDone }) {
  const [file, setFile] = useState(null); // { filename, content }
  const [preview, setPreview] = useState(null); // { ready, skipped }
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function readFile(e) {
    const f = e.target.files?.[0];
    setError("");
    setPreview(null);
    if (!f) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const content = String(reader.result).split(",")[1] || "";
      const picked = { filename: f.name, content };
      setFile(picked);
      setBusy(true);
      try {
        setPreview(await importMembers(picked, false));
      } catch (err) {
        setError(err.message);
      } finally {
        setBusy(false);
      }
    };
    reader.onerror = () => setError("Couldn't read that file.");
    reader.readAsDataURL(f);
  }

  async function add() {
    setBusy(true);
    setError("");
    try {
      const r = await importMembers(file, true);
      onDone(r.added);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const templateHref = `data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`;
  return (
    <Modal title="Bulk add members" subtitle="Upload a .csv or Excel (.xlsx) file" onClose={onClose}>
      <ErrorBox message={error} />
      <p className="small-print">
        The first row must be headings. Recognised columns: <strong>Name</strong> (or First name + Last name),
        Number, Email, Location, Notes, Follow-up 1, Follow-up 2. People already in the list are skipped.{" "}
        <a href={templateHref} download="members-template.csv">Download a template</a>
      </p>
      <input type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
             onChange={readFile} disabled={busy} />
      {busy && !preview && <p className="muted">Checking the file…</p>}
      {preview && (
        <>
          <p className="sheet-label">Ready to add ({preview.ready.length})</p>
          {preview.ready.length === 0 ? <p className="muted">No new members in this file.</p> : (
            <ul className="plain-list import-list">
              {preview.ready.map((m, i) => (
                <li key={i}><strong>{m.name}</strong> <span className="muted">{[formatPhone(m.phone), m.email, m.location].filter(Boolean).join(" · ")}</span></li>
              ))}
            </ul>
          )}
          {preview.skipped.length > 0 && (
            <>
              <p className="sheet-label">Skipped ({preview.skipped.length})</p>
              <ul className="plain-list import-list skipped">
                {preview.skipped.map((s, i) => (
                  <li key={i}>{s.row && <span className="muted">Row {s.row}: </span>}<strong>{s.name || "(no name)"}</strong> — {s.reason}</li>
                ))}
              </ul>
            </>
          )}
          <div className="actions">
            <button disabled={busy || preview.ready.length === 0} onClick={add}>
              {busy ? "Adding…" : `Add ${preview.ready.length} member${preview.ready.length === 1 ? "" : "s"}`}
            </button>
            <button className="secondary" onClick={onClose}>Cancel</button>
          </div>
        </>
      )}
    </Modal>
  );
}
