import { useSearchParams } from "react-router-dom";
import { Megaphone, BadgeDollarSign } from "lucide-react";
import CmsSponsors from "./CmsSponsors.jsx";
import CmsAdsense from "./CmsAdsense.jsx";

const TABS = [
  { id: "sponsors", label: "Sponsor banners", hint: "Your own ads and sponsors", icon: Megaphone, Page: CmsSponsors },
  { id: "adsense", label: "Google AdSense", hint: "Publisher ID, ad slots, ads.txt", icon: BadgeDollarSign, Page: CmsAdsense }
];

/** Ads & Sponsors: sponsor banners and Google AdSense on one page, as tabs (?tab=sponsors|adsense). */
export default function CmsAds() {
  const [params, setParams] = useSearchParams();
  const current = TABS.find((t) => t.id === params.get("tab")) || TABS[0];
  const { Page } = current;

  return (
    <div className="space-y-6">
      <div role="tablist" aria-label="Ads and sponsors" className="grid grid-cols-1 gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm sm:grid-cols-2">
        {TABS.map((t) => {
          const active = t.id === current.id;
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setParams({ tab: t.id }, { replace: true })}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-left transition cursor-pointer ${
                active
                  ? "bg-linear-to-r from-blue-600 to-indigo-500 text-white shadow-[0_0_18px_-4px_rgba(59,130,246,0.7)]"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span className={`rounded-lg p-2 ${active ? "bg-white/15" : "bg-slate-100 text-slate-500"}`}>
                <Icon className="h-4 w-4" />
              </span>
              <span>
                <span className="block text-sm font-bold">{t.label}</span>
                <span className={`block text-xs ${active ? "text-blue-100" : "text-slate-400"}`}>{t.hint}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel">
        <Page />
      </div>
    </div>
  );
}
