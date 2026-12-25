import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronDown, LogOut, UserCog } from "lucide-react";
import UserAvatar from "./ui/UserAvatar.jsx";

/** Your name and picture in the header; opens a small menu with My account and Log out. */
export default function AccountMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const { pathname } = useLocation();

  // Close on page change, outside click or Escape
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const name = user?.name || "Admin";

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Your account"
        className={`group flex items-center gap-2 rounded-full py-0.5 pl-0.5 pr-1.5 transition cursor-pointer xl:pl-3 ${
          open ? "bg-slate-100" : "hover:bg-slate-50"
        }`}
      >
        <span className="hidden text-sm font-semibold text-slate-700 transition group-hover:text-blue-600 xl:inline-block">{name}</span>
        <UserAvatar user={user} className="h-9 w-9 text-sm shadow-sm ring-2 ring-white transition group-hover:shadow-[0_0_14px_-2px_rgba(59,130,246,0.7)]" />
        <ChevronDown className={`hidden h-4 w-4 text-slate-400 transition sm:block ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div role="menu" className="sk-pop absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3">
            <UserAvatar user={user} className="h-10 w-10 text-sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-800">{name}</p>
              {user?.email && <p className="truncate text-xs text-slate-500">{user.email}</p>}
            </div>
          </div>
          <div className="p-1.5">
            <Link
              to="/profile"
              role="menuitem"
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
            >
              <UserCog className="h-4 w-4" /> My account
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={onLogout}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-red-50 hover:text-red-600 cursor-pointer"
            >
              <LogOut className="h-4 w-4" /> Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
