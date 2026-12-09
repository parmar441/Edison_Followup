import DateBlock from "./DateBlock.jsx";
import { CheckIcon } from "./icons.jsx";

// For Kitchen Sevaks and admins: every upcoming Friday that has Thal requests,
// with names, status and menu visible at a glance. Click a row to open the pop-up.
export default function BookingsList({ fridays, today, onOpen }) {
  const rows = fridays
    .filter((f) => f.date >= today)
    .map((f) => ({ ...f, active: f.bookings.filter((b) => b.status !== "rejected") }))
    .filter((f) => f.active.length > 0);

  return (
    <section className="bookings-list">
      <h3 className="section-label">Upcoming bookings</h3>
      {rows.length === 0 ? (
        <p className="muted empty-note">No Thal bookings yet. New requests will show up here.</p>
      ) : (
        <div className="cards">
          {rows.map((f) => {
            const waiting = f.active.filter((b) => b.status === "pending").length;
            return (
              <article key={f.date} className="friday-card clickable booking-row" tabIndex={0}
                       onClick={() => onOpen(f.date)} onKeyDown={(e) => e.key === "Enter" && onOpen(f.date)}>
                <DateBlock day={f.date} />
                <div className="friday-body">
                  <div className="chips">
                    {f.active.map((b) => (
                      <span key={b.id} className={`chip ${b.status}`}>
                        {b.status === "approved" && <CheckIcon size={14} />}
                        {b.name}
                      </span>
                    ))}
                  </div>
                  <p className="menu-line">
                    <span className="menu-label">Menu</span>
                    {f.menu || <span className="muted">No menu yet</span>}
                  </p>
                </div>
                <div className="friday-side">
                  {waiting > 0 && <span className="count-pill waiting">{waiting} waiting</span>}
                  <span className="open-link">Open ›</span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
