import { useState } from "react";
import { ShieldCheck, KeyRound } from "lucide-react";
import useAuthStore from "../store/authStore.js";

/** Second login step: the 6-digit code from the authenticator app, or a recovery code. */
export default function TwoFactorStep({ onDone }) {
  const { verifyTwoFactor, cancelTwoFactor, loading } = useAuthStore();
  const [code, setCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!code.trim()) return;
    const res = await verifyTwoFactor(code.trim());
    if (res.success) onDone();
    else setCode("");
  };

  return (
    <form className="space-y-5" onSubmit={submit}>
      <div className="flex items-start gap-3 rounded-xl border border-blue-500/20 bg-blue-500/10 p-4 text-sm text-blue-200">
        {useRecovery ? <KeyRound className="h-5 w-5 shrink-0" /> : <ShieldCheck className="h-5 w-5 shrink-0" />}
        <span>
          {useRecovery
            ? "Enter one of your recovery codes (like ABCD-EFGH). Each code works once."
            : "Open your authenticator app and enter the 6-digit code for SriKode Admin."}
        </span>
      </div>
      <input
        autoFocus
        inputMode={useRecovery ? "text" : "numeric"}
        autoComplete="one-time-code"
        value={code}
        onChange={(e) => setCode(useRecovery ? e.target.value.toUpperCase() : e.target.value.replace(/\D/g, "").slice(0, 6))}
        placeholder={useRecovery ? "ABCD-EFGH" : "123456"}
        className="block w-full rounded-xl border border-slate-800 bg-slate-900/50 py-3 text-center text-2xl font-bold tracking-[0.4em] text-white placeholder-slate-600 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
      />
      <button
        type="submit"
        disabled={loading || (!useRecovery && code.length !== 6)}
        className="flex w-full justify-center rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
      >
        {loading ? "Checking…" : "Verify and log in"}
      </button>
      <div className="flex justify-between text-xs">
        <button type="button" onClick={() => { setUseRecovery((v) => !v); setCode(""); }} className="text-slate-400 hover:text-slate-200 cursor-pointer">
          {useRecovery ? "Use the app code instead" : "Lost your phone? Use a recovery code"}
        </button>
        <button type="button" onClick={cancelTwoFactor} className="text-slate-500 hover:text-slate-300 cursor-pointer">
          Back
        </button>
      </div>
    </form>
  );
}
