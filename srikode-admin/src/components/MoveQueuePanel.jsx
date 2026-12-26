import { useEffect, useMemo, useState } from "react";
import { MoveRight, Loader2, CalendarRange, StretchHorizontal } from "lucide-react";
import { toast } from "sonner";
import { scheduleApi, formatIst } from "../utils/bulkImport.js";
import { slotsApi, timeLabel, istDate, istTime, addDaysStr, slotIso } from "../utils/publishSlots.js";
import { confirmAction } from "../utils/confirm.js";

const todayIst = () => istDate(new Date());

/**
 * Move the queue: shift upcoming posts by some days, or spread them into chosen daily slots
 * (for example one a day in the morning). Live posts and drafts without a date are never touched.
 */
export default function MoveQueuePanel({ blogs = [], onChange, disabled = false }) {
  const [mode, setMode] = useState("spread"); // "spread" | "shift"
  const [slots, setSlots] = useState([]);
  const [busy, setBusy] = useState(false);

  // Shift
  const [days, setDays] = useState(7);
  const [shiftSlot, setShiftSlot] = useState(""); // "" = every slot

  // Spread
  const [start, setStart] = useState(() => addDaysStr(todayIst(), 1));
  const [times, setTimes] = useState([]);
  const [includePaused, setIncludePaused] = useState(false);

  useEffect(() => {
    let alive = true;
    slotsApi
      .get()
      .then((list) => {
        if (!alive) return;
        setSlots(list || []);
        setTimes((list || []).slice(0, 1).map((s) => s.time));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const upcoming = useMemo(
    () =>
      blogs
        .filter((b) => !b.isPublished && (b.scheduledAt || b.pausedScheduleAt))
        .map((b) => ({ at: new Date(b.scheduledAt || b.pausedScheduleAt), paused: !b.scheduledAt })),
    [blogs]
  );
  const scheduledCount = upcoming.filter((p) => !p.paused).length;
  const pausedCount = upcoming.length - scheduledCount;
  const nameOf = (time) => slots.find((s) => s.time === time)?.name;
  const slotLabel = (time) => (nameOf(time) ? `${nameOf(time)} (${timeLabel(time)})` : timeLabel(time));

  // Preview for Spread: how many posts and when the last one would go live
  const spreadCount = includePaused ? upcoming.length : scheduledCount;
  const spreadPreview = useMemo(() => {
    if (!spreadCount || !times.length || !start) return null;
    const sorted = [...times].sort();
    const now = Date.now();
    let first = null;
    let last = null;
    let n = 0;
    for (let day = start, guard = 0; n < spreadCount && guard < 3700; day = addDaysStr(day, 1), guard++) {
      for (const t of sorted) {
        const iso = slotIso(day, t);
        if (new Date(iso).getTime() > now && n < spreadCount) {
          first ??= iso;
          last = iso;
          n++;
        }
      }
    }
    return { first, last };
  }, [spreadCount, times, start]);

  const shiftCount = upcoming.filter((p) => !shiftSlot || istTime(p.at) === shiftSlot).length;
  const slotTimesInQueue = [...new Set(upcoming.map((p) => istTime(p.at)))].sort();

  const toggleTime = (time) => setTimes((prev) => (prev.includes(time) ? prev.filter((t) => t !== time) : [...prev, time]));

  const handleSpread = async () => {
    if (!spreadPreview) return;
    const perDay = times.length;
    const ok = await confirmAction({
      title: "Re-plan the queue?",
      message: `${spreadCount} post(s) keep their order and go out ${perDay === 1 ? "one a day" : `${perDay} a day`} at ${[...times]
        .sort()
        .map(timeLabel)
        .join(" and ")}, from ${formatIst(spreadPreview.first)} to ${formatIst(spreadPreview.last)}. Download a backup first if you want to undo this later.`,
      confirmLabel: "Re-plan"
    });
    if (!ok) return;
    setBusy(true);
    try {
      const { moved, last } = await scheduleApi.spread({ start, times, includePaused });
      toast.success(`${moved} post(s) re-planned. The last one goes live ${last ? formatIst(last) : "as planned"}.`);
      onChange?.();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || "Couldn't re-plan the queue.");
    } finally {
      setBusy(false);
    }
  };

  const handleShift = async () => {
    const n = Number(days);
    if (!Number.isInteger(n) || n === 0 || Math.abs(n) > 365) {
      toast.error("Days must be a whole number between -365 and 365, not 0.");
      return;
    }
    const ok = await confirmAction({
      title: "Move the posts?",
      message: `${shiftCount} post(s)${shiftSlot ? ` in the ${slotLabel(shiftSlot)} slot` : ""} move ${Math.abs(n)} day(s) ${n > 0 ? "later" : "earlier"}, same time of day.`,
      confirmLabel: "Move"
    });
    if (!ok) return;
    setBusy(true);
    try {
      const { moved, skipped } = await scheduleApi.shift(n, shiftSlot || undefined);
      toast.success(`${moved} post(s) moved ${Math.abs(n)} day(s) ${n > 0 ? "later" : "earlier"}.`);
      if (skipped?.length) toast.warning(`${skipped.length} post(s) stayed put because the new day had already passed.`, { duration: 8000 });
      onChange?.();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || "Couldn't move the posts.");
    } finally {
      setBusy(false);
    }
  };

  const locked = disabled || busy;
  const tab = (key, label, Icon) => (
    <button
      type="button"
      onClick={() => setMode(key)}
      className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-bold transition ${
        mode === key ? "bg-white text-blue-700 shadow-sm" : "text-slate-500 hover:text-slate-700"
      }`}
    >
      <Icon className="h-3.5 w-3.5" /> {label}
    </button>
  );
  const field = "block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-blue-400";

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Move the queue</h3>
        <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
          {upcoming.length} upcoming
        </span>
      </div>

      <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
        {tab("spread", "Spread out", StretchHorizontal)}
        {tab("shift", "Shift by days", CalendarRange)}
      </div>

      {mode === "spread" ? (
        <div className="space-y-3">
          <p className="text-[11px] leading-relaxed text-slate-500">
            Keeps the order and gives every post a new day, filling only the times you tick. Tick one time for one post a day.
          </p>
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-slate-600">Start from</span>
            <input type="date" value={start} min={todayIst()} onChange={(e) => setStart(e.target.value)} className={field} />
          </label>
          <div>
            <span className="mb-1 block text-[11px] font-semibold text-slate-600">Times to use each day</span>
            <div className="flex flex-wrap gap-1.5">
              {slots.map((s) => (
                <label
                  key={s.id}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    times.includes(s.time) ? "border-blue-300 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-500"
                  }`}
                >
                  <input type="checkbox" className="accent-blue-600" checked={times.includes(s.time)} onChange={() => toggleTime(s.time)} />
                  {s.name} · {timeLabel(s.time)}
                </label>
              ))}
              {!slots.length && <span className="text-[11px] text-slate-400">No slots yet. Add them under Publishing slots.</span>}
            </div>
          </div>
          {pausedCount > 0 && (
            <label className="flex items-center gap-2 text-[11px] text-slate-600">
              <input type="checkbox" className="accent-blue-600" checked={includePaused} onChange={(e) => setIncludePaused(e.target.checked)} />
              Include the {pausedCount} paused post(s) (they&apos;ll be scheduled again)
            </label>
          )}
          {spreadPreview ? (
            <p className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-[11px] leading-relaxed text-slate-600">
              <strong className="text-slate-800">{spreadCount}</strong> post(s), {times.length === 1 ? "one a day" : `${times.length} a day`}
              <br />
              First: {formatIst(spreadPreview.first)}
              <br />
              Last: <strong className="text-slate-800">{formatIst(spreadPreview.last)}</strong>
            </p>
          ) : (
            <p className="text-[11px] text-slate-400">{spreadCount ? "Pick a start date and at least one time." : "Nothing in the queue to re-plan."}</p>
          )}
          <button
            type="button"
            onClick={handleSpread}
            disabled={locked || !spreadPreview}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <StretchHorizontal className="h-3.5 w-3.5" />} Spread out
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-[11px] leading-relaxed text-slate-500">
            Moves posts later (or earlier with a minus number), keeping their time of day. Paused posts move too and stay paused.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold text-slate-600">Days</span>
              <input type="number" value={days} min={-365} max={365} onChange={(e) => setDays(e.target.value)} className={field} />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold text-slate-600">Which posts</span>
              <select value={shiftSlot} onChange={(e) => setShiftSlot(e.target.value)} className={field}>
                <option value="">Every slot</option>
                {slotTimesInQueue.map((t) => (
                  <option key={t} value={t}>
                    {slotLabel(t)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-[11px] text-slate-600">
            <strong className="text-slate-800">{shiftCount}</strong> post(s) move{" "}
            {Number(days) ? `${Math.abs(Number(days))} day(s) ${Number(days) > 0 ? "later" : "earlier"}` : "…"}
          </p>
          <button
            type="button"
            onClick={handleShift}
            disabled={locked || !shiftCount || !Number(days)}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MoveRight className="h-3.5 w-3.5" />} Move
          </button>
        </div>
      )}
    </div>
  );
}
