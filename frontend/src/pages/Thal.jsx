import { useEffect, useState } from "react";
import { useDialog } from "../components/Dialog.jsx";
import ErrorBox from "../components/ErrorBox.jsx";
import FridayCalendar, { CalendarLegend, EventsNeedingThal, thalStatus } from "../components/FridayCalendar.jsx";
import Modal from "../components/Modal.jsx";
import PageLoading from "../components/PageLoading.jsx";
import PastToggle from "../components/PastToggle.jsx";
import ThalSheet from "../components/ThalSheet.jsx";
import { CheckIcon, TrashIcon, UndoIcon, XIcon } from "../components/icons.jsx";
import { cancelThal, decideThal, getMyProfile, requestThal, updateFriday } from "../lib/api.js";
import { prettyDate } from "../lib/format.js";
import { atLeast, isKitchen } from "../lib/roles.js";
import { today, useFridays } from "../lib/useFridays.js";

const STATUS_LABEL = { pending: "Waiting for approval", approved: "Approved", rejected: "Not approved" };
const EMPTY = { name: "", phone: "", email: "" };

export default function Thal({ user, openDate }) {
  const { fridays, error, setError, run } = useFridays();
  const { confirm } = useDialog();
  const [open, setOpen] = useState(null); // date whose pop-up is showing
  const [person, setPerson] = useState(EMPTY); // booking form: { name, phone, email }
  const [notice, setNotice] = useState("");
  const [profile, setProfile] = useState(null); // my own name / phone / email, to fill in the form
  const [showPast, setShowPast] = useState(false);

  const canApprove = atLeast(user, "kitchen_sevak"); // Kitchen Sevaks and admins
  const canEditMenu = isKitchen(user); // only Kitchen Sevaks
  const mine = (p = profile) => ({ name: p?.name || user.name, phone: p?.phone || "", email: p?.email || "" });

  const loadProfile = () => getMyProfile().then((p) => {
    setProfile(p);
    // If the form is still blank (profile arrived late), fill it in now.
    setPerson((cur) => (!cur.phone && !cur.email && (!cur.name || cur.name === user.name) ? mine(p) : cur));
  }).catch(() => {});
  useEffect(() => { loadProfile(); }, []);

  function openDay(day) {
    // The form starts with my own details; "Clear" empties it to book for someone else.
    setError("");
    setNotice("");
    setPerson(mine());
    setOpen(day);
  }

  // Coming from "Book Thal" on the Sabha page.
  useEffect(() => { if (openDate && fridays) openDay(openDate); }, [openDate, !fridays]);

  async function handleBook(e) {
    e.preventDefault();
    if (await run(() => requestThal(open, person))) {
      setNotice(`Thal requested for ${person.name}. It will be confirmed soon.`);
      setPerson(mine());
      loadProfile(); // picks up details saved with this booking
    }
  }

  async function handleRemove(b) {
    const ok = await confirm({ title: "Remove Thal request?", message: `${b.name}'s request for this Friday will be removed.`,
                               confirmLabel: "Remove", danger: true });
    if (ok) run(() => cancelThal(open, b.id));
  }

  if (!fridays) return <PageLoading title="Edison Thal" error={error} />;

  const t = today();
  const selected = fridays.find((f) => f.date === open);
  const past = selected && selected.date < t;
  const status = selected && thalStatus(selected);
  const locked = status === "approved";
  const field = (key) => ({ value: person[key], onChange: (e) => setPerson({ ...person, [key]: e.target.value }) });
  const upcoming = fridays.filter((f) => f.date >= t);

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Edison Thal</h1>
          <p className="subtitle">Book a Thal for Sabha Events.</p>
        </div>
        {canApprove && <PastToggle hasPast={upcoming.length !== fridays.length} showPast={showPast} setShowPast={setShowPast} />}
      </div>
      {!selected && <ErrorBox message={error} />}
      <EventsNeedingThal fridays={fridays} today={t} onBook={openDay} />

      {canApprove ? (
        <>
          <p className="muted cal-hint">
            Click a date or the names to approve or add a Thal.
            {canEditMenu ? " Type the menu and notes straight into the sheet." : " Type notes straight into the sheet."}
          </p>
          <ThalSheet fridays={showPast ? fridays : upcoming} today={t} canEditMenu={canEditMenu}
                     onOpen={openDay} onSave={(day, changes) => run(() => updateFriday(day, changes))} />
        </>
      ) : (
        <>
          <CalendarLegend />
          <p className="muted cal-hint">Pick any Friday to book a Thal. You can book as many Fridays as you like.</p>
          <FridayCalendar fridays={fridays} selected={open} onSelect={openDay} today={t} />
        </>
      )}

      {selected && (
        <Modal title={prettyDate(selected.date)}
               subtitle={past ? "This Friday has passed" : locked ? "Not available" : selected.event ? `Event: ${selected.event}` : "Thal for this Friday"}
               onClose={() => setOpen(null)}>
          <ErrorBox message={error} />
          {notice && <div className="notice">{notice}</div>}
          {selected.event && (
            <div className="event-note">★ <strong>{selected.event}</strong> (no Sabha this Friday)
              {selected.event_description && <div className="muted">{selected.event_description}</div>}
            </div>
          )}

          {canApprove ? (
            <>
              <h3 className="sheet-label">Requested / booked</h3>
              <div className="chips">
                {selected.bookings.length === 0 && <span className="muted">No one has booked yet.</span>}
                {selected.bookings.map((b) => (
                  <span key={b.id} className={`chip ${b.status}`}
                        title={`${STATUS_LABEL[b.status]}${b.booked_by ? ` · added by ${b.booked_by}` : ""}`}>
                    {b.status === "approved" && <CheckIcon size={14} />}
                    {b.name}
                    {b.status !== "approved" && (
                      <button className="chip-btn" title="Approve" aria-label={`Approve ${b.name}`}
                              onClick={() => run(() => decideThal(open, b.id, "approved"))}><CheckIcon size={14} /></button>
                    )}
                    {b.status === "pending" && (
                      <button className="chip-btn" title="Don't approve" aria-label={`Don't approve ${b.name}`}
                              onClick={() => run(() => decideThal(open, b.id, "rejected"))}><XIcon size={14} /></button>
                    )}
                    {b.status === "approved" && (
                      <button className="chip-btn" title="Undo approval" aria-label={`Undo approval for ${b.name}`}
                              onClick={() => run(() => decideThal(open, b.id, "pending"))}><UndoIcon size={14} /></button>
                    )}
                    <button className="chip-btn" title="Remove" aria-label={`Remove ${b.name}`}
                            onClick={() => handleRemove(b)}><TrashIcon size={14} /></button>
                  </span>
                ))}
              </div>
              {selected.bookings.length > 0 && (
                <p className="muted small-note">Use ✓ to approve, ✕ to not approve, ↺ to undo.</p>
              )}
            </>
          ) : (
            <>
              {!locked && (
                <div className={`status-note ${status}`}>
                  {status === "open" ? "No one has booked this Friday yet." : "Someone has already requested this Friday. You can still request it too."}
                </div>
              )}
              {selected.bookings.length > 0 && (
                <>
                  <h3 className="sheet-label">Your requests</h3>
                  <div className="chips">
                    {selected.bookings.map((b) => (
                      <span key={b.id} className={`chip ${b.status}`} title={STATUS_LABEL[b.status]}>
                        {b.status === "approved" && <CheckIcon size={14} />}
                        {b.name} · {STATUS_LABEL[b.status]}
                        {b.status !== "approved" && (
                          <button className="chip-btn" title="Remove" aria-label={`Remove ${b.name}`}
                                  onClick={() => handleRemove(b)}><TrashIcon size={14} /></button>
                        )}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </>
          )}

          {selected.menu && (
            <>
              <h3 className="sheet-label">Menu</h3>
              <p className="menu-line">{selected.menu}</p>
            </>
          )}

          {locked && <div className="locked">Not available. A Thal is already approved for this Friday.</div>}
          {!locked && (!past || canApprove) && (
            <>
              <div className="sheet-label-row">
                <h3 className="sheet-label">Book a Thal</h3>
                {(person.name || person.phone || person.email) ? (
                  <button type="button" className="link small-link" onClick={() => setPerson(EMPTY)}>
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
