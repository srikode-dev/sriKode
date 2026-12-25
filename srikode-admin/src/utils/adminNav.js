import {
  Plus, Upload, CalendarDays, Mail, MessageSquare, Globe, Bot, BadgeDollarSign, PanelTop, Users,
  LayoutDashboard, BarChart2, FileText, FileSearch, Images, Video, Share2,
  BarChart3, Megaphone, PhoneCall, UserRound, Palette,
  Inbox, Send, ShieldCheck, UserCog, PartyPopper
} from "lucide-react";

/** The admin menu, grouped into sections. Used by the desktop sidebar, its collapsed form and the mobile drawer. */
export const NAV_SECTIONS = [
  {
    id: "overview",
    label: "Overview",
    items: [
      { name: "Dashboard", href: "/", icon: LayoutDashboard, desc: "Today at a glance" },
      { name: "Analytics", href: "/analytics", icon: BarChart2, desc: "Readers, views, locations and bots" }
    ]
  },
  {
    id: "content",
    label: "Content",
    items: [
      { name: "Blogs", href: "/blogs", icon: FileText, desc: "Write, schedule and manage posts" },
      { name: "Calendar", href: "/calendar", icon: CalendarDays, desc: "Live and scheduled posts by day" },
      { name: "Content Check", href: "/content-check", icon: FileSearch, desc: "Originality and quality of every post" },
      { name: "Image Studio", href: "/images", icon: Images, desc: "Cover and in-post pictures" },
      { name: "Videos", href: "/videos", icon: Video, desc: "YouTube videos shown on the site" },
      { name: "Social Sharing", href: "/social", icon: Share2, desc: "Share new posts automatically" }
    ]
  },
  {
    id: "site",
    label: "Site Settings",
    items: [
      { name: "Landing Stats", href: "/cms/stats", icon: BarChart3, desc: "Numbers on the home page" },
      { name: "Ads & Sponsors", href: "/cms/ads", icon: Megaphone, desc: "Sponsor banners and Google AdSense" },
      { name: "Social Card", href: "/cms/social-card", icon: Share2, desc: "The follow card in the sidebar" },
      { name: "About & Author", href: "/cms/profile", icon: UserRound, desc: "About page and author profile" },
      { name: "Contact Details", href: "/cms/contact", icon: PhoneCall, desc: "Email and contact page text" },
      { name: "Theme Colors", href: "/cms/theme", icon: Palette, desc: "Site colours" },
      { name: "Festivals", href: "/cms/festivals", icon: PartyPopper, desc: "Greeting bar for festivals and special days" }
    ]
  },
  {
    id: "audience",
    label: "Audience",
    items: [
      // badge: which waiting count to show next to the item (utils/badges.js)
      { name: "Inbox", href: "/inbox", icon: Inbox, desc: "Messages and comments", badge: "inbox" },
      { name: "Newsletter", href: "/newsletter", icon: Send, desc: "Subscribers, emails and digests" }
    ]
  },
  {
    id: "system",
    label: "System",
    items: [
      { name: "Security", href: "/security", icon: ShieldCheck, desc: "Logins and sessions" }
    ]
  }
];

export const isItemActive = (href, pathname) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

export const findNavItem = (pathname) =>
  NAV_SECTIONS.flatMap((s) => s.items).find((i) => isItemActive(i.href, pathname));

export const findNavSection = (pathname) =>
  NAV_SECTIONS.find((s) => s.items.some((i) => isItemActive(i.href, pathname)));

/** Extra places the quick search (Ctrl + K) can jump to: tabs and common actions. */
export const QUICK_LINKS = [
  { name: "My account", href: "/profile", icon: UserCog, desc: "Your name and photo in this panel", keywords: "profile photo avatar name" },
  { name: "Write a new post", href: "/blogs/new", icon: Plus, desc: "Open the editor", keywords: "new create article" },
  { name: "Bulk import posts", href: "/blogs/bulk", icon: Upload, desc: "Import many posts at once", keywords: "upload markdown" },
  { name: "Weekly & monthly digest", href: "/newsletter?tab=digest", icon: CalendarDays, desc: "Newsletter", keywords: "roundup email send" },
  { name: "Subscribers & emails", href: "/newsletter?tab=emails", icon: Users, desc: "Newsletter", keywords: "outbox announcement people" },
  { name: "Signup box", href: "/newsletter?tab=signup", icon: PanelTop, desc: "Newsletter", keywords: "subscribe form" },
  { name: "Messages", href: "/inbox", icon: Mail, desc: "Inbox", keywords: "contact form" },
  { name: "Comments", href: "/inbox?tab=comments", icon: MessageSquare, desc: "Inbox", keywords: "approve moderate" },
  { name: "Google AdSense", href: "/cms/ads?tab=adsense", icon: BadgeDollarSign, desc: "Ads & Sponsors", keywords: "ads.txt publisher" },
  { name: "Author profile", href: "/cms/profile?tab=author", icon: UserRound, desc: "About & Author", keywords: "bio photo" },
  { name: "World map", href: "/analytics?tab=locations", icon: Globe, desc: "Analytics", keywords: "countries cities locations" },
  { name: "Bots & crawlers", href: "/analytics?tab=bots", icon: Bot, desc: "Analytics", keywords: "search engines scrapers" }
];
