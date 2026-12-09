import { useEffect, useState } from "react";
import { getMe, logout } from "./api.js";
import LoginForm from "./LoginForm.jsx";
import Events from "./Events.jsx";
import EventDetail from "./EventDetail.jsx";
import Members from "./Members.jsx";
import Users from "./Users.jsx";
import Account from "./Account.jsx";
import Schedule from "./Schedule.jsx";
import BookThal from "./BookThal.jsx";
import { ROLE_LABEL, atLeast } from "./roles.js";

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState({ page: "fridays" });
  const [publicPath, setPublicPath] = useState(window.location.pathname);

  useEffect(() => {
    const onPop = () => setPublicPath(window.location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    getMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  async function handleLogout() {
    await logout().catch(() => {});
    setUser(null);
    setView({ page: "fridays" });
  }

  if (loading) return <main className="card narrow">Loading…</main>;
  if (!user) {
    // Public page: /book (no login needed). Everything else shows the login form.
    const goTo = (path) => { window.history.pushState(null, "", path); setPublicPath(path); };
    if (publicPath === "/book") return <BookThal onLogin={() => goTo("/")} />;
    return <LoginForm onLogin={setUser} onBook={() => goTo("/book")} />;
  }

  const isAdmin = atLeast(user, "admin");
  const tabs = [
    ["fridays", "Fridays"],
    ["events", "Events"],
    ...(isAdmin ? [["members", "Members"], ["users", "Users"]] : []),
    ["account", "My account"],
  ];
  const go = (page) => setView({ page });

  let content;
  if (view.page === "event") {
    content = <EventDetail id={view.id} isAdmin={isAdmin} onBack={() => go("events")} />;
  } else if (view.page === "members" && isAdmin) {
    content = <Members isAdmin={isAdmin} />;
  } else if (view.page === "users" && isAdmin) {
    content = <Users me={user} />;
  } else if (view.page === "account") {
    content = <Account user={user} />;
  } else if (view.page === "events") {
    content = <Events isAdmin={isAdmin} onOpen={(id) => setView({ page: "event", id })} />;
  } else {
    content = <Schedule user={user} />;
  }
  return (
    <div className="layout">
      <header className="topbar">
        <strong>Edison Followup</strong>
        <nav>
          {tabs.map(([page, label]) => (
            <button
              key={page}
              className={`tab ${view.page === page || (page === "events" && view.page === "event") ? "active" : ""}`}
              onClick={() => go(page)}
            >
              {label}
            </button>
          ))}
        </nav>
        <span className="who">
          {user.name} <span className="badge">{ROLE_LABEL[user.role]}</span>
          <button className="link" onClick={handleLogout}>Log out</button>
        </span>
      </header>
      <main className="page">{content}</main>
    </div>
  );
}
