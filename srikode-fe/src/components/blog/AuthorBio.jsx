"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ExternalLink, Sparkles, User } from "lucide-react";
import { FaGithub, FaTwitter, FaYoutube, FaLinkedin, FaGlobe } from "react-icons/fa";

// Brand profiles, used when the author profile in the admin has no links
const BRAND_LINKS = {
  github: "https://github.com/srikode-dev",
  youtube: "https://www.youtube.com/@srikode",
  x: "https://x.com/srikode_dev"
};
const LINK_META = [
  { key: "website", label: "Website", Icon: FaGlobe },
  { key: "github", label: "GitHub", Icon: FaGithub },
  { key: "linkedin", label: "LinkedIn", Icon: FaLinkedin, tone: "text-sky-600" },
  { key: "youtube", label: "YouTube", Icon: FaYoutube, tone: "text-red-500" },
  { key: "x", label: "X", Icon: FaTwitter }
];

export default function AuthorBio({ author = {} }) {
  const [imgError, setImgError] = useState(false);
  const name = author?.name || "SriKode Team";
  const role = author?.role || "Web Developers & Technical Editors";
  const avatar = author?.avatar;
  const own = Object.values(author?.links || {}).some(Boolean) ? author.links : BRAND_LINKS;
  const links = LINK_META.filter((l) => /^https:\/\//.test(own[l.key] || "")).map((l) => ({ ...l, href: own[l.key] }));
  const bio =
    author?.bio ||
    "Crafting clean, production-ready web apps with React, Next.js, and Node.js. Sharing real-world tutorials and architectural insights on SriKode.";

  return (
    <div className="my-6 rounded-2xl border border-sk-border bg-linear-to-br from-sk-bg-card via-sk-bg-card to-sk-bg-subtle/50 p-4 sm:my-10 sm:p-7 shadow-xs">
      {/* Picture beside the name on every screen; it only gets roomier on larger ones */}
      <div className="flex items-start gap-4 text-left sm:gap-5">
        {/* Author Avatar with subtle status ring or Initials fallback */}
        <div className="relative h-14 w-14 shrink-0 sm:h-18 sm:w-18 overflow-hidden rounded-2xl border-2 border-sk-border bg-sk-bg-subtle shadow-xs flex items-center justify-center">
          {!imgError && avatar ? (
            <Image
              src={avatar}
              alt={name}
              fill
              onError={() => setImgError(true)}
              className="object-cover"
              sizes="72px"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-linear-to-tr from-blue-600 to-indigo-600 text-white font-extrabold text-xl tracking-tight select-none">
              {name.split(" ").map(n => n[0]).join("").slice(0, 2) || "SK"}
            </div>
          )}
        </div>

        {/* Content */}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center justify-start gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-sk-primary">
                  Written by
                </p>
              </div>
              <h3 className="text-lg font-extrabold text-sk-text">{name}</h3>
            </div>
            <span className="inline-flex self-start sm:self-auto items-center gap-1 rounded-full bg-sk-primary-light px-3 py-1 text-xs font-bold text-sk-primary-text border border-sk-primary/20">
              <Sparkles size={12} />
              {role}
            </span>
          </div>

          <p className="text-sm leading-relaxed text-sk-text-muted">{bio}</p>

          {/* Social Links & About CTA */}
          <div className="flex flex-wrap items-center justify-start gap-x-3 gap-y-2 pt-1 sm:pt-2 text-xs font-semibold text-sk-text-muted">
            <Link href="/about" className="inline-flex items-center gap-1 text-sk-primary hover:underline font-bold">
              <span>About SriKode</span>
              <ExternalLink size={12} />
            </Link>
            {links.map(({ key, href, label, Icon, tone }) => (
              <a
                key={key}
                href={href}
                target="_blank"
                rel="noopener noreferrer me"
                className="inline-flex items-center gap-1 hover:text-sk-text transition-colors"
              >
                <Icon size={13} className={tone} />
                <span>{label}</span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
