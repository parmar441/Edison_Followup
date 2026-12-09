import { useEffect, useState } from "react";
import { STATUS_TEXT, thalStatus } from "./FridayCalendar.jsx";
import NameChip from "./NameChip.jsx";

// Spreadsheet view for admins and Kitchen Sevaks: Date | Requested / booked | Menu | Notes.
// Menu and notes are typed straight into the cells and saved when you leave the cell or press Enter.
// On phones each row becomes a card (see .thal-sheet in index.css).
export default function ThalSheet({ fridays, today, canEditMenu, onOpen, onSave }) {
  let lastMonth = null;
  return (
    <div className="sheet-wrap">
      <table className="thal-sheet">
        <thead>
          <tr>
            <th className="col-date">Date</th>
            <th className="col-names">Requested / booked <span className="th-hint">(tap a name for email)</span></th>
            <th className="col-menu">Menu</th>
            <th className="col-notes">Notes</th>
          </tr>
        </thead>
        <tbody>
          {fridays.map((f) => {
            const d = new Date(`${f.date}T12:00:00`);
            const month = f.date.slice(0, 7);
            const monthRow = month !== lastMonth && (
              <tr key={`m-${month}`} className="month-sep">
                <td colSpan={4}>{d.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</td>
              </tr>
            );
            lastMonth = month;
            const status = thalStatus(f);
            const active = f.bookings.filter((b) => b.status !== "rejected");
            const waiting = active.filter((b) => b.status === "pending").length;
            return [
              monthRow,
              <tr key={f.date} className={`${status} ${f.date < today ? "past" : ""}`}>
                <td className="col-date">
                  <button type="button" className="date-cell" onClick={() => onOpen(f.date)}
                          title="Open to approve or add a Thal">
                    <span className={`status-bar ${status}`} aria-hidden="true" />
                    <span className="date-main">{d.getDate()} {d.toLocaleDateString(undefined, { month: "short" })}</span>
                    <span className="date-sub">{STATUS_TEXT[status]}</span>
                  </button>
                  {f.event && <span className="event-tag" title={f.event_description || ""}>★ {f.event}</span>}
                </td>
                <td className="col-names" data-label="Requested / booked">
                  <div className="names-cell">
                    {active.length === 0 ? <span className="muted">No one yet</span> : (
                      <span className="chips">
                        {active.map((b) => <NameChip key={b.id} booking={b} />)}
                      </span>
                    )}
                    <span className="names-actions">
                      {waiting > 0 && <span className="count-pill waiting">{waiting} waiting</span>}
                      <button type="button" className="ghost small" onClick={() => onOpen(f.date)}>
                        {active.length ? "Manage" : "Add"}
                      </button>
                    </span>
                  </div>
                </td>
                <td className="col-menu" data-label="Menu">
                  {canEditMenu && status === "approved" ? (
                    <CellInput value={f.menu} label={`Menu for ${f.date}`} placeholder="Add menu…"
                               onSave={(menu) => onSave(f.date, { menu })} />
                  ) : f.menu ? <span className="cell-text">{f.menu}</span>
                    : <span className="muted cell-text">{status === "approved" ? "—" : "After approval"}</span>}
                </td>
                <td className="col-notes" data-label="Notes">
                  <CellInput value={f.notes} label={`Notes for ${f.date}`} placeholder="Add note…"
                             onSave={(notes) => onSave(f.date, { notes })} />
                </td>
              </tr>,
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}

function CellInput({ value = "", label, placeholder, onSave }) {
  const [text, setText] = useState(value);
  const [state, setState] = useState(""); // "", "saving", "saved"
  useEffect(() => setText(value), [value]);

  async function save() {
    if (text.trim() === (value || "").trim()) return;
    setState("saving");
    const ok = await onSave(text.trim());
    if (!ok) setText(value);
    setState(ok ? "saved" : "");
    if (ok) setTimeout(() => setState(""), 1500);
  }

  return (
    <span className={`cell-input ${state}`}>
      <input value={text} aria-label={label} placeholder={placeholder} maxLength={500}
             onChange={(e) => setText(e.target.value)} onBlur={save}
             onKeyDown={(e) => {
               if (e.key === "Enter") e.currentTarget.blur();
               if (e.key === "Escape") { setText(value); setTimeout(() => e.target.blur()); }
             }} />
      {state === "saved" && <span className="saved-tick" aria-label="Saved">✓</span>}
    </span>
  );
}
