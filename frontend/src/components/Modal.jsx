import { useEffect, useRef } from "react";
import { XIcon } from "./icons.jsx";

// Pop-up panel. On phones it slides up from the bottom as a sheet.
export default function Modal({ title, subtitle, onClose, children }) {
  const panelRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // Runs once when the pop-up opens (not on every re-render, which would steal focus from inputs).
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden"; // keep the page behind from scrolling
    panelRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, []);

  return (
    <div className="modal-backdrop sheet-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabIndex={-1} ref={panelRef}>
        <header className="sheet-head">
          <div>
            <h2 id="sheet-title">{title}</h2>
            {subtitle && <p className="subtitle">{subtitle}</p>}
          </div>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><XIcon size={20} /></button>
        </header>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}
