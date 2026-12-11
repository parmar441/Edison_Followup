import { useEffect, useState } from "react";
import BookThal from "./pages/BookThal.jsx";
import EventDetail from "./pages/EventDetail.jsx";
import Events from "./pages/Events.jsx";
import LoginForm from "./pages/LoginForm.jsx";
import Members from "./pages/Members.jsx";
import Sabha from "./pages/Sabha.jsx";
import Thal from "./pages/Thal.jsx";
import Users from "./pages/Users.jsx";
import Brand from "./components/Brand.jsx";
import UserMenu from "./components/UserMenu.jsx";
import { BookIcon, CalendarIcon, PeopleIcon, ShieldIcon, ThalIcon } from "./components/icons.jsx";
import { getMe, logout } from "./lib/api.js";
import { atLeast, isKitchen } from "./lib/roles.js";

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
  // Kitchen Sevaks only work with Thal.
  const tabs = isKitchen(user) ? [["thal", "Thal", ThalIcon]] : [
    ["sabha", "Sabha", BookIcon],
    ["thal", "Thal", ThalIcon],
    ["events", "Events", CalendarIcon],
    ["members", "Members", PeopleIcon],
    ...(isAdmin ? [["users", "Users", ShieldIcon]] : []),
  ];
  const allowed = tabs.map(([page]) => page).concat(isKitchen(user) ? [] : ["event"]);
  const page = allowed.includes(view.page) ? view.page : tabs[0][0];
  const go = (next) => { setView({ page: next }); window.scrollTo(0, 0); };
  const isActive = (tab) => page === tab || (tab === "events" && page === "event");

  let content;
  if (page === "event") {
    content = <EventDetail key={view.id} id={view.id} isAdmin={isAdmin} startTaking={view.attendance} onBack={() => go("events")} />;
  } else if (page === "members") {
    content = <Members isAdmin={isAdmin} />;
  } else if (page === "users") {
    content = <Users me={user} />;
  } else if (page === "events") {
    content = <Events isAdmin={isAdmin} onOpen={(id, attendance = false) => { setView({ page: "event", id, attendance }); window.scrollTo(0, 0); }} />;
  } else if (page === "thal") {
    content = <Thal key={view.n} user={user} openDate={view.open} />;
  } else {
    content = <Sabha user={user} onBookThal={(day) => { setView({ page: "thal", open: day, n: Date.now() }); window.scrollTo(0, 0); }} />;
  }

  return (
    <div className="layout">
      <header className="topbar">
        <div className="topbar-inner">
          <Brand small />
          <nav className="top-nav">
            {tabs.length > 1 && tabs.map(([tab, label, Icon]) => (
              <button key={tab} className={`tab ${isActive(tab) ? "active" : ""}`} onClick={() => go(tab)}>
                <Icon size={18} /> {label}
              </button>
            ))}
          </nav>
          <UserMenu user={user} onLogout={handleLogout} />
        </div>
      </header>
      <main className="page">{content}</main>
      {tabs.length > 1 && <nav className="bottom-nav" aria-label="Main">
        {tabs.map(([tab, label, Icon]) => (
          <button key={tab} className={isActive(tab) ? "active" : ""} onClick={() => go(tab)}>
            <Icon size={22} />
            <span>{label}</span>
          </button>
        ))}
      </nav>}
    </div>
  );
}
