import { useState } from "react";
import { cancelThal, decideThal, requestThal, updateFriday } from "./api.js";
import DateBlock from "./DateBlock.jsx";
import { useDialog } from "./Dialog.jsx";
import ErrorBox from "./ErrorBox.jsx";
import PastToggle from "./PastToggle.jsx";
import { PageLoading } from "./Sabha.jsx";
import { CheckIcon, EditIcon, PlusIcon, TrashIcon, UndoIcon, XIcon } from "./icons.jsx";
import { atLeast } from "./roles.js";
import { today, useFridays } from "./useFridays.js";

const STATUS_LABEL = { pending: "Waiting for approval", approved: "Approved", rejected: "Not approved" };

export default function Thal({ user }) {
  const { fridays, error, run } = useFridays();
  const { confirm } = useDialog();
  const [showPast, setShowPast] = useState(false);
  const [booking, setBooking] = useState(null); // { date, name, phone, email }
  const [menuEdit, setMenuEdit] = useState(null); // { date, menu }
  const isAdmin = atLeast(user, "admin");
  const isSuper = atLeast(user, "superadmin");

  function startBooking(f) {
    // Members book for themselves by default; admins usually book for someone else.
    const self = !isAdmin && /^\d{10}$/.test(user.username);
    setMenuEdit(null);
    setBooking({ date: f.date, name: self ? user.name : "", phone: self ? user.username : "", email: "" });
  }

  async function handleBook(e) {
    e.preventDefault();
    const { date, ...person } = booking;
    if (await run(() => requestThal(date, person))) setBooking(null);
  }

  async function handleMenu(e) {
    e.preventDefault();
    if (await run(() => updateFriday(menuEdit.date, { menu: menuEdit.menu }))) setMenuEdit(null);
  }

  async function handleRemove(f, b) {
    const ok = await confirm({ title: "Remove Thal request?", message: `${b.name}'s request for this Friday will be removed.`,
                               confirmLabel: "Remove", danger: true });
    if (ok) run(() => cancelThal(f.date, b.id));
  }

  if (!fridays) return <PageLoading title="Thal" error={error} />;

  const t = today();
  const upcoming = fridays.filter((f) => f.date >= t);
  const shown = showPast ? fridays : upcoming;
  const bookField = (key) => ({ value: booking[key], onChange: (e) => setBooking({ ...booking, [key]: e.target.value }) });

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Thal</h1>
          <p className="subtitle">Who's bringing Thal each Friday. More than one family can sign up.</p>
        </div>
        <PastToggle hasPast={fridays.length !== upcoming.length} showPast={showPast} setShowPast={setShowPast} />
      </div>
      <div className="legend">
        <span className="chip pending">Waiting for approval</span>
        <span className="chip approved">Approved</span>
        {isAdmin && <span className="chip rejected">Not approved</span>}
      </div>
      <ErrorBox message={error} />

      <div className="cards">
        {shown.map((f) => {
          const past = f.date < t;
          const isNext = f.date === upcoming[0]?.date;
          return (
            <article key={f.date} className={`friday-card ${isNext ? "next" : ""} ${past ? "past" : ""}`}>
              <DateBlock day={f.date} highlight={isNext} />
              <div className="friday-body">
                {isNext && <div className="next-tag">This Friday</div>}

                <div className="chips">
                  {f.bookings.length === 0 && <span className="muted">No one has signed up yet</span>}
                  {f.bookings.map((b) => (
                    <span key={b.id} className={`chip ${b.status}`}
                          title={`${STATUS_LABEL[b.status]}${b.booked_by ? ` · added by ${b.booked_by}` : ""}`}>
                      {b.status === "approved" && <CheckIcon size={14} />}
                      {b.name}
                      {isAdmin && b.status !== "approved" && (
                        <button className="chip-btn" title="Approve" aria-label={`Approve ${b.name}`}
                                onClick={() => run(() => decideThal(f.date, b.id, "approved"))}><CheckIcon size={14} /></button>
                      )}
                      {isAdmin && b.status === "pending" && (
                        <button className="chip-btn" title="Don't approve" aria-label={`Don't approve ${b.name}`}
                                onClick={() => run(() => decideThal(f.date, b.id, "rejected"))}><XIcon size={14} /></button>
                      )}
                      {isAdmin && b.status === "approved" && (
                        <button className="chip-btn" title="Undo approval" aria-label={`Undo approval for ${b.name}`}
                                onClick={() => run(() => decideThal(f.date, b.id, "pending"))}><UndoIcon size={14} /></button>
                      )}
                      {(isAdmin || (b.mine && b.status !== "approved")) && (
                        <button className="chip-btn" title="Remove" aria-label={`Remove ${b.name}`}
                                onClick={() => handleRemove(f, b)}><TrashIcon size={14} /></button>
                      )}
                    </span>
                  ))}
                </div>

                {menuEdit?.date === f.date ? (
                  <form className="edit-form" onSubmit={handleMenu}>
                    <label>Menu (optional)</label>
                    <textarea rows={2} maxLength={500} value={menuEdit.menu} autoFocus placeholder="e.g. Dal, rice, shaak, rotli"
                              onChange={(e) => setMenuEdit({ ...menuEdit, menu: e.target.value })} />
                    <div className="actions">
                      <button type="submit" className="small">Save</button>
                      <button type="button" className="small secondary" onClick={() => setMenuEdit(null)}>Cancel</button>
                    </div>
                  </form>
                ) : f.menu && (
                  <p className="menu-line"><span className="menu-label">Menu</span> {f.menu}</p>
                )}

                {booking?.date === f.date && (
                  <form className="edit-form" onSubmit={handleBook}>
                    <div className="grid3">
                      <input placeholder="Full name" aria-label="Full name" {...bookField("name")} required autoFocus />
                      <input type="tel" placeholder="Phone number" aria-label="Phone number" {...bookField("phone")} required />
                      <input type="email" placeholder="Email" aria-label="Email" {...bookField("email")} required />
                    </div>
                    <div className="actions">
                      <button type="submit" className="small">Request Thal</button>
                      <button type="button" className="small secondary" onClick={() => setBooking(null)}>Cancel</button>
                    </div>
                  </form>
                )}
              </div>
              <div className="friday-side">
                {booking?.date !== f.date && (!past || isAdmin) && (
                  <button className="small" onClick={() => startBooking(f)}><PlusIcon size={16} /> Book Thal</button>
                )}
                {isSuper && menuEdit?.date !== f.date && (
                  <button className="ghost small" onClick={() => { setBooking(null); setMenuEdit({ date: f.date, menu: f.menu }); }}>
                    <EditIcon size={16} /> {f.menu ? "Edit menu" : "Add menu"}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
