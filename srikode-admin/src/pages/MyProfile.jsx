import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { UserCog, Save, Loader, Mail, MapPin, Phone, Lock, Info, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import axiosInstance from "../api/axiosInstance.js";
import useAuthStore from "../store/authStore.js";
import PageHeader from "../components/ui/PageHeader.jsx";
import ImageUpload from "../components/ui/ImageUpload.jsx";
import UserAvatar from "../components/ui/UserAvatar.jsx";
import { SkeletonForm } from "../components/ui/Skeleton.jsx";

const input = "mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
const EMPTY = { name: "", title: "", bio: "", phone: "", location: "", avatar: "" };

function Field({ id, label, children, hint }) {
  return (
    <div>
      <label htmlFor={id} className="text-xs font-bold text-slate-700">{label}</label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-slate-400">{hint}</p>}
    </div>
  );
}

function ProfileForm({ initial, onSaved }) {
  const [p, setP] = useState({ ...EMPTY, ...initial });
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => {
    const v = typeof e === "string" ? e : e.target.value;
    setP((prev) => ({ ...prev, [k]: v }));
  };
  const changed = Object.keys(EMPTY).some((k) => (p[k] || "") !== (initial[k] || ""));

  const save = async () => {
    setSaving(true);
    try {
      const body = Object.fromEntries(Object.keys(EMPTY).map((k) => [k, p[k] || ""]));
      const { data } = await axiosInstance.put("/auth/profile", body);
      toast.success("Your profile is saved.");
      onSaved(data.profile);
    } catch (err) {
      toast.error(err.response?.data?.message || "Couldn't save your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px] lg:items-start">
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <ImageUpload
          label="Profile photo"
          value={p.avatar}
          onChange={set("avatar")}
          hint="Shown in the top bar and sidebar of this panel only."
          fallback={<UserAvatar user={p} className="h-full w-full text-2xl" />}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="pn" label="Name">
            <input id="pn" className={input} value={p.name} maxLength={80} onChange={set("name")} placeholder="Your name" />
          </Field>
          <Field id="pt" label="Title">
            <input id="pt" className={input} value={p.title} maxLength={120} onChange={set("title")} placeholder="Founder & editor" />
          </Field>
          <Field id="pl" label="Location">
            <input id="pl" className={input} value={p.location} maxLength={80} onChange={set("location")} placeholder="City, country" />
          </Field>
          <Field id="pp" label="Phone">
            <input id="pp" type="tel" className={input} value={p.phone} maxLength={30} onChange={set("phone")} placeholder="+91 …" />
          </Field>
        </div>

        <Field id="pb" label="About you">
          <textarea id="pb" rows={4} className={input} value={p.bio} maxLength={500} onChange={set("bio")} placeholder="A few lines for yourself. Only you see this." />
          <p className="text-right text-[11px] text-slate-400">{p.bio.length}/500</p>
        </Field>

        <Field id="pe" label="Login email" hint="Your login email is set on the server, so it can't be changed here.">
          <div className="relative">
            <input id="pe" className={`${input} bg-slate-50 pr-9 text-slate-500`} value={initial.email || ""} readOnly />
            <Lock className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-300" />
          </div>
        </Field>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={saving || !changed}
            onClick={save}
            className="flex items-center gap-2 rounded-xl bg-linear-to-r from-blue-600 to-indigo-500 px-5 py-2.5 text-sm font-bold text-white shadow-[0_0_16px_-4px_rgba(59,130,246,0.7)] transition hover:brightness-110 disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save profile
          </button>
          {changed && !saving && <span className="text-xs font-semibold text-amber-600">You have unsaved changes</span>}
        </div>
      </section>

      <aside className="space-y-4">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="h-20 bg-linear-to-r from-blue-600 to-indigo-500" />
          <div className="-mt-10 px-5 pb-5">
            <UserAvatar user={p} className="h-20 w-20 text-2xl ring-4 ring-white shadow-md" />
            <p className="mt-3 text-lg font-extrabold text-slate-900">{p.name || "Admin"}</p>
            {p.title && <p className="text-sm font-semibold text-blue-600">{p.title}</p>}
            {p.bio && <p className="mt-2 text-sm leading-relaxed text-slate-600">{p.bio}</p>}
            <ul className="mt-3 space-y-1.5 text-xs text-slate-500">
              {initial.email && <li className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-slate-400" />{initial.email}</li>}
              {p.location && <li className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-slate-400" />{p.location}</li>}
              {p.phone && <li className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-slate-400" />{p.phone}</li>}
            </ul>
          </div>
        </div>

        <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-xs text-sky-800">
          <p className="flex items-center gap-2 font-bold"><Info className="h-4 w-4" /> Only for this admin panel</p>
          <p className="mt-1.5 leading-relaxed">Nothing here appears on the website. The public pages have their own settings:</p>
          <div className="mt-2.5 space-y-1.5">
            <Link to="/cms/profile" className="flex items-center justify-between rounded-lg bg-white/70 px-3 py-2 font-semibold text-sky-900 hover:bg-white">
              About page <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link to="/cms/profile?tab=author" className="flex items-center justify-between rounded-lg bg-white/70 px-3 py-2 font-semibold text-sky-900 hover:bg-white">
              Author box on posts <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </aside>
    </div>
  );
}

/** My profile: the admin's own name, details and photo, used only inside the admin panel. */
export default function MyProfile() {
  const updateUser = useAuthStore((s) => s.updateUser);
  const refreshUser = useAuthStore((s) => s.refreshUser);
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    let alive = true;
    axiosInstance
      .get("/auth/profile")
      .then(({ data }) => alive && setProfile(data.profile))
      .catch(() => alive && toast.error("Couldn't load your profile."));
    return () => { alive = false; };
  }, []);

  const saved = (next) => {
    setProfile(next);
    updateUser({ avatar: next.avatar || "" });
    if (next.name) updateUser({ name: next.name });
    else refreshUser(); // name cleared: go back to the default name from the server
  };

  return (
    <div className="space-y-5">
      <PageHeader icon={UserCog} title="My profile" desc="Your name, details and photo for this admin panel." />
      {!profile ? <SkeletonForm /> : <ProfileForm key={profile.updatedAt || "new"} initial={profile} onSaved={saved} />}
    </div>
  );
}
