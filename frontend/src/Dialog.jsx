import { createContext, useContext, useEffect, useRef, useState } from "react";

// In-app replacement for window.confirm / window.prompt.
// const { confirm, prompt } = useDialog();
// if (await confirm({ title, message, confirmLabel, danger })) ...
// const value = await prompt({ title, message, type, minLength });  // null if cancelled
const DialogContext = createContext(null);

export function DialogProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const [value, setValue] = useState("");
  const inputRef = useRef(null);

  const open = (kind, options) => new Promise((resolve) => {
    setValue(options.defaultValue || "");
    setDialog({ kind, ...options, resolve });
  });

  const close = (result) => {
    dialog.resolve(result);
    setDialog(null);
  };

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e) => e.key === "Escape" && close(dialog.kind === "prompt" ? null : false);
    window.addEventListener("keydown", onKey);
    inputRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog]);

  const api = { confirm: (o) => open("confirm", o), prompt: (o) => open("prompt", o) };

  return (
    <DialogContext.Provider value={api}>
      {children}
      {dialog && (
        <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && close(dialog.kind === "prompt" ? null : false)}>
          <form className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"
                onSubmit={(e) => { e.preventDefault(); close(dialog.kind === "prompt" ? value : true); }}>
            <h2 id="modal-title">{dialog.title}</h2>
            {dialog.message && <p>{dialog.message}</p>}
            {dialog.kind === "prompt" && (
              <input ref={inputRef} type={dialog.type || "text"} value={value} minLength={dialog.minLength}
                     onChange={(e) => setValue(e.target.value)} required />
            )}
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => close(dialog.kind === "prompt" ? null : false)}>
                Cancel
              </button>
              <button type="submit" className={dialog.danger ? "danger" : ""} ref={dialog.kind === "confirm" ? inputRef : null}>
                {dialog.confirmLabel || "OK"}
              </button>
            </div>
          </form>
        </div>
      )}
    </DialogContext.Provider>
  );
}

export const useDialog = () => useContext(DialogContext);
