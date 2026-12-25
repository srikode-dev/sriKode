import {
  LayoutDashboard, BarChart2, FileText, FileSearch, Images, Video, Share2,
  BarChart3, Megaphone, PhoneCall, UserRound, Palette,
  Inbox, Send, ShieldCheck
} from "lucide-react";

/** The admin menu, grouped into sections. Used by the desktop sidebar, its collapsed form and the mobile drawer. */
export const NAV_SECTIONS = [
  {
    id: "overview",
    label: "Overview",
    items: [
      { name: "Dashboard", href: "/", icon: LayoutDashboard },
      { name: "Analytics", href: "/analytics", icon: BarChart2 }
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
      { name: "About & Author", href: "/cms/profile", icon: UserRound },
      { name: "Contact Details", href: "/cms/contact", icon: PhoneCall },
      { name: "Theme Colors", href: "/cms/theme", icon: Palette }
    ]
  },
  {
    id: "audience",
    label: "Audience",
    items: [
      // badge: which waiting count to show next to the item (utils/badges.js)
      { name: "Inbox", href: "/inbox", icon: Inbox, badge: "inbox" },
      { name: "Newsletter", href: "/newsletter", icon: Send }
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
