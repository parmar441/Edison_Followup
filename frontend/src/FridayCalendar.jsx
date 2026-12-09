// Compact year view: one row per month ("Dec 2026  11 18 25"), Fridays as tappable dates
// colored by Thal status. Two columns of months on wide screens, one on phones.

export function thalStatus(bookings) {
  const active = bookings.filter((b) => b.status !== "rejected");
  if (active.some((b) => b.status === "approved")) return "approved";
  return active.length ? "requested" : "open";
}

export const STATUS_TEXT = { open: "Open", requested: "Requested", approved: "Already approved" };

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
        const month = d.toLocaleDateString(undefined, { month: "short" });
        const longMonth = d.toLocaleDateString(undefined, { month: "long" });
        return (
          <div key={key} className={`month-row ${selected?.startsWith(key) ? "current" : ""}`}
               role="group" aria-label={`${longMonth} ${d.getFullYear()}`}>
            <div className="month-label">
              <span className="month-name">{month}</span>
              <span className="month-year">{d.getFullYear()}</span>
            </div>
            <div className="month-days">
              {list.map((f) => {
                const status = thalStatus(f.bookings);
                const past = today && f.date < today;
                const day = Number(f.date.slice(8));
                return (
                  <button key={f.date} type="button"
                          className={`day-btn ${status} ${selected === f.date ? "selected" : ""} ${past ? "past" : ""}`}
                          aria-pressed={selected === f.date}
                          aria-label={`Friday ${longMonth} ${day}: ${STATUS_TEXT[status]}`}
                          title={STATUS_TEXT[status]}
                          onClick={() => onSelect(f.date)}>
                    <span className="day-num">{day}</span>
                    <span className="day-dot" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </div>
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
      <span><i className="dot approved" /> Already approved</span>
    </div>
  );
}
