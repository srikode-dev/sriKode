import Link from "next/link";
import Image from "next/image";
import { ArrowRight, BookOpen, Eye, Layers, CalendarDays, Wrench, Rocket, MessageCircle, Code2, Mail } from "lucide-react";
import { FaGithub, FaYoutube, FaTwitter, FaLinkedin } from "react-icons/fa";
import Container from "@/components/shared/Container";
import TimelineSection from "@/components/about/TimelineSection";
import { getAllBlogs, getCmsConfig } from "@/lib/api";
import { categorySlug } from "@/lib/paths";

export const metadata = {
  title: "About",
  description: "Learn about SriKode — A Developer Community and platform for modern web development tutorials.",
  alternates: {
    canonical: "/about",
  },
};

const defaultTechStack = [
  { name: "HTML & CSS", icon: "🎨" },
  { name: "JavaScript", icon: "⚡" },
  { name: "React", icon: "⚛️" },
  { name: "Next.js", icon: "▲" },
  { name: "Node.js", icon: "🟢" },
  { name: "Express", icon: "🚂" },
  { name: "MongoDB", icon: "🍃" },
  { name: "Tailwind CSS", icon: "💨" },
  { name: "TypeScript", icon: "🔷" },
  { name: "Git & GitHub", icon: "🐙" },
];

const defaultTimeline = [
  { year: "2026", title: "The Idea", desc: "Decided to build one place to share practical web development knowledge." },
  { year: "2026", title: "Building in Public", desc: "Documented the whole process of building the platform from scratch." },
  { year: "2026", title: "Launched SriKode", desc: "Opened the doors to the community. Day 1 starts now." },
  { year: "2026", title: "The First Posts", desc: "Published the first tutorials, with many more on the way." },
];

const promises = [
  { icon: Wrench, title: "Hands-on tutorials", text: "Every post walks through real code you can copy, run and change." },
  { icon: Rocket, title: "Real projects", text: "Small builds that show how the pieces fit together in an actual app." },
  { icon: MessageCircle, title: "Plain explanations", text: "No jargon walls. Just the why and the how, in simple words." },
];

/** Only show pictures from places the site can load (the image host or the site itself) */
const usablePicture = (src) =>
  typeof src === "string" && !src.includes("placeholder") && (src.startsWith("https://ik.imagekit.io/") || src.startsWith("/"));

const compact = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K+` : `${n}`);

function SectionTitle({ children, note }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-2 sm:mb-6">
      <div className="flex items-center gap-3">
        <span className="h-5 w-1 rounded-full bg-sk-primary" />
        <h2 className="text-base font-bold uppercase tracking-widest text-sk-text sm:text-xl">{children}</h2>
      </div>
      {note && <p className="text-xs text-sk-text-faint">{note}</p>}
    </div>
  );
}

export default async function AboutPage() {
  const [blogsRes, cmsRes] = await Promise.allSettled([getAllBlogs(), getCmsConfig()]);

  const blogs = blogsRes.status === "fulfilled" ? blogsRes.value?.blogs || [] : [];
  const cms = cmsRes.status === "fulfilled" ? cmsRes.value : null;
  const cmsAbout = cms?.about || null;
  const author = cms?.author?.name ? cms.author : null;

  const counts = {};
  blogs.forEach((b) => b.category && (counts[b.category] = (counts[b.category] || 0) + 1));
  const topics = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const totalViews = blogs.reduce((acc, b) => acc + (b.viewCount || 0), 0);

  const badge = cmsAbout?.badge || "About Us";
  const title = cmsAbout?.title || cmsAbout?.heading || "Welcome to SriKode";
  const role = cmsAbout?.role || "Developer Community & Educational Platform";
  const bioP1 =
    cmsAbout?.bio ||
    cmsAbout?.bioP1 ||
    "SriKode is a platform passionate about building practical web applications and making web development accessible to everyone. It is a place to share everything about modern web dev — through detailed tutorials, real projects, and honest writing.";
  const bioP2 = cmsAbout?.bioP2 || "";
  const missionTitle = cmsAbout?.missionTitle || "What SriKode is About";
  const missionText =
    cmsAbout?.missionText ||
    "SriKode is a developer blog focused on practical, hands-on web development tutorials. No fluff, no gatekeeping — just real code and real explanations. The goal is simple: help you build things you're proud of.";
  const picture = usablePicture(cmsAbout?.avatar) ? cmsAbout.avatar : null;

  const timeline =
    Array.isArray(cmsAbout?.timeline) && cmsAbout.timeline.length > 0
      ? cmsAbout.timeline
      : Array.isArray(cmsAbout?.milestones) && cmsAbout.milestones.length > 0
        ? cmsAbout.milestones
        : defaultTimeline;

  const skillsArray = cmsAbout?.skillsList ? cmsAbout.skillsList.split(",").map((s) => s.trim()).filter(Boolean) : [];
  const skills =
    Array.isArray(cmsAbout?.skills) && cmsAbout.skills.length > 0
      ? cmsAbout.skills
      : skillsArray.length > 0
        ? skillsArray.map((s) => ({ name: s, icon: "⚡" }))
        : defaultTechStack;

  const socials = [
    // Same SriKode accounts as the Contact page when the admin leaves a link empty
    { icon: FaGithub, label: "GitHub", href: cmsAbout?.githubUrl || "https://github.com/srikode-dev" },
    { icon: FaYoutube, label: "YouTube", href: cmsAbout?.youtubeUrl || "https://www.youtube.com/@srikode" },
    { icon: FaTwitter, label: "X (Twitter)", href: cmsAbout?.twitterUrl || "https://x.com/srikode_dev" },
    { icon: FaLinkedin, label: "LinkedIn", href: cmsAbout?.linkedinUrl || "https://www.linkedin.com/company/srikode" },
  ];

  const stats = [
    { label: "Tutorials", value: `${blogs.length}`, icon: BookOpen },
    { label: "Reads", value: compact(totalViews), icon: Eye },
    { label: "Topics", value: `${topics.length}`, icon: Layers },
    { label: "Since", value: "2026", icon: CalendarDays },
  ];

  return (
    <div className="bg-sk-bg pb-10 sm:pb-16">
      {/* ── Intro ── */}
      <section className="relative overflow-hidden border-b border-sk-border">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-60 dark:opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(circle at 15% 20%, var(--sk-primary-light), transparent 45%), radial-gradient(circle at 85% 70%, var(--sk-primary-light), transparent 40%)",
          }}
        />
        <Container>
          <div className="relative grid items-center gap-6 py-7 md:grid-cols-[1.25fr_1fr] md:gap-10 md:py-16">
            <div>
              <span className="inline-block rounded-full bg-sk-primary-light px-4 py-1 text-xs font-semibold uppercase tracking-widest text-sk-primary-text">
                {badge}
              </span>
              <h1 className="mt-3 text-3xl font-extrabold leading-tight text-sk-text sm:mt-4 sm:text-4xl md:text-5xl">
                {title.includes("SriKode") ? (
                  <>
                    {title.split("SriKode")[0]}
                    <span className="text-sk-primary">SriKode</span>
                    {title.split("SriKode").slice(1).join("SriKode")}
                  </>
                ) : (
                  title
                )}
              </h1>
              <p className="mt-2 text-base font-medium text-sk-text-muted sm:mt-3 sm:text-lg">{role}</p>
              <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-sk-text-muted sm:mt-5 sm:text-base">{bioP1}</p>
              {bioP2 && <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-sk-text-muted sm:mt-4 sm:text-base">{bioP2}</p>}

              <div className="mt-5 flex flex-wrap items-center gap-3 sm:mt-8">
                <Link
                  href="/blogs"
                  className="inline-flex items-center gap-2 rounded-full bg-sk-primary px-5 py-2.5 text-sm font-semibold text-white shadow transition hover:bg-sk-primary-hover sm:px-6 sm:py-3"
                >
                  Start reading <ArrowRight size={16} />
                </Link>
                <div className="flex items-center gap-2">
                  {socials.map(({ icon: Icon, label, href }) => (
                    <a
                      key={label}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={label}
                      title={label}
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-sk-border-strong bg-sk-bg-card text-sk-text-muted transition hover:-translate-y-0.5 sm:h-11 sm:w-11 hover:border-sk-primary hover:text-sk-primary"
                    >
                      <Icon size={17} />
                    </a>
                  ))}
                </div>
              </div>
            </div>

            {/* Picture card (on phones only when there's a real picture: the numbers follow right below) */}
            <div className={`relative mx-auto w-full max-w-[16rem] md:max-w-sm ${picture ? "" : "hidden md:block"}`}>
              <div className="absolute -inset-3 rotate-3 rounded-3xl bg-sk-primary/10" aria-hidden />
              <div className="relative overflow-hidden rounded-3xl border border-sk-border bg-sk-bg-card shadow-xl">
                {picture ? (
                  <div className="relative aspect-[4/3]">
                    <Image src={picture} alt={title} fill sizes="(min-width: 768px) 384px, 100vw" className="object-cover" priority />
                  </div>
                ) : (
                  <div className="flex aspect-[4/3] flex-col items-center justify-center gap-3 bg-linear-to-br from-sk-primary to-indigo-600 text-white">
                    <Code2 size={56} strokeWidth={1.5} />
                    <span className="font-mono text-sm opacity-80">{"<learn build share />"}</span>
                  </div>
                )}
                <div className="hidden grid-cols-2 divide-x divide-sk-border border-t border-sk-border md:grid">
                  {stats.slice(0, 2).map(({ label, value }) => (
                    <div key={label} className="p-4 text-center">
                      <p className="text-2xl font-extrabold text-sk-text">{value}</p>
                      <p className="text-xs text-sk-text-muted">{label}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <Container>
        {/* ── Numbers ── */}
        <section className="-mt-px grid grid-cols-2 gap-2.5 py-6 sm:grid-cols-4 sm:gap-4 sm:py-10">
          {stats.map(({ label, value, icon: Icon }) => (
            <div key={label} className="flex items-center gap-3 rounded-2xl border border-sk-border bg-sk-bg-card p-3 shadow-sm sm:p-4">
              <span className="flex h-9 w-9 shrink-0 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-sk-primary-light text-sk-primary">
                <Icon size={20} />
              </span>
              <div className="min-w-0">
                <p className="text-lg font-extrabold text-sk-text sm:text-xl">{value}</p>
                <p className="text-xs text-sk-text-muted">{label}</p>
              </div>
            </div>
          ))}
        </section>

        {/* ── What you'll find ── */}
        <section className="mb-10 sm:mb-14">
          <SectionTitle>What you&apos;ll find here</SectionTitle>
          <div className="grid gap-2.5 md:grid-cols-3 md:gap-4">
            {promises.map(({ icon: Icon, title: t, text }) => (
              <div key={t} className="flex gap-4 rounded-2xl border border-sk-border bg-sk-bg-card p-4 transition hover:border-sk-primary/40 hover:shadow-md md:block md:p-6">
                <span className="flex h-11 w-11 shrink-0 items-center md:mb-4 justify-center rounded-xl bg-sk-primary-light text-sk-primary">
                  <Icon size={20} />
                </span>
                <div className="min-w-0">
                  <h3 className="font-bold text-sk-text">{t}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-sk-text-muted md:mt-1.5">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Tools ── */}
        <section className="mb-10 sm:mb-14">
          <SectionTitle>Tools we write about</SectionTitle>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
            {skills.map(({ name, icon }) => (
              <div
                key={name}
                className="group flex items-center gap-3 rounded-xl border border-sk-border bg-sk-bg-card px-3 py-2.5 transition sm:px-4 sm:py-3 hover:-translate-y-0.5 hover:border-sk-primary/50 hover:shadow-sm"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sk-bg-subtle text-lg transition group-hover:scale-110">
                  {icon || "⚡"}
                </span>
                <span className="truncate text-sm font-semibold text-sk-text">{name}</span>
              </div>
            ))}
          </div>
        </section>

        {/* ── Topics ── */}
        {topics.length > 0 && (
          <section className="mb-10 sm:mb-14">
            <SectionTitle note="Pick one to see every post in it">Browse by topic</SectionTitle>
            <div className="flex flex-wrap gap-2">
              {topics.map(([name, count]) => (
                <Link
                  key={name}
                  href={`/category/${categorySlug(name)}`}
                  className="inline-flex items-center gap-2 rounded-full border border-sk-border-strong bg-sk-bg-card py-1.5 pl-4 pr-1.5 text-sm font-medium text-sk-text transition hover:border-sk-primary hover:text-sk-primary"
                >
                  {name}
                  <span className="rounded-full bg-sk-bg-subtle px-2 py-0.5 text-xs font-semibold text-sk-text-muted">{count}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ── Journey ── */}
        <TimelineSection timeline={timeline} />

        {/* ── Who writes here ── */}
        {author && (
          <section className="mb-10 sm:mb-14">
            <SectionTitle>Who writes here</SectionTitle>
            <div className="flex items-start gap-4 rounded-2xl border border-sk-border bg-sk-bg-card p-4 sm:items-center sm:gap-5 sm:p-6">
              {usablePicture(author.avatar) ? (
                <Image src={author.avatar} alt={author.name} width={80} height={80} className="h-14 w-14 shrink-0 rounded-full object-cover ring-4 ring-sk-primary-light sm:h-20 sm:w-20" />
              ) : (
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-sk-primary to-indigo-600 text-lg font-bold text-white sm:h-20 sm:w-20 sm:text-2xl">
                  {author.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <p className="text-lg font-bold text-sk-text">{author.name}</p>
                {author.role && <p className="text-sm font-medium text-sk-primary">{author.role}</p>}
                {author.bio && <p className="mt-2 text-sm leading-relaxed text-sk-text-muted">{author.bio}</p>}
              </div>
            </div>
          </section>
        )}

        {/* ── Mission ── */}
        <section className="relative overflow-hidden rounded-3xl bg-linear-to-br from-sk-primary to-indigo-700 px-5 py-7 text-center text-white md:p-12">
          <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
          <div aria-hidden className="pointer-events-none absolute -bottom-20 -left-10 h-48 w-48 rounded-full bg-white/10" />
          <h2 className="relative text-2xl font-extrabold md:text-3xl">{missionTitle}</h2>
          <p className="relative mx-auto mt-3 max-w-2xl text-[15px] leading-relaxed text-white/90 sm:mt-4 sm:text-base">{missionText}</p>
          <div className="relative mt-6 flex sm:mt-8 flex-wrap justify-center gap-3">
            <Link href="/blogs" className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-sk-primary shadow transition hover:bg-white/90">
              <BookOpen size={16} /> Start reading
            </Link>
            <Link href="/contact-us" className="inline-flex items-center gap-2 rounded-full border border-white/40 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10">
              <Mail size={16} /> Get in touch
            </Link>
          </div>
        </section>
      </Container>
    </div>
  );
}
