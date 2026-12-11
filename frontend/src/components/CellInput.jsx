import { useEffect, useState } from "react";

// A spreadsheet cell you type into; saves when you leave the cell or press Enter (Escape undoes).
// onSave returns true when the save worked; otherwise the old value is put back.
export default function CellInput({ value = "", label, placeholder, maxLength = 500, onSave }) {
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
      <input value={text} aria-label={label} placeholder={placeholder} maxLength={maxLength}
             onChange={(e) => setText(e.target.value)} onBlur={save}
             onKeyDown={(e) => {
               if (e.key === "Enter") e.currentTarget.blur();
               if (e.key === "Escape") { setText(value); setTimeout(() => e.target.blur()); }
             }} />
      {state === "saved" && <span className="saved-tick" aria-label="Saved">✓</span>}
    </span>
  );
}
