import { User, UserRound } from "lucide-react";
import PageTabs from "../../components/PageTabs.jsx";
import { useTab } from "../../utils/useTab.js";
import CmsAbout from "./CmsAbout.jsx";
import CmsAuthor from "./CmsAuthor.jsx";

const TABS = [
  { id: "about", label: "About page", hint: "The About page on the site", icon: User, Page: CmsAbout },
  { id: "author", label: "Author profile", hint: "Name, photo and bio on every post", icon: UserRound, Page: CmsAuthor }
];

/** About & Author: the About page and the author box shown on posts (?tab=author). */
export default function CmsProfile() {
  const [current, select] = useTab(TABS);
  const { Page } = current;
  return (
    <div className="space-y-5">
      <PageTabs tabs={TABS} current={current} onSelect={select} label="About and author" />
      <div role="tabpanel" key={current.id} className="sk-up"><Page /></div>
    </div>
  );
}
