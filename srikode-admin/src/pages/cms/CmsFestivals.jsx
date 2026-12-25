import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { PartyPopper, Plus, Sparkles, Pencil, Trash2, X, Loader, CalendarDays, Save } from "lucide-react";
import { toast } from "sonner";
import useCmsStore from "../../store/cmsStore.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import { SkeletonForm } from "../../components/ui/Skeleton.jsx";
import FestivalMark from "../../components/FestivalMark.jsx";
import { confirmAction } from "../../utils/confirm.js";
import { ACCENTS, DECORS, usualFestivals, eventStatus, activeEvent, dayString } from "../../utils/festivals.js";

const EMOJIS = ["🎄", "🎆", "🪔", "🎨", "🌙", "🪁", "🔥", "🌺", "🦚", "🧡", "🕊️", "🏹", "🙏", "🧧", "🌼", "🔱", "🌾", "🪷", "🐣", "💻", "🛠️", "☀️", "🍂", "💐", "🧘", "🎉", "flag"];
const input = "mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
const STATUS = {
  live: { label: "Live now", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  upcoming: { label: "Upcoming", cls: "bg-blue-50 text-blue-700 border-blue-200" },
  ended: { label: "Ended", cls: "bg-slate-50 text-slate-500 border-slate-200" },
  off: { label: "Off", cls: "bg-amber-50 text-amber-700 border-amber-200" },
};
const FILTERS = [
  { id: "coming", label: "Live & upcoming" },
  { id: "all", label: "All" },
  { id: "ended", label: "Ended" },
];

const fmt = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const range = (e) => (e.startDate === e.endDate ? fmt(e.startDate) : `${fmt(e.startDate)} – ${fmt(e.endDate)}`);
const strip = ({ name, greeting, message, emoji, decor, accent, startDate, endDate, active }) => ({ name, greeting, message, emoji, decor, accent, startDate, endDate, active });

/** How the bar looks on the website, in light and dark mode. */
function BarPreview({ e }) {
  const accent = (ACCENTS[e.accent] || ACCENTS.blue).className;
  const text = (
    <>
      <FestivalMark festival={e} className="text-base" />
      <span className="min-w-0 truncate">
        <b>{e.greeting || "Your greeting"}!</b> {e.message}
      </span>
    </>
  );
  return (
    <div className="space-y-2">
      {[
        ["Light mode", "bg-linear-to-r from-sky-50 via-indigo-50 to-rose-50 text-slate-800 border border-slate-200"],
        ["Dark mode", "bg-linear-to-r from-slate-950 via-indigo-950 to-slate-950 text-white"],
      ].map(([label, cls]) => (
        <div key={label}>
          <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
          <div className={`relative flex h-10 items-center justify-center gap-2 overflow-hidden rounded-lg px-4 text-xs ${cls}`}>
            {text}
            <span className={`absolute inset-x-0 bottom-0 h-0.5 bg-linear-to-r ${accent}`} />
          </div>
        </div>
      ))}
      <p className="text-[11px] text-slate-400">Animation on the site: {DECORS[e.decor] || "None"}.</p>
    </div>
  );
}

/** Add / edit one festival. */
function EventEditor({ initial, saving, onSave, onClose }) {
  const [e, setE] = useState(initial);
  const set = (k, v) => setE((prev) => ({ ...prev, [k]: v }));
  const valid = e.name.trim() && e.greeting.trim() && e.startDate && e.endDate && e.endDate >= e.startDate;

  useEffect(() => {
    const onKey = (ev) => ev.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="sk-fade fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-3 backdrop-blur-sm sm:p-6" onMouseDown={onClose}>
      <div className="sk-pop my-auto w-full max-w-3xl rounded-2xl bg-white shadow-2xl" onMouseDown={(ev) => ev.stopPropagation()} role="dialog" aria-modal="true" aria-label="Festival">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-bold text-slate-800">{initial.name ? `Edit ${initial.name}` : "Add a festival or event"}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid gap-5 p-5 lg:grid-cols-[1fr_300px]">
          <div className="min-w-0 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-bold text-slate-700">
                Name <span className="font-normal text-slate-400">(only you see this)</span>
                <input className={input} value={e.name} maxLength={60} onChange={(ev) => set("name", ev.target.value)} placeholder="Diwali" />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Greeting
                <input className={input} value={e.greeting} maxLength={80} onChange={(ev) => set("greeting", ev.target.value)} placeholder="Happy Diwali" />
              </label>
            </div>
            <label className="block text-xs font-bold text-slate-700">
              Message <span className="font-normal text-slate-400">(after the greeting, on larger screens)</span>
              <input className={input} value={e.message} maxLength={140} onChange={(ev) => set("message", ev.target.value)} placeholder="Warm wishes from SriKode, and happy coding." />
            </label>

            <div>
              <p className="text-xs font-bold text-slate-700">Emoji</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => set("emoji", em)}
                    title={em === "flag" ? "India's flag" : em}
                    className={`flex h-9 w-9 items-center justify-center rounded-lg border text-lg transition cursor-pointer ${e.emoji === em ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100" : "border-slate-200 hover:border-slate-300"}`}
                  >
                    <FestivalMark festival={{ emoji: em }} />
                  </button>
                ))}
                <input
                  className="h-9 w-20 rounded-lg border border-slate-200 px-2 text-center text-lg outline-none focus:border-blue-500"
                  value={e.emoji === "flag" ? "" : e.emoji}
                  maxLength={8}
                  onChange={(ev) => set("emoji", ev.target.value)}
                  placeholder="Other"
                  aria-label="Other emoji"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-bold text-slate-700">
                Animation
                <select className={input} value={e.decor} onChange={(ev) => set("decor", ev.target.value)}>
                  {Object.entries(DECORS).map(([k, label]) => (
                    <option key={k} value={k}>{label}</option>
                  ))}
                </select>
              </label>
              <div>
                <p className="text-xs font-bold text-slate-700">Colours</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {Object.entries(ACCENTS).map(([k, a]) => (
                    <button
                      key={k}
                      type="button"
                      title={a.label}
                      aria-label={a.label}
                      onClick={() => set("accent", k)}
                      className={`h-7 w-7 rounded-full bg-linear-to-br ${a.className} ring-offset-2 transition cursor-pointer ${e.accent === k ? "ring-2 ring-blue-500" : "ring-1 ring-black/10 hover:scale-110"}`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-bold text-slate-700">
                Show from
                <input type="date" className={input} value={e.startDate} onChange={(ev) => set("startDate", ev.target.value)} />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Until (including this day)
                <input type="date" className={input} value={e.endDate} min={e.startDate} onChange={(ev) => set("endDate", ev.target.value)} />
              </label>
            </div>
            {e.endDate && e.startDate && e.endDate < e.startDate && <p className="text-xs font-semibold text-red-600">The end date is before the start date.</p>}

            <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={e.active} onChange={(ev) => set("active", ev.target.checked)} className="h-4 w-4 accent-blue-600" />
              Switched on (shows automatically between these dates)
            </label>
          </div>

          <aside className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/60 p-4">
            <p className="mb-3 text-xs font-bold text-slate-700">Preview</p>
            <BarPreview e={e} />
          </aside>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer">
            Cancel
          </button>
          <button
            type="button"
            disabled={!valid || saving}
            onClick={() => onSave(e)}
            className="flex items-center gap-2 rounded-xl bg-linear-to-r from-blue-600 to-indigo-500 px-5 py-2.5 text-sm font-bold text-white shadow-[0_0_16px_-4px_rgba(59,130,246,0.7)] transition hover:brightness-110 disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save festival
          </button>
        </div>
      </div>
    </div>
  );
}

/** Festivals & greetings: the greeting bar on the website, and when each one shows. */
export default function CmsFestivals() {
  const { config, loading, saving, fetchConfig, updateConfig } = useCmsStore();
  const [filter, setFilter] = useState("coming");
  const [editing, setEditing] = useState(null); // { index, event } (index -1 = new)

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  const enabled = config?.festive?.enabled !== false;
  const events = useMemo(() => (config?.festive?.events || []).map(strip), [config]);
  const today = dayString();
  const liveId = activeEvent(events, today);
  const live = liveId ? events.find((e) => e.name === liveId.name && e.startDate === liveId.startDate) : null;

  const shown = events
    .map((e, index) => ({ e, index, status: eventStatus(e, today) }))
    .filter(({ status }) => (filter === "all" ? true : filter === "ended" ? status === "ended" : status !== "ended"))
    .sort((a, b) => (filter === "ended" ? b.e.startDate.localeCompare(a.e.startDate) : a.e.startDate.localeCompare(b.e.startDate)));

  const persist = async (list, message) => {
    const res = await updateConfig({ festive: { events: list } });
    if (res.success && message) toast.success(message);
    return res.success;
  };

  const toggleSite = async () => {
    const res = await updateConfig({ festive: { enabled: !enabled } });
    if (res.success) toast.success(!enabled ? "The greeting bar is on." : "The greeting bar is off.");
  };

  const saveEvent = async (e) => {
    const list = [...events];
    if (editing.index === -1) list.push(strip(e));
    else list[editing.index] = strip(e);
    if (await persist(list, editing.index === -1 ? `${e.name} added.` : `${e.name} saved.`)) setEditing(null);
  };

  const toggleEvent = (index) => {
    const list = events.map((e, i) => (i === index ? { ...e, active: !e.active } : e));
    persist(list, list[index].active ? `${list[index].name} switched on.` : `${list[index].name} switched off.`);
  };

  const removeEvent = async (index) => {
    const ok = await confirmAction({ title: `Delete ${events[index].name}?`, message: "It will no longer show on the website.", confirmLabel: "Delete", danger: true });
    if (ok) persist(events.filter((_, i) => i !== index), "Festival deleted.");
  };

  const addUsual = async () => {
    const have = new Set(events.map((e) => `${e.name}|${e.startDate}`));
    const fresh = usualFestivals().filter((e) => !have.has(`${e.name}|${e.startDate}`));
    if (!fresh.length) return toast.info("The usual festivals for the next 12 months are already in your list.");
    await persist([...events, ...fresh], `Added ${fresh.length} festivals. Edit or switch off any you don't want.`);
  };

  const removeEnded = async () => {
    const ended = events.filter((e) => eventStatus(e, today) === "ended").length;
    if (!ended) return;
    const ok = await confirmAction({ title: `Delete ${ended} ended ${ended === 1 ? "festival" : "festivals"}?`, message: "Only ones whose dates have passed.", confirmLabel: "Delete", danger: true });
    if (ok) persist(events.filter((e) => eventStatus(e, today) !== "ended"), "Ended festivals deleted.");
  };

  const newEvent = () => {
    const tomorrow = dayString(new Date(Date.now() + 864e5));
    setEditing({ index: -1, event: { name: "", greeting: "", message: "Warm wishes from SriKode, and happy coding.", emoji: "🎉", decor: "petals", accent: "blue", startDate: today, endDate: tomorrow, active: true } });
  };

  if (loading && !config) return <SkeletonForm />;

  return (
    <div className="space-y-5">
      <PageHeader icon={PartyPopper} title="Festivals & greetings" desc="A greeting bar at the top of the website for festivals and special days. You choose what shows, and when.">
        <button
          type="button"
          onClick={newEvent}
          className="flex shrink-0 items-center gap-2 rounded-xl bg-linear-to-r from-blue-600 to-indigo-500 px-5 py-2.5 text-sm font-bold text-white shadow-[0_0_16px_-4px_rgba(59,130,246,0.7)] transition hover:brightness-110 cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Add festival
        </button>
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-[1fr_380px] lg:items-start">
        {/* List */}
        <section className="min-w-0 rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
            <div className="flex flex-wrap gap-1.5">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${filter === f.id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={addUsual} disabled={saving} className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-blue-300 hover:text-blue-600 disabled:opacity-50 cursor-pointer">
                <Sparkles className="h-3.5 w-3.5" /> Add the usual festivals
              </button>
              {filter === "ended" && shown.length > 0 && (
                <button type="button" onClick={removeEnded} className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer">
                  <Trash2 className="h-3.5 w-3.5" /> Delete ended
                </button>
              )}
            </div>
          </div>

          {shown.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={CalendarDays}
                title={events.length ? "Nothing here" : "No festivals yet"}
                text={events.length ? "Try another filter." : "Add the usual Indian festivals for the next 12 months in one go, or add your own."}
                action={events.length ? undefined : { label: "Add the usual festivals", onClick: addUsual }}
              />
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {shown.map(({ e, index, status }) => (
                <li key={`${e.name}-${e.startDate}-${index}`} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-linear-to-br ${(ACCENTS[e.accent] || ACCENTS.blue).className} text-lg shadow-sm`}>
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/90">
                      <FestivalMark festival={e} />
                    </span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-800">
                      {e.name}
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${STATUS[status].cls}`}>{STATUS[status].label}</span>
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {range(e)} · “{e.greeting}”
                    </p>
                  </div>
                  <div className="ml-auto flex items-center gap-1">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={e.active}
                      aria-label={`${e.name} on or off`}
                      onClick={() => toggleEvent(index)}
                      disabled={saving}
                      className={`relative mr-1 h-6 w-10 shrink-0 rounded-full transition disabled:opacity-60 cursor-pointer ${e.active ? "bg-blue-600" : "bg-slate-300"}`}
                    >
                      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${e.active ? "left-[18px]" : "left-0.5"}`} />
                    </button>
                    <button type="button" onClick={() => setEditing({ index, event: e })} aria-label={`Edit ${e.name}`} className="rounded-lg p-2 text-slate-400 transition hover:bg-blue-50 hover:text-blue-600 cursor-pointer">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => removeEvent(index)} aria-label={`Delete ${e.name}`} className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600 cursor-pointer">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Switch + today */}
        <aside className="min-w-0 space-y-4">
          <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-bold text-slate-800">Show the greeting bar</h3>
              <p className="mt-0.5 text-xs text-slate-500">Turns the bar off on the website for everyone, whatever is in the list.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              aria-label="Show the greeting bar on the website"
              onClick={toggleSite}
              disabled={saving}
              className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-60 cursor-pointer ${enabled ? "bg-linear-to-r from-blue-600 to-indigo-500 shadow-[0_0_14px_-3px_rgba(59,130,246,0.7)]" : "bg-slate-300"}`}
            >
              <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${enabled ? "left-6" : "left-1"}`} />
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <p className="text-sm font-bold text-slate-800">Showing today</p>
            {live && enabled ? (
              <div className="mt-3">
                <BarPreview e={live} />
                <p className="mt-2 text-xs text-slate-500">{live.name} · {range(live)}</p>
              </div>
            ) : (
              <p className="mt-1 text-xs text-slate-500">
                {!enabled ? "The bar is switched off." : "Nothing today. The bar appears by itself when a festival's dates arrive."}
              </p>
            )}
          </div>

          <p className="px-1 text-[11px] leading-relaxed text-slate-400">
            Dates follow India's calendar. Changes show on the website within about a minute. Visitors can close the bar, and it
            stays closed for them until the next festival.
          </p>
        </aside>
      </div>

      {/* Rendered at the top of the page so the overlay covers the whole screen */}
      {editing && createPortal(<EventEditor initial={editing.event} saving={saving} onSave={saveEvent} onClose={() => setEditing(null)} />, document.body)}
    </div>
  );
}
