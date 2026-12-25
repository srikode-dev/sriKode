import { useEffect, useRef, useState } from "react";
import { AlertTriangle, HelpCircle } from "lucide-react";
import { closeConfirm, useConfirmState } from "../../utils/confirm.js";

/** Renders the dialog opened by confirmAction(). Mounted once in App. */
export default function ConfirmHost() {
  const dlg = useConfirmState();
  if (!dlg) return null;
  return <Dialog key={dlg.title + dlg.message} dlg={dlg} />;
}

function Dialog({ dlg }) {
  const [typed, setTyped] = useState("");
  const okRef = useRef(null);
  const inputRef = useRef(null);
  const locked = dlg.typeToConfirm && typed !== dlg.typeToConfirm;

  useEffect(() => {
    (inputRef.current || okRef.current)?.focus();
    const onKey = (e) => e.key === "Escape" && closeConfirm(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const Icon = dlg.danger ? AlertTriangle : HelpCircle;
  return (
    <div className="sk-fade fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm" onMouseDown={() => closeConfirm(false)}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="sk-confirm-title"
        className="sk-pop w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className={`h-1 bg-linear-to-r ${dlg.danger ? "from-rose-500 to-orange-400" : "from-blue-600 to-indigo-500"}`} />
        <form
          className="p-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (!locked) closeConfirm(true);
          }}
        >
          <div className="flex items-start gap-4">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${dlg.danger ? "bg-rose-50 text-rose-600" : "bg-blue-50 text-blue-600"}`}>
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h3 id="sk-confirm-title" className="text-base font-bold text-slate-900">{dlg.title}</h3>
              {dlg.message && <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-500">{dlg.message}</p>}
              {dlg.typeToConfirm && (
                <label className="mt-4 block text-xs font-semibold text-slate-600">
                  Type <span className="font-mono font-bold text-rose-600">{dlg.typeToConfirm}</span> to confirm
                  <input
                    ref={inputRef}
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm outline-none focus:border-rose-400 focus:bg-white"
                  />
                </label>
              )}
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={() => closeConfirm(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer">
              {dlg.cancelLabel}
            </button>
            <button
              ref={okRef}
              type="submit"
              disabled={locked}
              className={`rounded-xl px-4 py-2 text-sm font-bold text-white transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                dlg.danger
                  ? "bg-rose-600 hover:bg-rose-500 shadow-[0_0_16px_-4px_rgba(244,63,94,0.7)]"
                  : "bg-linear-to-r from-blue-600 to-indigo-500 hover:brightness-110 shadow-[0_0_16px_-4px_rgba(59,130,246,0.7)]"
              }`}
            >
              {dlg.confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
