import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "./auth";
import { useHashPage } from "./hooks.js";
import { NotificationToasts, useNotifications } from "./notifications.jsx";
import { Icon } from "./components/Icon.jsx";
import { Avatar, Spinner } from "./components/ui.jsx";
import UpdateNotice from "./components/UpdateNotice.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import TasksPage from "./pages/TasksPage.jsx";
import PlansPage from "./pages/PlansPage.jsx";
import DocumentsPage from "./pages/DocumentsPage.jsx";
import TeamPage from "./pages/TeamPage.jsx";
import ReportsPage from "./pages/ReportsPage.jsx";
import NotificationsPage from "./pages/NotificationsPage.jsx";
import SettingsPage from "./pages/SettingsPage.jsx";
import OnboardingPage from "./pages/OnboardingPage.jsx";
import InstallPage from "./pages/InstallPage.jsx";
import {
  dismissInstallPage,
  isMobileOrTablet,
  isStandalone,
  onInstallAvailable,
  shouldShowInstallPage,
  triggerInstall,
} from "./pwa.js";
import { canCreateAccounts, canViewReports, formatDate, roleLabel } from "./utils.js";

const NAV = [
  { id: "dashboard", label: "Bosh sahifa", icon: "home" },
  { id: "tasks", label: "Topshiriqlar", icon: "tasks" },
  { id: "plans", label: "Rejalar", icon: "plan" },
  { id: "documents", label: "Hujjatlar", icon: "docs" },
  {
    id: "team",
    label: "Hisoblar",
    icon: "team",
    visible: (role) => canCreateAccounts(role),
  },
  {
    id: "reports",
    label: "Hisobotlar",
    icon: "chart",
    visible: (role) => canViewReports(role),
  },
  { id: "notifications", label: "Bildirishnomalar", icon: "bell" },
  { id: "settings", label: "Sozlamalar", icon: "settings" },
];

const PAGE_TITLES = NAV.reduce((acc, item) => {
  acc[item.id] = item.label;
  return acc;
}, {});

function BootScreen() {
  return (
    <div className="appboot">
      <div className="bootmark">T</div>
      <Spinner size={22} />
      <p>Ta’limIjro yuklanmoqda...</p>
    </div>
  );
}

export default function App() {
  const { user, booting, logout } = useAuth();
  const { unread } = useNotifications();
  const [page, navigate] = useHashPage();
  const [menuOpen, setMenuOpen] = useState(false);
  const [openNewSignal, setOpenNewSignal] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);
  const [showInstall, setShowInstall] = useState(() => shouldShowInstallPage());
  const [desktopInstall, setDesktopInstall] = useState(false);

  useEffect(() => {
    if (isMobileOrTablet() || isStandalone()) return undefined;
    return onInstallAvailable((prompt) => setDesktopInstall(Boolean(prompt)));
  }, []);

  const pageId = PAGE_TITLES[page] ? page : "dashboard";

  const navItems = useMemo(() => {
    const role = user?.role;
    return NAV.filter((item) => !item.visible || (role && item.visible(role)));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const allowed = navItems.some((item) => item.id === page);
    if (!PAGE_TITLES[page] || !allowed) {
      navigate("dashboard");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, user, navItems]);

  useEffect(() => {
    if (user) {
      document.title = `${PAGE_TITLES[pageId] || "Bosh sahifa"} · Ta’limIjro`;
    }
  }, [pageId, user]);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  if (booting) return <BootScreen />;
  if (showInstall) {
    return (
      <InstallPage
        onDone={() => {
          dismissInstallPage();
          setShowInstall(false);
        }}
      />
    );
  }
  if (!user) return <LoginPage />;
  if (!user.profile_completed) return <OnboardingPage />;

  function go(next) {
    navigate(next);
    setMenuOpen(false);
  }

  function startNewTask() {
    setOpenNewSignal((value) => value + 1);
    go("tasks");
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
      setMenuOpen(false);
    }
  }

  const today = formatDate(new Date());

  let content = null;
  if (pageId === "dashboard") {
    content = <DashboardPage user={user} onNewTask={startNewTask} go={go} />;
  } else if (pageId === "tasks") {
    content = (
      <TasksPage
        user={user}
        openNewSignal={openNewSignal}
        onNewSignalHandled={() => setOpenNewSignal(0)}
      />
    );
  } else if (pageId === "plans") {
    content = <PlansPage user={user} />;
  } else if (pageId === "documents") {
    content = <DocumentsPage user={user} />;
  } else if (pageId === "team") {
    content = <TeamPage user={user} />;
  } else if (pageId === "reports") {
    content = <ReportsPage user={user} />;
  } else if (pageId === "notifications") {
    content = <NotificationsPage go={go} />;
  } else if (pageId === "settings") {
    content = <SettingsPage user={user} />;
  }

  return (
    <>
      <NotificationToasts />
      <div className="app">
        {menuOpen && (
          <button
            type="button"
            className="scrim"
            aria-label="Menyuni yopish"
            onClick={() => setMenuOpen(false)}
          />
        )}
        <aside className={`sidebar ${menuOpen ? "open" : ""}`}>
          <div className="brand">
            <div className="brandmark">T</div>
            <div className="brandname">
              Ta’lim<span>Ijro</span>
            </div>
          </div>

          <div className="navlabel">ASOSIY MENYU</div>
          <nav className="nav">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={pageId === item.id ? "active" : ""}
                onClick={() => go(item.id)}
                aria-current={pageId === item.id ? "page" : undefined}
              >
                <span className="navicon">
                  <Icon name={item.icon} size={18} />
                </span>
                {item.label}
                {item.id === "notifications" && unread > 0 && (
                  <span className="navbadge">{unread > 99 ? "99+" : unread}</span>
                )}
              </button>
            ))}
          </nav>

          <div className="sidebottom">
            <div className="sideprofile">
              <Avatar name={user.full_name} size={34} />
              <div>
                <strong>{user.full_name}</strong>
                <p>{roleLabel(user.role)}</p>
              </div>
            </div>
            <p className="sidenote">
              Eslatmalar ovozli bildirishnoma bilan keladi. Ovozni sozlamalarda
              boshqaring.
            </p>
          </div>
        </aside>

        <div className="main">
          <header className="topbar">
            <div className="topbarleft">
              <button
                type="button"
                className="iconbtn mobilemenu"
                aria-label="Menyuni ochish"
                onClick={() => setMenuOpen(true)}
              >
                <Icon name="menu" size={18} />
              </button>
              <div className="crumb">
                <b>{PAGE_TITLES[pageId]}</b>
                <span className="crumbdate">{today}</span>
              </div>
            </div>

            <div className="topactions">
              {desktopInstall && (
                <button
                  type="button"
                  className="iconbtn"
                  aria-label="Ish stoliga chiqarish"
                  title="Ish stoliga chiqarish"
                  onClick={() => triggerInstall()}
                >
                  <Icon name="download" size={18} />
                </button>
              )}
              <button
                type="button"
                className="iconbtn"
                aria-label="Bildirishnomalar"
                onClick={() => go("notifications")}
              >
                <Icon name="bell" size={18} />
                {unread > 0 && <i className="dot" />}
              </button>
              <div className="profile">
                <Avatar name={user.full_name} size={38} />
                <div>
                  <b>{user.full_name}</b>
                  <small>{roleLabel(user.role)}</small>
                </div>
              </div>
              <button
                type="button"
                className="iconbtn"
                aria-label="Tizimdan chiqish"
                title="Tizimdan chiqish"
                disabled={loggingOut}
                onClick={handleLogout}
              >
                {loggingOut ? <Spinner size={16} /> : <Icon name="logout" size={18} />}
              </button>
            </div>
          </header>

          <main className="content">
            <UpdateNotice />
            {content}
          </main>
        </div>
      </div>
    </>
  );
}
