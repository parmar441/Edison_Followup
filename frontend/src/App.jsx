import { useEffect, useState } from "react";
import { getMe, logout } from "./api.js";
import LoginForm from "./LoginForm.jsx";

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMe()
      .then((data) => setUser(data.username))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  async function handleLogout() {
    await logout().catch(() => {});
    setUser(null);
  }

  if (loading) return <main className="card">Loading…</main>;

  if (!user) return <LoginForm onLogin={setUser} />;

  return (
    <main className="card">
      <h1>Hello, {user}!</h1>
      <p>You are logged in.</p>
      <button onClick={handleLogout}>Log out</button>
    </main>
  );
}
