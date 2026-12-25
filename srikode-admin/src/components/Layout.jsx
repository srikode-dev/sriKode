import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { LogOut, User, Menu, X, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useState } from "react";
import useAuthStore from "../store/authStore.js";
import AppVersion from "./AppVersion.jsx";
import { SidebarNav, SidebarNavCollapsed } from "./SidebarNav.jsx";
import { findNavItem } from "../utils/adminNav.js";

export default function Layout() {
  const { user, logout } = useAuthStore();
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
        <nav aria-label="Admin" className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-5">
          {isCollapsed ? <SidebarNavCollapsed /> : <SidebarNav />}
        </nav>

        {/* User Card & Logout Bottom */}
        <div className="border-t border-slate-800 p-3 bg-slate-950/40">
          {!isCollapsed ? (
            <div>
              <div className="flex items-center gap-3 mb-3 px-1">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-800 text-slate-300 font-bold border border-slate-700/50">
                  <User className="h-5 w-5" />
                </div>
                <div className="overflow-hidden min-w-0">
                  <p className="text-sm font-bold text-white truncate">{user?.name || "Admin"}</p>
                  <p className="text-xs text-slate-500 truncate">{user?.email || "admin@srikode.dev"}</p>
                </div>
              </div>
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
              <div 
                className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-800 text-slate-300 font-bold border border-slate-700/50"
                title={`${user?.name || "Admin"} (${user?.email || "admin@srikode.dev"})`}
              >
                <User className="h-5 w-5" />
              </div>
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
        <div className="fixed inset-0 z-50 flex md:hidden bg-slate-900/60 backdrop-blur-sm transition-opacity duration-300">
          <div className="flex w-72 flex-col bg-slate-900 shadow-xl border-r border-slate-800">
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
            <nav aria-label="Admin" className="flex-1 overflow-y-auto px-4 py-6">
              <SidebarNav onNavigate={() => setMobileMenuOpen(false)} />
            </nav>

            {/* User */}
            <div className="border-t border-slate-800 p-4 bg-slate-950/40">
              <div className="flex items-center gap-3 mb-4 px-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-800 text-slate-300">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">{user?.name || "Admin"}</p>
                  <p className="text-xs text-slate-500">{user?.email || "admin@srikode.dev"}</p>
                </div>
              </div>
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
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 md:px-6 shadow-xs z-10 shrink-0">
          <div className="flex items-center gap-3 md:gap-4">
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

            <h1 className="text-lg md:text-xl font-bold text-slate-800 tracking-tight leading-none truncate">
              {getPageTitle()}
            </h1>
          </div>

          <div className="flex items-center gap-4">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 border border-blue-100">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Live Backend Connected
            </span>
            <div className="h-8 w-px bg-slate-200 hidden sm:block"></div>
            <div className="flex items-center gap-2.5">
              <span className="text-sm font-semibold text-slate-700 hidden sm:inline-block">
                {user?.name || "Admin"}
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-white text-sm font-bold shadow-sm">
                {(user?.name || "Admin")[0].toUpperCase()}
              </div>
            </div>
          </div>
        </header>

        {/* Router Outlet content injection */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
