import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { ShieldCheck, ShieldOff, Smartphone, KeyRound, LogOut, Loader2, Copy, Download, AlertTriangle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import axiosInstance from "../api/axiosInstance.js";
import useAuthStore from "../store/authStore.js";

const call = async (fn, fallback) => {
  try {
    return (await fn()).data;
  } catch (err) {
    throw new Error(err.response?.data?.message || fallback, { cause: err });
  }
};

const fmt = (d) => (d ? new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "never");

const loadStatus = () => call(() => axiosInstance.get("/auth/security"), "Couldn't load security settings");

function CodeInput({ value, onChange, placeholder = "123456" }) {
  return (
    <input
      inputMode="numeric"
      autoComplete="one-time-code"
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/[^\dA-Za-z-]/g, "").slice(0, 9).toUpperCase())}
      placeholder={placeholder}
      className="w-40 rounded-lg border border-slate-200 px-3 py-2 text-center text-lg font-bold tracking-[0.3em] text-slate-800 focus:border-blue-500 focus:outline-none"
    />
  );
}

function RecoveryCodes({ codes, onClose }) {
  const text = `SriKode Admin recovery codes (each works once)\n\n${codes.join("\n")}\n`;
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "srikode-admin-recovery-codes.txt" });
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
      <p className="flex items-center gap-2 text-sm font-bold text-amber-800">
        <AlertTriangle className="h-4 w-4" /> Save these recovery codes now. They won't be shown again.
      </p>
      <p className="mt-1 text-xs text-amber-700">If you lose your phone, each code lets you log in once. Keep them somewhere safe, not on the same phone.</p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {codes.map((c) => (
          <code key={c} className="rounded-md bg-white px-2 py-1.5 text-center font-mono text-sm font-bold text-slate-700 border border-amber-100">{c}</code>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={() => navigator.clipboard.writeText(text).then(() => toast.success("Copied"))} className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 cursor-pointer">
          <Copy className="h-3.5 w-3.5" /> Copy
        </button>
        <button onClick={download} className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 cursor-pointer">
          <Download className="h-3.5 w-3.5" /> Download
        </button>
        <button onClick={onClose} className="ml-auto rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700 cursor-pointer">
          I've saved them
        </button>
      </div>
    </div>
  );
}

export default function Security() {
  const logout = useAuthStore((s) => s.logout);
  const [status, setStatus] = useState(null);
  const [setup, setSetup] = useState(null); // { secret, qr }
  const [code, setCode] = useState("");
  const [recovery, setRecovery] = useState(null);
  const [disableForm, setDisableForm] = useState(null); // { password, code }
  const [busy, setBusy] = useState("");

  useEffect(() => {
    let alive = true;
    loadStatus().then((s) => alive && setStatus(s)).catch((err) => toast.error(err.message));
    return () => {
      alive = false;
    };
  }, []);

  const run = async (key, fn) => {
    setBusy(key);
    try {
      return await fn();
    } catch (err) {
      toast.error(err.message);
      return null;
    } finally {
      setBusy("");
    }
  };

  const startSetup = () =>
    run("setup", async () => {
      const d = await call(() => axiosInstance.post("/auth/2fa/setup"), "Couldn't start the setup");
      const qr = await QRCode.toDataURL(d.otpauthUrl, { width: 220, margin: 1 });
      setSetup({ secret: d.secret, qr });
      setCode("");
    });

  const confirmSetup = () =>
    run("confirm", async () => {
      const d = await call(() => axiosInstance.post("/auth/2fa/confirm", { code }), "Couldn't turn on two-step login");
      setStatus(d);
      setRecovery(d.recoveryCodes);
      setSetup(null);
      setCode("");
      toast.success("Two-step login is on");
    });

  const newCodes = () =>
    run("codes", async () => {
      const d = await call(() => axiosInstance.post("/auth/2fa/recovery-codes", { code }), "Couldn't create new codes");
      setStatus(d);
      setRecovery(d.recoveryCodes);
      setCode("");
    });

  const disable = () =>
    run("disable", async () => {
      const d = await call(() => axiosInstance.post("/auth/2fa/disable", disableForm), "Couldn't turn off two-step login");
      setStatus(d);
      setDisableForm(null);
      toast.success("Two-step login is off");
    });

  const logoutAll = () => {
    if (!window.confirm("Sign out of the admin on every device, including this one?")) return;
    run("logout", async () => {
      await call(() => axiosInstance.post("/auth/logout-all"), "Couldn't sign out everywhere");
      logout();
      window.location.href = "/login";
    });
  };

  if (!status) {
    return <div className="flex h-64 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>;
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-800">
          <ShieldCheck className="h-6 w-6 text-emerald-600" /> Admin security
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Logins last {status.sessionHours} hours. Last login: {fmt(status.lastLoginAt)}. Five wrong passwords lock logins for 15 minutes.
        </p>
        {status.bypassActive && (
          <p className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
            <AlertTriangle className="h-4 w-4" /> ADMIN_DISABLE_2FA is set on the server, so the code step is skipped. Remove it from Vercel now.
          </p>
        )}
      </div>

      {recovery && <RecoveryCodes codes={recovery} onClose={() => setRecovery(null)} />}

      {/* Two-step login */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-bold text-slate-800">
            <Smartphone className="h-5 w-5 text-blue-600" /> Two-step login
          </h3>
          {status.totpEnabled ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" /> On since {fmt(status.enabledAt)}
            </span>
          ) : (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-500">Off</span>
          )}
        </div>
        <p className="text-sm text-slate-500">
          After your password, the login also asks for a 6-digit code from an authenticator app on your phone (Google Authenticator,
          Microsoft Authenticator, 1Password…). A stolen password alone is then not enough.
        </p>

        {!status.totpEnabled && !setup && (
          <button onClick={startSetup} disabled={!!busy} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer">
            {busy === "setup" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />} Turn on two-step login
          </button>
        )}

        {setup && (
          <div className="grid gap-5 rounded-xl border border-slate-200 p-4 sm:grid-cols-[auto_1fr]">
            <img src={setup.qr} alt="QR code for the authenticator app" className="h-[220px] w-[220px] rounded-lg border border-slate-100" />
            <ol className="list-decimal space-y-3 pl-5 text-sm text-slate-600">
              <li>Open your authenticator app and tap <b>Add</b> / <b>+</b>, then scan this QR code.</li>
              <li>
                Can't scan? Enter this key by hand:
                <code className="mt-1 block break-all rounded-md bg-slate-50 px-2 py-1.5 font-mono text-xs font-bold text-slate-700 border border-slate-200">{setup.secret}</code>
              </li>
              <li>
                Type the 6-digit code the app shows:
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <CodeInput value={code} onChange={setCode} />
                  <button onClick={confirmSetup} disabled={code.length !== 6 || !!busy} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer">
                    {busy === "confirm" ? "Checking…" : "Confirm and turn on"}
                  </button>
                  <button onClick={() => setSetup(null)} className="text-xs font-semibold text-slate-400 hover:text-slate-600 cursor-pointer">Cancel</button>
                </div>
              </li>
            </ol>
          </div>
        )}

        {status.totpEnabled && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                <KeyRound className="h-4 w-4 text-amber-500" /> Recovery codes: {status.recoveryCodesLeft} left
              </p>
              <p className="mt-1 text-xs text-slate-500">Create a new set if you've used some or think they've been seen. The old ones stop working.</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <CodeInput value={code} onChange={setCode} placeholder="app code" />
                <button onClick={newCodes} disabled={code.length !== 6 || !!busy} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 cursor-pointer">
                  New recovery codes
                </button>
              </div>
            </div>

            {disableForm ? (
              <div className="rounded-xl border border-red-200 bg-red-50/50 p-4 space-y-2">
                <p className="text-sm font-semibold text-red-700">Turn off two-step login</p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="password"
                    autoComplete="current-password"
                    placeholder="Your password"
                    value={disableForm.password}
                    onChange={(e) => setDisableForm((f) => ({ ...f, password: e.target.value }))}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-red-400 focus:outline-none"
                  />
                  <CodeInput value={disableForm.code} onChange={(v) => setDisableForm((f) => ({ ...f, code: v }))} placeholder="code" />
                  <button onClick={disable} disabled={!disableForm.password || !disableForm.code || !!busy} className="rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-50 cursor-pointer">
                    Turn off
                  </button>
                  <button onClick={() => setDisableForm(null)} className="text-xs font-semibold text-slate-400 hover:text-slate-600 cursor-pointer">Cancel</button>
                </div>
              </div>
            ) : (
              <button onClick={() => setDisableForm({ password: "", code: "" })} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-red-600 cursor-pointer">
                <ShieldOff className="h-3.5 w-3.5" /> Turn off two-step login
              </button>
            )}
          </div>
        )}
      </div>

      {/* Sessions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="flex items-center gap-2 font-bold text-slate-800"><LogOut className="h-5 w-5 text-slate-500" /> Log out everywhere</h3>
        <p className="mt-1 text-sm text-slate-500">
          Ends every admin login on every device and browser, including this one. Use it if you logged in on someone else's computer or
          think your login was stolen.
        </p>
        <button onClick={logoutAll} disabled={!!busy} className="mt-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-100 disabled:opacity-60 cursor-pointer">
          Log out everywhere
        </button>
      </div>
    </div>
  );
}
