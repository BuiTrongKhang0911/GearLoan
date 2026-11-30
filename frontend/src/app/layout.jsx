import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Boxes,
  ClipboardList,
  LayoutDashboard,
  Menu,
  PackageCheck,
  Tag,
  Users,
  X,
  LogOut,
} from "lucide-react";
import { Button, ErrorNote } from "../components/ui.jsx";
import { api } from "../lib/api.js";
import { initial, label } from "../lib/display.js";
import { useAuth } from "./providers.jsx";
export function Brand() {
  return (
    <span className="brand">
      <span className="brand-icon">
        <PackageCheck size={22} />
      </span>
      GearLoan
    </span>
  );
}
const common = [
  ["/", "Overview", LayoutDashboard],
  ["/equipment", "Equipment", Boxes],
];
export function Layout() {
  const { user, setUser } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const drawer = useRef(null);
  const menuButton = useRef(null);
  useEffect(() => {
    if (!open) return;
    const dialog = drawer.current;
    const trigger = menuButton.current;
    const mobile = window.matchMedia("(max-width: 800px)");
    const closeOnDesktop = () => {
      if (!mobile.matches) setOpen(false);
    };
    dialog.showModal();
    mobile.addEventListener("change", closeOnDesktop);
    return () => {
      mobile.removeEventListener("change", closeOnDesktop);
      dialog.close();
      if (trigger?.isConnected) trigger.focus();
    };
  }, [open]);
  const [signOut, setSignOut] = useState({ busy: false, error: null });
  const admin = user.role === "ADMIN";
  const links = [
    ...common,
    ["/loans", admin ? "Loans" : "My loans", ClipboardList],
    ...(admin
      ? [
          ["/admin/categories", "Categories", Tag],
          ["/admin/users", "Members", Users],
        ]
      : []),
  ];
  const active = [...links]
    .reverse()
    .find(
      ([path]) =>
        location.pathname === path ||
        (path !== "/" && location.pathname.startsWith(path + "/")),
    );
  function navigation(mobile = false) {
    return (
      <>
        <div className="sidebar-head">
          <Link to="/" onClick={() => setOpen(false)}>
            <Brand />
          </Link>
          {mobile && (
            <button
              type="button"
              className="icon-button"
              aria-label="Close navigation"
              onClick={() => setOpen(false)}
            >
              <X size={20} />
            </button>
          )}
        </div>
        <nav aria-label="Main navigation">
          {links.map(([to, name, Icon]) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              onClick={() => setOpen(false)}
            >
              <Icon size={19} />
              {name}
            </NavLink>
          ))}
        </nav>
      </>
    );
  }
  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside className="sidebar desktop-sidebar">{navigation()}</aside>
      {open && (
        <dialog
          ref={drawer}
          className="sidebar sidebar-drawer"
          aria-label="Navigation menu"
          onCancel={(event) => {
            event.preventDefault();
            setOpen(false);
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              const { left, right, top, bottom } =
                event.currentTarget.getBoundingClientRect();
              if (
                event.clientX < left ||
                event.clientX > right ||
                event.clientY < top ||
                event.clientY > bottom
              )
                setOpen(false);
            }
          }}
        >
          {navigation(true)}
        </dialog>
      )}
      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="icon-button mobile-only"
              aria-label="Open navigation"
              ref={menuButton}
              aria-haspopup="dialog"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              <Menu size={21} />
            </button>
            <Link to="/" className="crumb-home">
              Workspace
            </Link>
            <span className="crumb-home">/</span>
            <strong>{active?.[1] ?? "Page"}</strong>
          </div>
          <details className="account-menu">
            <summary aria-label="Account menu">
              <span className="avatar">{initial(user.fullName)}</span>
              <span className="account-name">
                <strong>{user.fullName}</strong>
                <small>{label(user.role)}</small>
              </span>
            </summary>
            <div className="account-popover">
              <strong>{user.fullName}</strong>
              <span>{user.email}</span>
              <ErrorNote error={signOut.error} />
              <Button
                icon={LogOut}
                disabled={signOut.busy}
                onClick={async () => {
                  setSignOut({ busy: true, error: null });
                  try {
                    await api("/auth/logout", { method: "POST" });
                    setUser(null);
                  } catch (error) {
                    setSignOut({ busy: false, error });
                  }
                }}
              >
                {signOut.busy ? "Signing out…" : "Sign out"}
              </Button>
            </div>
          </details>
        </header>
        <main id="main" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
