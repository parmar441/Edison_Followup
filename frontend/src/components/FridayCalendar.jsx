// Compact year view: one row per month ("Dec 2026  11 18 25"), Fridays as tappable dates
// colored by Thal status (or by whatever `dayInfo` returns). Two columns of months on wide screens, one on phones.

// The server works out the status, so members never need to see who booked.
export const thalStatus = (friday) => friday.thal_status || "open";

export const STATUS_TEXT = { open: "Open", requested: "Requested", approved: "Not available" };

const thalDayInfo = (f) => {
  const status = thalStatus(f);
  return { status, label: `${STATUS_TEXT[status]}${f.event ? ` · Event: ${f.event}` : ""}` };
};

export default function FridayCalendar({ fridays, selected, onSelect, today, dayInfo = thalDayInfo }) {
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
                const { status, label } = dayInfo(f);
                const past = today && f.date < today;
                const day = Number(f.date.slice(8));
                return (
                  <button key={f.date} type="button"
                          className={`day-btn ${status} ${f.event ? "event" : ""} ${selected === f.date ? "selected" : ""} ${past ? "past" : ""}`}
                          aria-pressed={selected === f.date}
                          aria-label={`Friday ${longMonth} ${day}: ${label}`}
                          title={label}
                          onClick={() => onSelect(f.date)}>
                    <span className="day-num">{day}</span>
                    <span className="day-dot" aria-hidden="true" />
                    {f.event && <span className="day-star" aria-hidden="true">★</span>}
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
      <span><i className="dot approved" /> Not available</span>
      <span><i className="star">★</i> Event (no Sabha)</span>
    </div>
  );
}

// Upcoming events that still need someone to bring Thal.
export function EventsNeedingThal({ fridays, today, onBook }) {
  const list = fridays.filter((f) => f.event && f.date >= today && thalStatus(f) === "open");
  if (!list.length) return null;
  return (
    <div className="thal-needed">
      <strong>Events that still need a Thal</strong>
      <ul>
        {list.map((f) => (
          <li key={f.date}>
            <span><b>{shortDate(f.date)}</b> · {f.event}</span>
            <button type="button" className="small" onClick={() => onBook(f.date)}>Book Thal</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

const shortDate = (day) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
