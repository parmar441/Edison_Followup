import { useState } from "react";
import { cancelThal, decideThal, requestThal, updateFriday } from "./api.js";
import { useDialog } from "./Dialog.jsx";
import ErrorBox from "./ErrorBox.jsx";
import FridayCalendar, { CalendarLegend } from "./FridayCalendar.jsx";
import { prettyDate } from "./format.js";
import { CheckIcon, EditIcon, TrashIcon, UndoIcon, XIcon } from "./icons.jsx";
import Modal from "./Modal.jsx";
import { PageLoading } from "./Sabha.jsx";
import { atLeast } from "./roles.js";
import { today, useFridays } from "./useFridays.js";

const STATUS_LABEL = { pending: "Waiting for approval", approved: "Approved", rejected: "Not approved" };

export default function Thal({ user }) {
  const { fridays, error, setError, run } = useFridays();
  const { confirm } = useDialog();
  const [open, setOpen] = useState(null); // date whose pop-up is showing
  const [person, setPerson] = useState(null); // booking form: { name, phone, email }
  const [menuEdit, setMenuEdit] = useState(null); // menu text while editing
  const [notice, setNotice] = useState("");
  const isAdmin = atLeast(user, "admin");
  const isSuper = atLeast(user, "superadmin");

  function openDay(day) {
    // Members book for themselves by default; admins usually book for someone else.
    const self = !isAdmin && /^\d{10}$/.test(user.username);
    setError("");
    setNotice("");
    setMenuEdit(null);
    setPerson({ name: self ? user.name : "", phone: self ? user.username : "", email: "" });
    setOpen(day);
  }

  async function handleBook(e) {
    e.preventDefault();
    if (await run(() => requestThal(open, person))) {
      setNotice(`Thal requested for ${person.name}. An admin will confirm it.`);
      setPerson({ name: "", phone: "", email: "" });
    }
  }

  async function handleMenu(e) {
    e.preventDefault();
    if (await run(() => updateFriday(open, { menu: menuEdit }))) setMenuEdit(null);
  }

  async function handleRemove(b) {
    const ok = await confirm({ title: "Remove Thal request?", message: `${b.name}'s request for this Friday will be removed.`,
                               confirmLabel: "Remove", danger: true });
    if (ok) run(() => cancelThal(open, b.id));
  }

  if (!fridays) return <PageLoading title="Thal" error={error} />;

  const t = today();
  const selected = fridays.find((f) => f.date === open);
  const past = selected && selected.date < t;
  const field = (key) => ({ value: person[key], onChange: (e) => setPerson({ ...person, [key]: e.target.value }) });

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Thal</h1>
          <p className="subtitle">Book a Thal for Sabha Events.</p>
        </div>
      </div>
      {!selected && <ErrorBox message={error} />}
      <CalendarLegend />
      <p className="muted cal-hint">Tap a Friday to see who's booked and to book a Thal.</p>
      <FridayCalendar fridays={fridays} selected={open} onSelect={openDay} today={t} />

      {selected && (
        <Modal title={prettyDate(selected.date)} subtitle={past ? "This Friday has passed" : "Thal for this Friday"}
               onClose={() => setOpen(null)}>
          <ErrorBox message={error} />
          {notice && <div className="notice">{notice}</div>}

          <h3 className="sheet-label">Booked by</h3>
          <div className="chips">
            {selected.bookings.length === 0 && <span className="muted">No one has booked yet.</span>}
            {selected.bookings.map((b) => (
              <span key={b.id} className={`chip ${b.status}`}
                    title={`${STATUS_LABEL[b.status]}${b.booked_by ? ` · added by ${b.booked_by}` : ""}`}>
                {b.status === "approved" && <CheckIcon size={14} />}
                {b.name}
                {isAdmin && b.status !== "approved" && (
                  <button className="chip-btn" title="Approve" aria-label={`Approve ${b.name}`}
                          onClick={() => run(() => decideThal(open, b.id, "approved"))}><CheckIcon size={14} /></button>
                )}
                {isAdmin && b.status === "pending" && (
                  <button className="chip-btn" title="Don't approve" aria-label={`Don't approve ${b.name}`}
                          onClick={() => run(() => decideThal(open, b.id, "rejected"))}><XIcon size={14} /></button>
                )}
                {isAdmin && b.status === "approved" && (
                  <button className="chip-btn" title="Undo approval" aria-label={`Undo approval for ${b.name}`}
                          onClick={() => run(() => decideThal(open, b.id, "pending"))}><UndoIcon size={14} /></button>
                )}
                {(isAdmin || (b.mine && b.status !== "approved")) && (
                  <button className="chip-btn" title="Remove" aria-label={`Remove ${b.name}`}
                          onClick={() => handleRemove(b)}><TrashIcon size={14} /></button>
                )}
              </span>
            ))}
          </div>
          {isAdmin && selected.bookings.length > 0 && (
            <p className="muted small-note">Use ✓ to approve, ✕ to not approve, ↺ to undo.</p>
          )}

          {(selected.menu || isSuper) && <h3 className="sheet-label">Menu</h3>}
          {menuEdit !== null ? (
            <form onSubmit={handleMenu}>
              <textarea rows={2} maxLength={500} value={menuEdit} autoFocus placeholder="e.g. Dal, rice, shaak, rotli (optional)"
                        onChange={(e) => setMenuEdit(e.target.value)} />
              <div className="actions">
                <button type="submit" className="small">Save menu</button>
                <button type="button" className="small secondary" onClick={() => setMenuEdit(null)}>Cancel</button>
              </div>
            </form>
          ) : (
            <>
              {selected.menu && <p className="menu-line">{selected.menu}</p>}
              {isSuper && (
                <button className="ghost small" onClick={() => setMenuEdit(selected.menu)}>
                  <EditIcon size={16} /> {selected.menu ? "Edit menu" : "Add menu"}
                </button>
              )}
            </>
          )}

          {(!past || isAdmin) && (
            <>
              <h3 className="sheet-label">Book a Thal</h3>
              <form onSubmit={handleBook}>
                <label htmlFor="t-name">Full name</label>
                <input id="t-name" {...field("name")} autoComplete="name" required />
                <label htmlFor="t-phone">Phone number</label>
                <input id="t-phone" type="tel" {...field("phone")} autoComplete="tel" placeholder="(732) 555-1234" required />
                <label htmlFor="t-email">Email</label>
                <input id="t-email" type="email" {...field("email")} autoComplete="email" required />
                <button type="submit" className="block">Request Thal</button>
              </form>
            </>
          )}
        </Modal>
      )}
    </section>
  );
}
