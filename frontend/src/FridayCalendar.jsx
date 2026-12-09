// Year view: one tile per month, each listing that month's Fridays as tappable dates.
// Each date is colored by its Thal status (open / requested / confirmed).

export function thalStatus(bookings) {
  const active = bookings.filter((b) => b.status !== "rejected");
  if (active.some((b) => b.status === "approved")) return "confirmed";
  return active.length ? "requested" : "open";
}

const STATUS_TEXT = { open: "Open", requested: "Requested", confirmed: "Confirmed" };

export default function FridayCalendar({ fridays, selected, onSelect, today }) {
  // Group Fridays by month, keeping schedule order.
  const months = [];
  for (const f of fridays) {
    const key = f.date.slice(0, 7);
    if (months.at(-1)?.key !== key) months.push({ key, fridays: [] });
    months.at(-1).fridays.push(f);
  }

  return (
    <div className="year-cal">
      {months.map(({ key, fridays: list }) => {
        const d = new Date(`${key}-15T12:00:00`);
        const month = d.toLocaleDateString(undefined, { month: "long" });
        const isCurrent = selected?.startsWith(key);
        return (
          <section key={key} className={`month-tile ${isCurrent ? "current" : ""}`} aria-label={`${month} ${d.getFullYear()}`}>
            <header className="month-head">
              <span className="month-name">{month}</span>
              <span className="month-year">{d.getFullYear()}</span>
            </header>
            <div className="month-days">
              {list.map((f) => {
                const status = thalStatus(f.bookings);
                const past = today && f.date < today;
                const day = Number(f.date.slice(8));
                return (
                  <button key={f.date} type="button"
                          className={`day-btn ${status} ${selected === f.date ? "selected" : ""} ${past ? "past" : ""}`}
                          aria-pressed={selected === f.date}
                          title={`Fri ${month} ${day}: ${STATUS_TEXT[status]}`}
                          onClick={() => onSelect(f.date)}>
                    <span className="day-num">{day}</span>
                    <span className="day-dot" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function CalendarLegend() {
  return (
    <div className="cal-legend">
      <span><i className="dot open" /> Open</span>
      <span><i className="dot requested" /> Requested</span>
      <span><i className="dot confirmed" /> Confirmed</span>
    </div>
  );
}
