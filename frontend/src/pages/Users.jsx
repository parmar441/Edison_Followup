import { useEffect, useState } from "react";
import { useDialog } from "../components/Dialog.jsx";
import ErrorBox from "../components/ErrorBox.jsx";
import { PlusIcon } from "../components/icons.jsx";
import { createUser, deleteUser, listUsers, updateUser } from "../lib/api.js";
import { ROLE_LABEL } from "../lib/roles.js";

export default function Users({ me }) {
  const [users, setUsers] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const { confirm, prompt } = useDialog();

  const load = () => listUsers().then(setUsers).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  async function run(action, message) {
    setError("");
    setNotice("");
    try {
      await action();
      if (message) setNotice(message);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  function handleCreate(e) {
    e.preventDefault();
    run(async () => { await createUser(form); setForm(null); }, `Created ${form.username}.`);
  }

  async function handleResetPassword(u) {
    const password = await prompt({ title: `Reset password for ${u.name}`, message: "Enter a new password (at least 8 characters).",
                                    type: "password", minLength: 8, confirmLabel: "Reset password" });
    if (password) run(() => updateUser(u.username, { password }), `Password reset for ${u.name}.`);
  }

  async function handleDelete(u) {
    if (await confirm({ title: `Delete ${u.name}'s account?`, message: "They will no longer be able to log in.",
                        confirmLabel: "Delete", danger: true })) run(() => deleteUser(u.username), `Deleted ${u.name}.`);
  }

  const field = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Users</h1>
          <p className="subtitle">Who can log in, and their role</p>
        </div>
        {!form && (
          <button className="small" onClick={() => setForm({ name: "", username: "", password: "", role: "admin" })}>
            <PlusIcon size={16} /> Add user
          </button>
        )}
      </div>
      <ErrorBox message={error} />
      {notice && <div className="notice">{notice}</div>}

      {form && (
        <form className="card" onSubmit={handleCreate}>
          <h2>Add user</h2>
          <div className="grid2">
            <div><label>Full name</label><input {...field("name")} required autoFocus /></div>
            <div><label>Username</label><input {...field("username")} required /></div>
            <div><label>Password</label><input {...field("password")} required minLength={8} /></div>
            <div>
              <label>Role</label>
              <select {...field("role")}>
                <option value="member">Member</option>
                <option value="kitchen_sevak">Kitchen Sevak</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </div>
          <div className="actions">
            <button type="submit">Create</button>
            <button type="button" className="secondary" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      {users === null ? <p>Loading…</p> : (
        <ul className="list">
          {users.map((u) => (
            <li key={u.username} className="list-item">
              <div>
                <strong>{u.name}</strong> {u.username === me.username && <span className="muted">(you)</span>}
                <div className="muted">username: {u.username}</div>
              </div>
              <span className="actions">
                <select
                  value={u.role}
                  disabled={u.username === me.username}
                  onChange={(e) => run(() => updateUser(u.username, { role: e.target.value }),
                    `${u.name} is now ${ROLE_LABEL[e.target.value]}.`)}
                >
                  <option value="member">Member</option>
                  <option value="kitchen_sevak">Kitchen Sevak</option>
                  <option value="admin">Admin</option>
                </select>
                {u.google ? <span className="badge">Signs in with Google</span> : (
                  <button className="small secondary" onClick={() => handleResetPassword(u)}>Reset password</button>
                )}
                {u.username !== me.username && (
                  <button className="small danger" onClick={() => handleDelete(u)}>Delete</button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
