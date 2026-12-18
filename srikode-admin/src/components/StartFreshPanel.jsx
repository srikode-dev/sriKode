import { useCallback, useEffect, useState } from "react";
import { Download, PauseCircle, PlayCircle, Trash2, Loader2, RotateCcw, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { scheduleApi, formatIst } from "../utils/bulkImport.js";

/**
 * Start Fresh tools for upcoming (scheduled or paused, not yet live) posts:
 * backup to JSON, pause/resume everything, or delete everything after typing DELETE.
 * Live posts and plain drafts are never affected.
 */
export default function StartFreshPanel({ onChange, disabled = false }) {
  const [summary, setSummary] = useState(null);
  const [busy, setBusy] = useState(null); // "backup" | "pause" | "resume" | "delete"
  const [confirming, setConfirming] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [backedUp, setBackedUp] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setSummary(await scheduleApi.summary());
    } catch {
      setSummary(null);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    scheduleApi
      .summary()
      .then((data) => alive && setSummary(data))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const run = async (key, fn) => {
    setBusy(key);
    try {
      await fn();
      await refresh();
      onChange?.();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || "Something went wrong.");
    } finally {
      setBusy(null);
    }
  };

  const handleBackup = () =>
    run("backup", async () => {
      const count = await scheduleApi.downloadBackup();
      setBackedUp(true);
      toast.success(`Backup of ${count} post(s) downloaded. Upload it on Bulk Import to restore them.`);
    });

  const handlePause = () =>
    run("pause", async () => {
      const { paused } = await scheduleApi.pause();
      toast.success(`${paused} post(s) paused. Nothing will go live until you resume.`);
    });

  const handleResume = () =>
    run("resume", async () => {
      const { resumed, overdue } = await scheduleApi.resume();
      toast.success(`${resumed} post(s) back on their original schedule.`);
      if (overdue?.length) {
        toast.warning(
          `${overdue.length} paused post(s) are past their time and stay paused so they don't all go live at once: ` +
            overdue.map((b) => `"${b.title}"`).join(", ") + ". Reschedule them in the editor.",
          { duration: 12000 }
        );
      }
    });

  const handleDelete = () =>
    run("delete", async () => {
      const { deleted, imagesDeleted = 0 } = await scheduleApi.deleteAll();
      setConfirming(false);
      setConfirmText("");
      toast.success(`${deleted} upcoming post(s) and ${imagesDeleted} image(s) deleted. You can bulk import a fresh set now.`);
    });

  const scheduled = summary?.scheduled || 0;
  const paused = summary?.paused || 0;
  const upcoming = scheduled + paused;
  const locked = disabled || busy !== null;

  const btn =
    "flex w-full items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl font-bold text-xs transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Start Fresh</h3>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-50 text-slate-600 border border-slate-200">
          <RotateCcw className="h-3 w-3" /> {scheduled} scheduled{paused ? ` · ${paused} paused` : ""}
        </span>
      </div>

      {summary?.next && (
        <div className="rounded-xl bg-slate-50/60 border border-slate-200 p-3 text-[11px] text-slate-500 leading-relaxed">
          Next to go live: <span className="font-bold text-slate-700">{summary.next.title}</span>
          <br />
          {formatIst(summary.next.scheduledAt)}
        </div>
      )}

      <div className="space-y-2">
        <button type="button" onClick={handleBackup} disabled={locked || !upcoming} className={`${btn} border border-slate-200 bg-white hover:bg-slate-50 text-slate-700`}>
          {busy === "backup" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5 text-blue-600" />}
          Download backup (.json)
        </button>

        {scheduled > 0 && (
          <button type="button" onClick={handlePause} disabled={locked} className={`${btn} border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800`}>
            {busy === "pause" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PauseCircle className="h-3.5 w-3.5" />}
            Pause all scheduled ({scheduled})
          </button>
        )}
        {paused > 0 && (
          <button type="button" onClick={handleResume} disabled={locked} className={`${btn} border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800`}>
            {busy === "resume" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PlayCircle className="h-3.5 w-3.5" />}
            Resume paused ({paused})
          </button>
        )}

        {!confirming ? (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            disabled={locked || !upcoming}
            className={`${btn} border border-rose-200 bg-white hover:bg-rose-50 text-rose-600`}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete all upcoming ({upcoming})
          </button>
        ) : (
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 space-y-2.5">
            <div className="flex items-start gap-2 text-[11px] text-rose-800 leading-relaxed">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Permanently deletes <strong>{upcoming}</strong> scheduled/paused post(s) and their images on ImageKit. Live posts and drafts are not touched.
                {!backedUp && <strong> Download a backup first</strong>}
                {!backedUp && " to keep the text; images would need regenerating."}
              </span>
            </div>
            <input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="Type DELETE to confirm"
              className="block w-full rounded-lg border border-rose-200 bg-white py-2 px-3 text-xs font-mono outline-none focus:border-rose-400"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirming(false);
                  setConfirmText("");
                }}
                className={`${btn} border border-slate-200 bg-white hover:bg-slate-50 text-slate-600`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={locked || confirmText !== "DELETE"}
                className={`${btn} bg-rose-600 hover:bg-rose-500 text-white`}
              >
                {busy === "delete" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                Delete
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="text-[11px] text-slate-400 leading-relaxed">
        Pause keeps every post and its time; Resume puts them back. To restore from a backup, upload the .json file on this page.
      </p>
    </div>
  );
}
