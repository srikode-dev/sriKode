import { useEffect, useState } from "react";
import { UserRound, Save, Loader, Info } from "lucide-react";
import { toast } from "sonner";
import useCmsStore from "../../store/cmsStore.js";

const LINKS = [
  { key: "website", label: "Website" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "github", label: "GitHub" },
  { key: "x", label: "X (Twitter)" },
  { key: "youtube", label: "YouTube" }
];
const input = "w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

function AuthorForm({ initial, saving, onSave }) {
  const [a, setA] = useState({
    name: initial.name || "",
    role: initial.role || "",
    bio: initial.bio || "",
    avatar: initial.avatar || "",
    links: { website: "", linkedin: "", github: "", x: "", youtube: "", ...(initial.links || {}) }
  });
  const set = (k, v) => setA({ ...a, [k]: v });
  const setLink = (k, v) => setA({ ...a, links: { ...a.links, [k]: v } });
  const initials = a.name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase() || "SK";

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-bold text-slate-700" htmlFor="an">Name</label>
            <input id="an" className={input} value={a.name} maxLength={80} onChange={(e) => set("name", e.target.value)} placeholder="Your real name" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700" htmlFor="ar">Role</label>
            <input id="ar" className={input} value={a.role} maxLength={120} onChange={(e) => set("role", e.target.value)} placeholder="Full-stack developer (MERN)" />
          </div>
        </div>
        <div>
          <label className="text-xs font-bold text-slate-700" htmlFor="ab">Bio</label>
          <textarea id="ab" rows={4} className={input} value={a.bio} maxLength={600} onChange={(e) => set("bio", e.target.value)}
            placeholder="What you build, for how long, and what readers can trust you on." />
          <p className="text-right text-[11px] text-slate-400">{a.bio.length}/600</p>
        </div>
        <div>
          <label className="text-xs font-bold text-slate-700" htmlFor="av">Photo URL</label>
          <input id="av" className={input} value={a.avatar} onChange={(e) => set("avatar", e.target.value)} placeholder="https://ik.imagekit.io/…/me.webp" />
        </div>
        <div>
          <p className="text-xs font-bold text-slate-700">Profiles</p>
          <p className="text-[11px] text-slate-500">Shown under each post and linked in search data so Google can connect your work. Use full https:// links.</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {LINKS.map((l) => (
              <input key={l.key} className={input} value={a.links[l.key]} onChange={(e) => setLink(l.key, e.target.value)} placeholder={`${l.label} — https://…`} aria-label={l.label} />
            ))}
          </div>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => onSave(a)}
          className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
        >
          {saving ? <Loader className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save author profile
        </button>
      </section>

      <aside className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Preview · under each post</p>
          <div className="mt-3 flex items-start gap-3">
            {a.avatar ? (
              <img src={a.avatar} alt="" className="h-14 w-14 rounded-2xl object-cover" />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-linear-to-tr from-blue-600 to-indigo-600 font-extrabold text-white">{initials}</div>
            )}
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase text-blue-600">Written by</p>
              <p className="font-extrabold text-slate-900">{a.name || "SriKode Team"}</p>
              {a.role && <p className="text-xs font-semibold text-slate-500">{a.role}</p>}
            </div>
          </div>
          {a.bio && <p className="mt-3 text-sm leading-relaxed text-slate-600">{a.bio}</p>}
        </div>
        <div className="flex gap-2 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-xs text-sky-800">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Posts credited to the old default “SriKode Team” will show this author instead. A real, named author with a short, honest bio
            and links to your profiles helps readers, and Google’s reviewers, trust the content. Leave the name empty to keep “SriKode Team”.
          </p>
        </div>
      </aside>
    </div>
  );
}

export default function CmsAuthor() {
  const { config, loading, saving, fetchConfig, updateConfig } = useCmsStore();

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  const save = async (author) => {
    const res = await updateConfig({ author });
    if (res.success) toast.success("Author profile saved.");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <span className="rounded-xl bg-blue-50 p-2 text-blue-600"><UserRound className="h-5 w-5" /></span>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Author Profile</h1>
          <p className="text-sm text-slate-500">The person shown as the writer of your posts.</p>
        </div>
      </div>
      {loading || !config ? (
        <div className="flex h-64 items-center justify-center"><Loader className="h-8 w-8 animate-spin text-blue-600" /></div>
      ) : (
        <AuthorForm key={config.updatedAt} initial={config.author || {}} saving={saving} onSave={save} />
      )}
    </div>
  );
}
