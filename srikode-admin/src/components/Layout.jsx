import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { LogOut, Menu, X, PanelLeftClose, PanelLeftOpen, Search, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import useAuthStore from "../store/authStore.js";
import AppVersion from "./AppVersion.jsx";
import { SidebarNav, SidebarNavCollapsed } from "./SidebarNav.jsx";
import { findNavItem, findNavSection } from "../utils/adminNav.js";
import CommandPalette from "./CommandPalette.jsx";
import HeaderClock from "./HeaderClock.jsx";
import { openSearch } from "../utils/search.js";
import UserAvatar from "./ui/UserAvatar.jsx";

export default function Layout() {
  const { user, logout, refreshUser } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem("srikode_admin_sidebar_collapsed") === "true";
    } catch {
      return false;
    }
  });

  const toggleSidebar = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("srikode_admin_sidebar_collapsed", String(next));
      } catch {
        // localStorage fallback
      }
      return next;
    });
  };

  // Pick up the latest name and photo from My profile
  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Close the phone menu with Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e) => e.key === "Escape" && setMobileMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileMenuOpen]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const getPageTitle = () => {
    const { pathname } = location;
    if (pathname.startsWith("/blogs/new")) return "Create New Blog";
    if (pathname.startsWith("/blogs/bulk")) return "Bulk Import Blogs";
    if (pathname.startsWith("/blogs/edit")) return "Edit Blog Post";
    return findNavItem(pathname)?.name || "Admin Panel";
  };
  const sectionLabel = location.pathname.startsWith("/blogs/") ? "Content" : findNavSection(location.pathname)?.label;

  return (
    <div className="flex h-screen bg-slate-100 overflow-hidden">
      {/* ── DESKTOP SIDEBAR ─────────────────────────────────────── */}
      <aside 
        className={`hidden md:flex flex-col bg-slate-900 text-slate-300 shadow-xl border-r border-slate-800 transition-all duration-300 ease-in-out shrink-0 select-none z-20 ${
          isCollapsed ? "w-20" : "w-64"
        }`}
      >
        {/* Brand & Collapse Toggle */}
        <div className="flex h-16 items-center border-b border-slate-800 bg-slate-950 px-4">
          {!isCollapsed ? (
            <div className="flex w-full items-center justify-between">
              <Link to="/" className="flex items-center gap-2.5 overflow-hidden hover:opacity-90 transition-opacity">
                <img src="/srikode-logo-dark.svg" alt="SriKode" className="h-8 w-auto object-contain" />
                <span className="rounded bg-blue-500/10 px-1.5 py-0.5 text-[9px] font-bold text-blue-400 border border-blue-500/20">
                  ADMIN
                </span>
              </Link>
              <button
                type="button"
                onClick={toggleSidebar}
                title="Collapse sidebar"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
              >
                <PanelLeftClose className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <div className="flex w-full items-center justify-center">
              <button
                type="button"
                onClick={toggleSidebar}
                title="Expand sidebar"
                className="group relative flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 border border-slate-800 shadow-md shadow-blue-600/10 hover:border-blue-500/50 hover:scale-105 transition cursor-pointer"
              >
                <img src="/favicon.png" alt="SriKode" className="h-7 w-7 object-contain group-hover:hidden" />
                <PanelLeftOpen className="hidden group-hover:block h-5 w-5 text-blue-400" />
              </button>
            </div>
          )}
        </div>

        {/* Sidebar Navigation */}
        <nav aria-label="Admin" className="sk-scroll-dark flex-1 overflow-y-auto overflow-x-hidden px-3 py-5">
          {isCollapsed ? <SidebarNavCollapsed /> : <SidebarNav />}
        </nav>

        {/* User Card & Logout Bottom */}
        <div className="border-t border-slate-800 p-3 bg-slate-950/40">
          {!isCollapsed ? (
            <div>
              <Link to="/profile" title="My profile" className="flex items-center gap-3 mb-3 rounded-xl px-1 py-1 transition hover:bg-slate-800/60">
                <UserAvatar user={user} className="h-10 w-10 text-sm ring-2 ring-slate-700/60" />
                <div className="overflow-hidden min-w-0">
                  <p className="text-sm font-bold text-white truncate">{user?.name || "Admin"}</p>
                  <p className="text-xs text-slate-500 truncate">{user?.email || "admin@srikode.dev"}</p>
                </div>
              </Link>
              <button
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900/60 hover:bg-red-500/10 hover:border-red-500/30 hover:text-red-400 py-2.5 text-xs font-semibold text-slate-400 transition cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Log Out
              </button>
              <div className="mt-2.5"><AppVersion /></div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <Link to="/profile" title={`My profile: ${user?.name || "Admin"}`}>
                <UserAvatar user={user} className="h-10 w-10 text-sm ring-2 ring-slate-700/60 transition hover:ring-blue-500/60" />
              </Link>
              <button
                onClick={handleLogout}
                title="Log Out"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/60 hover:bg-red-500/10 hover:border-red-500/30 hover:text-red-400 text-slate-400 transition cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
              <AppVersion compact />
            </div>
          )}
        </div>
      </aside>

      {/* ── MOBILE DRAWER NAVIGATION ───────────────────────────── */}
      {mobileMenuOpen && (
        <div className="sk-fade fixed inset-0 z-50 flex md:hidden bg-slate-900/60 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)}>
          <div className="sk-drawer flex w-72 max-w-[85vw] flex-col bg-slate-900 shadow-xl border-r border-slate-800" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="flex h-16 items-center justify-between px-6 border-b border-slate-800 bg-slate-950">
              <div className="flex items-center gap-2">
                <img src="/srikode-logo-dark.svg" alt="SriKode" className="h-7 w-auto object-contain" />
                <span className="rounded bg-blue-500/10 px-1.5 py-0.5 text-[9px] font-bold text-blue-400 border border-blue-500/20">
                  ADMIN
                </span>
              </div>
              <button 
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Menu */}
            <nav aria-label="Admin" className="sk-scroll-dark flex-1 overflow-y-auto px-4 py-6">
              <SidebarNav onNavigate={() => setMobileMenuOpen(false)} />
            </nav>

            {/* User */}
            <div className="border-t border-slate-800 p-4 bg-slate-950/40">
              <Link to="/profile" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 mb-4 rounded-xl px-2 py-1 transition hover:bg-slate-800/60">
                <UserAvatar user={user} className="h-10 w-10 text-sm ring-2 ring-slate-700/60" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">{user?.name || "Admin"}</p>
                  <p className="truncate text-xs text-slate-500">{user?.email || "admin@srikode.dev"}</p>
                </div>
              </Link>
              <button
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900/50 hover:bg-red-500/10 hover:border-red-500/20 hover:text-red-400 py-2.5 text-xs font-semibold text-slate-400 transition"
              >
                <LogOut className="h-4 w-4" />
                Log Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MAIN CONTENT WORKSPACE ─────────────────────────────── */}
      <div className="flex flex-1 flex-col overflow-hidden min-w-0">
        {/* Top Navbar */}
        <header className="flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 sm:px-5 xl:px-6 shadow-xs z-10 shrink-0">
          <div className="flex min-w-0 items-center gap-3 md:gap-4">
            {/* Mobile menu trigger */}
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden transition cursor-pointer"
            >
              <Menu className="h-6 w-6" />
            </button>

            {/* Desktop Sidebar Toggle */}
            <button
              type="button"
              onClick={toggleSidebar}
              title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden md:flex items-center justify-center rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition cursor-pointer border border-transparent hover:border-slate-200"
            >
              {isCollapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
            </button>

            <div className="min-w-0">
              {sectionLabel && (
                <p className="hidden sm:flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 leading-none mb-1">
                  {sectionLabel} <ChevronRight className="h-3 w-3" />
                </p>
              )}
              <h1 className="text-base md:text-lg font-bold text-slate-800 tracking-tight leading-none truncate">
                {getPageTitle()}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 md:gap-4">
            <button
              type="button"
              onClick={openSearch}
              title="Search (Ctrl + K)"
              className="flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-slate-500 transition hover:border-blue-300 hover:bg-white hover:text-blue-600 hover:shadow-[0_0_14px_-4px_rgba(59,130,246,0.6)] cursor-pointer lg:w-56 lg:px-3 2xl:w-64"
            >
              <Search className="h-4 w-4 shrink-0" />
              <span className="hidden flex-1 truncate whitespace-nowrap text-left text-xs lg:block">Search…</span>
              <kbd className="hidden rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 lg:block">Ctrl K</kbd>
            </button>
            <HeaderClock />
            <div className="h-8 w-px bg-slate-200 hidden sm:block"></div>
            <Link to="/profile" title="My profile" className="group flex items-center gap-2.5 rounded-full">
              <span className="text-sm font-semibold text-slate-700 hidden xl:inline-block group-hover:text-blue-600 transition">
                {user?.name || "Admin"}
              </span>
              <UserAvatar user={user} className="h-9 w-9 text-sm shadow-sm ring-2 ring-white transition group-hover:shadow-[0_0_14px_-2px_rgba(59,130,246,0.7)]" />
            </Link>
          </div>
        </header>

        {/* Router Outlet content injection */}
        <main className="flex-1 overflow-y-auto px-3 py-4 sm:p-5 xl:px-6">
          <div key={location.pathname} className="sk-up">
            <Outlet />
          </div>
        </main>
        <CommandPalette />
      </div>
    </div>
  );
}
