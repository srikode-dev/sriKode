import { Megaphone, BadgeDollarSign } from "lucide-react";
import PageTabs from "../../components/PageTabs.jsx";
import { useTab } from "../../utils/useTab.js";
import CmsSponsors from "./CmsSponsors.jsx";
import CmsAdsense from "./CmsAdsense.jsx";

const TABS = [
  { id: "sponsors", label: "Sponsor banners", hint: "Your own ads and sponsors", icon: Megaphone, Page: CmsSponsors },
  { id: "adsense", label: "Google AdSense", hint: "Publisher ID, ad slots, ads.txt", icon: BadgeDollarSign, Page: CmsAdsense }
];

/** Ads & Sponsors: sponsor banners and Google AdSense on one page, as tabs (?tab=adsense). */
export default function CmsAds() {
  const [current, select] = useTab(TABS);
  const { Page } = current;
  return (
    <div className="space-y-5">
      <PageTabs tabs={TABS} current={current} onSelect={select} label="Ads and sponsors" />
      <div role="tabpanel" key={current.id} className="sk-up"><Page /></div>
    </div>
  );
}
