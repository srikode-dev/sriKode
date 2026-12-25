import { useEffect, useState } from "react";
import { BadgeDollarSign, Save, Loader, CheckCircle2, Circle, ExternalLink, Info } from "lucide-react";
import { toast } from "sonner";
import useCmsStore from "../../store/cmsStore.js";
import { getClientBaseUrl } from "../../utils/urlHelper.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import { SkeletonForm } from "../../components/ui/Skeleton.jsx";

const SITE = getClientBaseUrl();
const SLOTS = [
  { key: "inArticle", label: "After the post text", hint: "Every post" },
  { key: "sidebar", label: "Sidebar", hint: "Home page and post sidebar" },
  { key: "preComments", label: "Before comments", hint: "Every post, above related posts" }
];
// These stay hidden until you fill them in (or pick a sponsor for them)
const EXTRA_SLOTS = [
  { key: "feed", label: "Between posts", hint: "Home, Blogs and topic pages, as a card in the list" },
  { key: "sidebarSticky", label: "Beside the post", hint: "Under the contents list, stays in view (desktop)" },
  { key: "endOfPost", label: "End of the post", hint: "Right after “Was this helpful?”" },
  { key: "midArticle", label: "Middle of long posts", hint: "Only posts over 1,500 words" },
  { key: "aboveFooter", label: "Above the footer", hint: "Home, Blogs, topic and video pages" }
];
const ALL_SLOTS = [...SLOTS, ...EXTRA_SLOTS];

function Step({ done, children }) {
  return (
    <li className="flex items-start gap-2.5 text-sm text-slate-700">
      {done ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />}
      <span>{children}</span>
    </li>
  );
}

function AdsenseForm({ initial, saving, onSave }) {
  const [publisherId, setPublisherId] = useState(initial.publisherId || "");
  const [enabled, setEnabled] = useState(Boolean(initial.enabled));
  const [slots, setSlots] = useState({ ...Object.fromEntries(ALL_SLOTS.map((s) => [s.key, ""])), ...(initial.slots || {}) });

  const saved = initial.publisherId || "";
  const anySlot = ALL_SLOTS.some((s) => initial.slots?.[s.key]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
          <div>
            <label className="text-sm font-bold text-slate-800" htmlFor="pub">Publisher ID</label>
            <p className="text-xs text-slate-500">AdSense → Account → Account information. Looks like <code>pub-1234567890123456</code>.</p>
            <input
              id="pub"
              value={publisherId}
              onChange={(e) => setPublisherId(e.target.value)}
              placeholder="pub-0000000000000000"
              className="mt-2 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Saving it publishes <a className="font-semibold text-blue-600 hover:underline" href={`${SITE}/ads.txt`} target="_blank" rel="noreferrer">ads.txt</a> and
              the <code>google-adsense-account</code> tag Google uses to verify the site.
            </p>
          </div>

          <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-slate-200 p-4">
            <span>
              <span className="block text-sm font-bold text-slate-800">Load the AdSense code</span>
              <span className="block text-xs text-slate-500">
                Turn on when you request review. Ads only appear after Google approves the site; until then the space stays empty.
              </span>
            </span>
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="mt-1 h-5 w-5 accent-blue-600" />
          </label>
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
          <div>
            <h2 className="text-sm font-bold text-slate-800">Ad units (optional)</h2>
            <p className="text-xs text-slate-500">
              Simplest: switch on <b>Auto ads</b> in AdSense and leave these empty. To pick the spots yourself, create display ad units in
              AdSense and paste each <code>data-ad-slot</code> number. The first three show your own sponsor cards when empty; the rest stay hidden until you fill them in or pick a sponsor for them.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {ALL_SLOTS.map((s) => (
              <div key={s.key}>
                <label className="text-xs font-bold text-slate-700" htmlFor={s.key}>{s.label}</label>
                <input
                  id={s.key}
                  value={slots[s.key] || ""}
                  onChange={(e) => setSlots({ ...slots, [s.key]: e.target.value.replace(/\D/g, "") })}
                  inputMode="numeric"
                  placeholder="1234567890"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm outline-none focus:border-blue-500"
                />
                <p className="mt-1 text-[11px] text-slate-400">{s.hint}</p>
              </div>
            ))}
          </div>
        </section>

        <button
          type="button"
          disabled={saving}
          onClick={() => onSave({ publisherId, enabled, slots })}
          className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
        >
          {saving ? <Loader className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save AdSense settings
        </button>
      </div>

      <aside className="space-y-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">Getting approved</h2>
          <ol className="mt-3 space-y-2.5">
            <Step done={Boolean(saved)}>Sign up at <a className="font-semibold text-blue-600 hover:underline" href="https://adsense.google.com" target="_blank" rel="noreferrer">adsense.google.com</a> with your site address, then save your publisher ID here.</Step>
            <Step done={Boolean(saved)}>In AdSense → Sites, add the site and verify it with the <b>meta tag</b> or <b>ads.txt</b> option (both are live once the ID is saved).</Step>
            <Step done={false}>In AdSense → Privacy &amp; messaging, create the <b>European regulations</b> message (Google’s own consent banner). It’s free and required to show ads in Europe and the UK.</Step>
            <Step done={Boolean(initial.enabled)}>Turn on “Load the AdSense code”, save, then click <b>Request review</b> in AdSense.</Step>
            <Step done={anySlot}>After approval: switch on Auto ads in AdSense, or add your own ad units here.</Step>
          </ol>
        </section>
        <section className="flex gap-2 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-xs text-sky-800">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Reviews often fail for thin or low-value content. Use <b>Content Check</b> before requesting review, make sure the Privacy Policy,
            About and Contact pages are complete, and never click your own ads.
          </p>
        </section>
        {saved && (
          <a href={`${SITE}/ads.txt`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline">
            <ExternalLink className="h-3.5 w-3.5" /> Check your live ads.txt
          </a>
        )}
      </aside>
    </div>
  );
}

export default function CmsAdsense() {
  const { config, loading, saving, fetchConfig, updateConfig } = useCmsStore();

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  const save = async (adsense) => {
    const res = await updateConfig({ adsense });
    if (res.success) toast.success("AdSense settings saved.");
  };

  return (
    <div className="space-y-5">
      <PageHeader icon={BadgeDollarSign} title="Google AdSense" desc="Publisher ID, ads.txt, the AdSense code and ad placements." />
      {loading || !config ? (
        <SkeletonForm header={false} />
      ) : (
        <AdsenseForm key={config.updatedAt} initial={config.adsense || {}} saving={saving} onSave={save} />
      )}
    </div>
  );
}
