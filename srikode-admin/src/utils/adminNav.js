import {
  LayoutDashboard, BarChart2, Bot, FileText, FileSearch, Images, Video, Share2,
  BarChart3, Megaphone, Mail, User, PhoneCall, UserRound, Palette,
  MessageSquare, Inbox, Send, ShieldCheck
} from "lucide-react";

/** The admin menu, grouped into sections. Used by the desktop sidebar, its collapsed form and the mobile drawer. */
export const NAV_SECTIONS = [
  {
    id: "overview",
    label: "Overview",
    items: [
      { name: "Dashboard", href: "/", icon: LayoutDashboard },
      { name: "Analytics", href: "/analytics", icon: BarChart2 },
      { name: "Readers & Bots", href: "/traffic", icon: Bot }
    ]
  },
  {
    id: "content",
    label: "Content",
    items: [
      { name: "Blogs", href: "/blogs", icon: FileText },
      { name: "Content Check", href: "/content-check", icon: FileSearch },
      { name: "Image Studio", href: "/images", icon: Images },
      { name: "Videos", href: "/videos", icon: Video },
      { name: "Social Sharing", href: "/social", icon: Share2 }
    ]
  },
  {
    id: "site",
    label: "Site Settings",
    items: [
      { name: "Landing Stats", href: "/cms/stats", icon: BarChart3 },
      { name: "Ads & Sponsors", href: "/cms/ads", icon: Megaphone },
      { name: "Social Card", href: "/cms/social-card", icon: Share2 },
      { name: "Newsletter Box", href: "/cms/newsletter", icon: Mail },
      { name: "About Page", href: "/cms/about", icon: User },
      { name: "Contact Details", href: "/cms/contact", icon: PhoneCall },
      { name: "Author Profile", href: "/cms/author", icon: UserRound },
      { name: "Theme Colors", href: "/cms/theme", icon: Palette }
    ]
  },
  {
    id: "audience",
    label: "Audience",
    items: [
      { name: "Comments", href: "/comments", icon: MessageSquare },
      { name: "Contact Inbox", href: "/contacts", icon: Inbox },
      { name: "Email & Subscribers", href: "/newsletter", icon: Send }
    ]
  },
  {
    id: "system",
    label: "System",
    items: [{ name: "Security", href: "/security", icon: ShieldCheck }]
  }
];

export const isItemActive = (href, pathname) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

export const findNavItem = (pathname) =>
  NAV_SECTIONS.flatMap((s) => s.items).find((i) => isItemActive(i.href, pathname));
