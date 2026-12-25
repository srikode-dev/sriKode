import { Mail, MessageSquare } from "lucide-react";
import PageTabs from "../components/PageTabs.jsx";
import { useTab } from "../utils/useTab.js";
import { useBadges } from "../utils/badges.js";
import Contacts from "./Contacts.jsx";
import Comments from "./Comments.jsx";

/** Inbox: messages from the contact form and comments waiting for approval (?tab=comments). */
export default function Inbox() {
  const { unreadContacts, pendingComments } = useBadges();
  const tabs = [
    { id: "messages", label: "Messages", hint: "From the contact form", icon: Mail, badge: unreadContacts, Page: Contacts },
    { id: "comments", label: "Comments", hint: "Approve or remove", icon: MessageSquare, badge: pendingComments, Page: Comments }
  ];
  const [current, select] = useTab(tabs);
  const { Page } = current;
  return (
    <div className="space-y-5">
      <PageTabs tabs={tabs} current={current} onSelect={select} label="Inbox" />
      <div role="tabpanel" key={current.id} className="sk-up"><Page /></div>
    </div>
  );
}
