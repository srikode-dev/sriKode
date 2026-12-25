import { Users, CalendarDays, PanelTop } from "lucide-react";
import PageTabs from "../components/PageTabs.jsx";
import { useTab } from "../utils/useTab.js";
import DigestPanel from "../components/DigestPanel.jsx";
import Newsletter from "./Newsletter.jsx";
import CmsNewsletter from "./cms/CmsNewsletter.jsx";

const TABS = [
  { id: "emails", label: "Subscribers & emails", hint: "People, announcements, outbox", icon: Users, Page: Newsletter },
  { id: "digest", label: "Weekly & monthly digest", hint: "A roundup of your posts", icon: CalendarDays, Page: DigestPanel },
  { id: "signup", label: "Signup box", hint: "The subscribe box on the site", icon: PanelTop, Page: CmsNewsletter }
];

/** Newsletter: subscribers and emails, the weekly/monthly digest, and the signup box (?tab=digest|signup). */
export default function NewsletterHub() {
  const [current, select] = useTab(TABS);
  const { Page } = current;
  return (
    <div className="space-y-5">
      <PageTabs tabs={TABS} current={current} onSelect={select} label="Newsletter" />
      <div role="tabpanel" key={current.id} className="sk-up"><Page /></div>
    </div>
  );
}
