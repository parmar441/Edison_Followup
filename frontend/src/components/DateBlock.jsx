import { dateParts } from "../lib/format.js";

// Calendar-style date tile: "DEC / 11 / Fri"
export default function DateBlock({ day, highlight }) {
  const p = dateParts(day);
  return (
    <div className={`date-block ${highlight ? "highlight" : ""}`} aria-label={`${p.dow} ${p.month} ${p.day}, ${p.year}`}>
      <span className="db-month">{p.month}</span>
      <span className="db-day">{p.day}</span>
      <span className="db-dow">{p.dow}</span>
    </div>
  );
}
