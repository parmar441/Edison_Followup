import { useEffect, useState } from "react";
import { cancelThal, decideThal, getMyProfile, requestThal, updateFriday } from "./api.js";
import { useDialog } from "./Dialog.jsx";
import ErrorBox from "./ErrorBox.jsx";
import FridayCalendar, { CalendarLegend, thalStatus } from "./FridayCalendar.jsx";
import { prettyDate } from "./format.js";
import { CheckIcon, EditIcon, TrashIcon, UndoIcon, XIcon } from "./icons.jsx";
import Modal from "./Modal.jsx";
import BookingsList from "./BookingsList.jsx";
import { PageLoading } from "./Sabha.jsx";
import { atLeast, isKitchen } from "./roles.js";
import { today, useFridays } from "./useFridays.js";

const STATUS_LABEL = { pending: "Waiting for approval", approved: "Already approved", rejected: "Not approved" };

export default function Thal({ user }) {
  const { fridays, error, setError, run } = useFridays();
  const { confirm } = useDialog();
  const [open, setOpen] = useState(null); // date whose pop-up is showing
  const [person, setPerson] = useState(null); // booking form: { name, phone, email }
  const [menuEdit, setMenuEdit] = useState(null); // menu text while editing
  const [notice, setNotice] = useState("");
  const [profile, setProfile] = useState(null); // my own name / phone / email, to fill in the form

  const loadProfile = () => getMyProfile().then(setProfile).catch(() => {});
  useEffect(() => { loadProfile(); }, []);
  const mine = () => ({ name: profile?.name || user.name, phone: profile?.phone || "", email: profile?.email || "" });
  const canApprove = atLeast(user, "kitchen_sevak"); // Kitchen Sevaks and admins
  const canEditMenu = isKitchen(user); // only Kitchen Sevaks

  function openDay(day) {
    // The form starts with my own details; "Clear" empties it to book for someone else.
    setError("");
    setNotice("");
    setMenuEdit(null);
    setPerson(mine());
    setOpen(day);
  }

  async function handleBook(e) {
    e.preventDefault();
    if (await run(() => requestThal(open, person))) {
      setNotice(`Thal requested for ${person.name}. It will be confirmed soon.`);
      setPerson(mine());
      loadProfile(); // picks up details saved with this booking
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
  const locked = selected && thalStatus(selected.bookings) === "approved";
  const field = (key) => ({ value: person[key], onChange: (e) => setPerson({ ...person, [key]: e.target.value }) });

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Edison Thal</h1>
          <p className="subtitle">Book a Thal for Sabha Events.</p>
        </div>
      </div>
      {!selected && <ErrorBox message={error} />}
      {canApprove && <BookingsList fridays={fridays} today={t} onOpen={openDay} />}
      {canApprove && <h3 className="section-label">All Fridays</h3>}
      <CalendarLegend />
      <p className="muted cal-hint">Pick any Friday to book a Thal. You can book as many Fridays as you like.</p>
      <FridayCalendar fridays={fridays} selected={open} onSelect={openDay} today={t} />

      {selected && (
        <Modal title={prettyDate(selected.date)} subtitle={past ? "This Friday has passed" : locked ? "Already approved" : "Thal for this Friday"}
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
                {canApprove && b.status !== "approved" && (
                  <button className="chip-btn" title="Approve" aria-label={`Approve ${b.name}`}
                          onClick={() => run(() => decideThal(open, b.id, "approved"))}><CheckIcon size={14} /></button>
                )}
                {canApprove && b.status === "pending" && (
                  <button className="chip-btn" title="Don't approve" aria-label={`Don't approve ${b.name}`}
                          onClick={() => run(() => decideThal(open, b.id, "rejected"))}><XIcon size={14} /></button>
                )}
                {canApprove && b.status === "approved" && (
                  <button className="chip-btn" title="Undo approval" aria-label={`Undo approval for ${b.name}`}
                          onClick={() => run(() => decideThal(open, b.id, "pending"))}><UndoIcon size={14} /></button>
                )}
                {(canApprove || (b.mine && b.status !== "approved")) && (
                  <button className="chip-btn" title="Remove" aria-label={`Remove ${b.name}`}
                          onClick={() => handleRemove(b)}><TrashIcon size={14} /></button>
                )}
              </span>
            ))}
          </div>
          {canApprove && selected.bookings.length > 0 && (
            <p className="muted small-note">Use ✓ to approve, ✕ to not approve, ↺ to undo.</p>
          )}

          {(selected.menu || canEditMenu) && <h3 className="sheet-label">Menu</h3>}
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
              {canEditMenu && (
                <button className="ghost small" onClick={() => setMenuEdit(selected.menu)}>
                  <EditIcon size={16} /> {selected.menu ? "Edit menu" : "Add menu"}
                </button>
              )}
            </>
          )}

          {locked && (
            <div className="locked">This Friday is already approved, so no more Thals can be added.</div>
          )}
          {!locked && (!past || canApprove) && (
            <>
              <div className="sheet-label-row">
                <h3 className="sheet-label">Book a Thal</h3>
                {(person.name || person.phone || person.email) ? (
                  <button type="button" className="link small-link" onClick={() => setPerson({ name: "", phone: "", email: "" })}>
                    Clear (book for someone else)
                  </button>
                ) : (
                  <button type="button" className="link small-link" onClick={() => setPerson(mine())}>Use my details</button>
                )}
              </div>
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
