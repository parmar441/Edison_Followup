import { useEffect, useRef, useState } from "react";
import ChangePassword from "./ChangePassword.jsx";
import Modal from "./Modal.jsx";
import { LogoutIcon, UserIcon } from "./icons.jsx";
import { formatPhone } from "../lib/format.js";
import { ROLE_LABEL } from "../lib/roles.js";

// The name in the top bar: opens a small menu with "Change password" (not for Google sign-ins) and "Log out".
export default function UserMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const [changing, setChanging] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div className="user-menu" ref={ref}>
      <button className="who" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="avatar" aria-hidden="true">{user.name.charAt(0)}</span>
        <span className="who-text">
          <span className="who-name">{user.name}</span>
          <span className="who-role">{ROLE_LABEL[user.role]}</span>
        </span>
        <span className="chevron" aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="menu-pop" role="menu">
          <div className="menu-head">
            <strong>{user.name}</strong>
            <span className="muted">{/^\d{10}$/.test(user.username) ? formatPhone(user.username) : user.username} · {ROLE_LABEL[user.role]}</span>
          </div>
          {!user.google && (
            <button role="menuitem" onClick={() => { setOpen(false); setChanging(true); }}>
              <UserIcon size={18} /> Change password
            </button>
          )}
          <button role="menuitem" className="danger-text" onClick={onLogout}>
            <LogoutIcon size={18} /> Log out
          </button>
        </div>
      )}
      {changing && (
        <Modal title="Change password" onClose={() => setChanging(false)}>
          <ChangePassword onDone={() => setChanging(false)} />
        </Modal>
      )}
    </div>
  );
}
