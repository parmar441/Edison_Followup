import { useEffect, useRef, useState } from "react";
import { CheckIcon } from "./icons.jsx";

// A booking's name as a chip (colored by status). Tapping the name shows the person's email.
// Any action buttons (approve, remove, ...) are passed as children.
export default function NameChip({ booking, children }) {
  const [show, setShow] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!show) return;
    const close = (e) => !ref.current?.contains(e.target) && setShow(false);
    const onKey = (e) => e.key === "Escape" && setShow(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", onKey); };
  }, [show]);

  return (
    <span className={`chip ${booking.status}`} ref={ref}>
      {booking.status === "approved" && <CheckIcon size={13} />}
      <button type="button" className="chip-name" aria-expanded={show} title="Show email"
              onClick={(e) => { e.stopPropagation(); setShow(!show); }}>
        {booking.name}
      </button>
      {children}
      {show && (
        <span className="chip-email" role="status">
          {booking.email ? <a href={`mailto:${booking.email}`}>{booking.email}</a> : <span className="muted">No email on file</span>}
        </span>
      )}
    </span>
  );
}
