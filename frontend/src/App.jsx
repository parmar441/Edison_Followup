import { useEffect, useState } from "react";
import { getMe, logout } from "./api.js";
import LoginForm from "./LoginForm.jsx";
import Events from "./Events.jsx";
import EventDetail from "./EventDetail.jsx";
import Members from "./Members.jsx";
import Users from "./Users.jsx";
import Account from "./Account.jsx";
import Thal from "./Thal.jsx";
import Sabha from "./Sabha.jsx";
import BookThal from "./BookThal.jsx";
import Brand from "./Brand.jsx";
import { ROLE_LABEL, atLeast } from "./roles.js";
import { BookIcon, CalendarIcon, LogoutIcon, PeopleIcon, ShieldIcon, ThalIcon, UserIcon } from "./icons.jsx";

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState({ page: "sabha" });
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
    setView({ page: "sabha" });
  }

  if (loading) {
    return <div className="splash"><Brand /><div className="spinner" aria-label="Loading" /></div>;
  }
  if (!user) {
    // Public page: /book (no login needed). Everything else shows the login form.
    const goTo = (path) => { window.history.pushState(null, "", path); setPublicPath(path); };
    if (publicPath === "/book") return <BookThal onLogin={() => goTo("/")} />;
    return <LoginForm onLogin={setUser} onBook={() => goTo("/book")} />;
  }

  const isAdmin = atLeast(user, "admin");
  const tabs = [
    ["sabha", "Sabha", BookIcon],
    ["thal", "Thal", ThalIcon],
    ["events", "Events", CalendarIcon],
    ...(isAdmin ? [["members", "Members", PeopleIcon], ["users", "Users", ShieldIcon]] : []),
    ["account", "Account", UserIcon],
  ];
  const go = (page) => { setView({ page }); window.scrollTo(0, 0); };
  const isActive = (page) => view.page === page || (page === "events" && view.page === "event");

  let content;
  if (view.page === "event") {
    content = <EventDetail id={view.id} isAdmin={isAdmin} onBack={() => go("events")} />;
  } else if (view.page === "members" && isAdmin) {
    content = <Members isAdmin={isAdmin} />;
  } else if (view.page === "users" && isAdmin) {
    content = <Users me={user} />;
  } else if (view.page === "account") {
    content = <Account user={user} onLogout={handleLogout} />;
  } else if (view.page === "events") {
    content = <Events isAdmin={isAdmin} onOpen={(id) => setView({ page: "event", id })} />;
  } else if (view.page === "thal") {
    content = <Thal user={user} />;
  } else {
    content = <Sabha user={user} />;
  }

  return (
    <div className="layout">
      <header className="topbar">
        <div className="topbar-inner">
          <Brand small />
          <nav className="top-nav">
            {tabs.map(([page, label, Icon]) => (
              <button key={page} className={`tab ${isActive(page) ? "active" : ""}`} onClick={() => go(page)}>
                <Icon size={18} /> {label}
              </button>
            ))}
          </nav>
          <div className="who">
            <span className="avatar" aria-hidden="true">{user.name.charAt(0)}</span>
            <span className="who-text">
              <span className="who-name">{user.name}</span>
              <span className="who-role">{ROLE_LABEL[user.role]}</span>
            </span>
            <button className="icon-btn" title="Log out" aria-label="Log out" onClick={handleLogout}>
              <LogoutIcon size={18} />
            </button>
          </div>
        </div>
      </header>
      <main className="page">{content}</main>
      <nav className="bottom-nav" aria-label="Main">
        {tabs.map(([page, label, Icon]) => (
          <button key={page} className={isActive(page) ? "active" : ""} onClick={() => go(page)}>
            <Icon size={22} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
