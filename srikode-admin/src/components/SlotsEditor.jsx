import { useState } from "react";
import { Plus, Trash2, Loader2, Save, X } from "lucide-react";
import { toast } from "sonner";
import { slotsApi, timeLabel } from "../utils/publishSlots.js";

/**
 * Inline editor for publishing slots (name + IST time). Calls onSaved(slots) after saving.
 * When a slot's time changes, its queued posts can be moved to the new time.
 */
export default function SlotsEditor({ slots, onSaved, onCancel }) {
  const [rows, setRows] = useState(() => slots.map((s) => ({ ...s })));
  const [moveQueued, setMoveQueued] = useState(true);
  const [saving, setSaving] = useState(false);

  const retimed = rows.some((r) => {
    const before = slots.find((s) => s.id === r.id);
    return before && before.time !== r.time;
  });

  const update = (i, patch) => setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  const save = async () => {
    setSaving(true);
    try {
      const { slots: saved, moved } = await slotsApi.save(rows, { moveQueued: retimed && moveQueued });
      toast.success(moved ? `Slots saved. ${moved} queued post(s) moved to the new time.` : "Slots saved.");
      onSaved(saved);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3">
      {rows.map((row, i) => (
        <div key={row.id || i} className="flex items-center gap-2">
          <input
            value={row.name}
            onChange={(e) => update(i, { name: e.target.value })}
            placeholder="Name"
            maxLength={40}
            className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold outline-none focus:border-indigo-500"
          />
          <input
            type="time"
            value={row.time}
            onChange={(e) => update(i, { time: e.target.value })}
            className="w-28 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs outline-none focus:border-indigo-500"
          />
          <button
            type="button"
            onClick={() => setRows((prev) => prev.filter((_, idx) => idx !== i))}
            disabled={rows.length === 1}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer disabled:opacity-30"
            title="Remove slot (its posts stay scheduled)"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => setRows((prev) => [...prev, { id: "", name: prev.length === 1 ? "Evening" : "", time: prev.length === 1 ? "16:00" : "12:00" }])}
        disabled={rows.length >= 8}
        className="flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer disabled:opacity-40"
      >
        <Plus className="h-3.5 w-3.5" /> Add slot
      </button>
      {retimed && (
        <label className="flex items-start gap-2 text-[11px] text-slate-600 cursor-pointer">
          <input type="checkbox" checked={moveQueued} onChange={(e) => setMoveQueued(e.target.checked)} className="mt-0.5 accent-indigo-600" />
          Also move posts already queued in a re-timed slot to its new time (same days)
        </label>
      )}
      <p className="text-[10px] text-slate-400">Times are India time (IST). {rows.map((r) => (r.time ? `${r.name || "Slot"} ${timeLabel(r.time)}` : "")).filter(Boolean).join(" · ")}</p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-500 cursor-pointer disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          Save slots
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" /> Cancel
        </button>
      </div>
    </div>
  );
}
