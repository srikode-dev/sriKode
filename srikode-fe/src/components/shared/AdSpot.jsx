"use client";

import { useEffect } from "react";
import { ArrowUpRight, Sparkles } from "lucide-react";

/** A Google AdSense unit. Its box keeps a minimum height so the page doesn't jump when the ad loads. */
function AdUnit({ adClient, adSlot, format = "auto", minH }) {
  useEffect(() => {
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // ad blocked or script not loaded yet: the space just stays empty
    }
  }, [adSlot]);
  return (
    <div className="flex w-full items-center justify-center" style={{ minHeight: minH }}>
      <ins
        className="adsbygoogle"
        style={{ display: "block", width: "100%" }}
        data-ad-client={adClient}
        data-ad-slot={adSlot}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
    </div>
  );
}

const Label = ({ children }) => (
  <span className="text-[10px] font-bold uppercase tracking-widest text-sk-text-faint">{children}</span>
);

/** Sponsor picture, or a themed tile when there isn't one. */
function Art({ sponsor, className }) {
  if (sponsor.image) {
    // eslint-disable-next-line @next/next/no-img-element -- sponsor pictures can be on any site
    return <img src={sponsor.image} alt="" className={`object-cover ${className}`} loading="lazy" />;
  }
  return (
    <div className={`flex items-center justify-center bg-linear-to-br from-sk-primary/80 to-indigo-600 text-white ${className}`}>
      <Sparkles size={22} />
    </div>
  );
}

/**
 * One of the newer ad spots (see lib/ads.js). spot: what adSpot() returned; nothing renders without it.
 * variant: "card" sits in the post grids, "strip" above the footer, "box" beside the post, "wide" in a post.
 */
export default function AdSpot({ spot, variant = "wide", className = "" }) {
  if (!spot) return null;
  const { adClient, adSlot, sponsor } = spot;
  const isAd = Boolean(adClient && adSlot);
  const label = isAd ? "Advertisement" : "Sponsored";
  const linkProps = sponsor ? { href: sponsor.link, target: "_blank", rel: "sponsored noopener noreferrer" } : {};

  if (variant === "card") {
    return (
      <aside
        aria-label={label}
        className={`relative overflow-hidden rounded-xl border border-dashed border-sk-border bg-sk-bg-card shadow-sm ${isAd ? "p-3" : ""} ${className}`}
      >
        {isAd ? (
          <>
            <Label>{label}</Label>
            <AdUnit adClient={adClient} adSlot={adSlot} minH={250} />
          </>
        ) : (
          <a {...linkProps} className="group flex h-full gap-3 p-3 sm:flex-col sm:gap-0 sm:p-0">
            <div className="relative aspect-4/3 w-28 shrink-0 overflow-hidden rounded-lg sm:aspect-video sm:w-full sm:rounded-none">
              <Art sponsor={sponsor} className="h-full w-full transition-transform duration-500 group-hover:scale-105" />
            </div>
            <div className="flex min-w-0 flex-1 flex-col sm:p-5">
              <Label>{sponsor.badge || label}</Label>
              <p className="mt-1 line-clamp-2 text-sm font-bold leading-snug text-sk-text group-hover:text-sk-primary sm:text-base">{sponsor.title}</p>
              {sponsor.desc && <p className="mt-2 line-clamp-2 hidden text-sm text-sk-text-muted sm:block">{sponsor.desc}</p>}
              <span className="mt-auto inline-flex items-center gap-1 pt-2 text-xs font-bold text-sk-primary sm:pt-4">
                {sponsor.cta} <ArrowUpRight size={13} />
              </span>
            </div>
          </a>
        )}
      </aside>
    );
  }

  if (variant === "strip") {
    return (
      <aside aria-label={label} className={`border-t border-sk-border bg-sk-bg-subtle/50 ${className}`}>
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          {isAd ? (
            <>
              <Label>{label}</Label>
              <AdUnit adClient={adClient} adSlot={adSlot} minH={90} />
            </>
          ) : (
            <a {...linkProps} className="group flex items-center gap-3 rounded-xl border border-dashed border-sk-border bg-sk-bg-card p-3 sm:gap-4">
              <Art sponsor={sponsor} className="h-11 w-11 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1">
                <Label>{sponsor.badge || label}</Label>
                <p className="truncate text-sm font-bold text-sk-text group-hover:text-sk-primary">{sponsor.title}</p>
                {sponsor.desc && <p className="hidden truncate text-xs text-sk-text-muted sm:block">{sponsor.desc}</p>}
              </div>
              <span className="hidden shrink-0 items-center gap-1 rounded-lg bg-sk-primary px-3.5 py-2 text-xs font-bold text-white transition group-hover:bg-sk-primary-hover sm:inline-flex">
                {sponsor.cta} <ArrowUpRight size={13} />
              </span>
              <ArrowUpRight size={16} className="shrink-0 text-sk-primary sm:hidden" />
            </a>
          )}
        </div>
      </aside>
    );
  }

  if (variant === "box") {
    return (
      <aside aria-label={label} className={`overflow-hidden rounded-2xl border border-dashed border-sk-border bg-sk-bg-card p-4 shadow-xs ${className}`}>
        <Label>{isAd ? label : sponsor.badge || label}</Label>
        {isAd ? (
          <AdUnit adClient={adClient} adSlot={adSlot} format="rectangle" minH={250} />
        ) : (
          <a {...linkProps} className="group mt-3 block">
            <Art sponsor={sponsor} className="aspect-video w-full rounded-xl" />
            <p className="mt-3 text-sm font-extrabold text-sk-text group-hover:text-sk-primary">{sponsor.title}</p>
            {sponsor.desc && <p className="mt-1 text-xs leading-relaxed text-sk-text-muted">{sponsor.desc}</p>}
            <span className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-sk-primary px-4 py-2.5 text-xs font-bold text-white transition group-hover:bg-sk-primary-hover">
              {sponsor.cta} <ArrowUpRight size={13} />
            </span>
          </a>
        )}
      </aside>
    );
  }

  // "wide": inside or at the end of a post
  return (
    <aside aria-label={label} className={`my-8 overflow-hidden rounded-2xl border border-dashed border-sk-border bg-sk-bg-card p-4 shadow-xs sm:p-5 ${className}`}>
      <Label>{isAd ? label : sponsor.badge || label}</Label>
      {isAd ? (
        <AdUnit adClient={adClient} adSlot={adSlot} minH={90} />
      ) : (
        <a {...linkProps} className="group mt-2 flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
          <Art sponsor={sponsor} className="h-12 w-12 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold text-sk-text group-hover:text-sk-primary">{sponsor.title}</p>
            {sponsor.desc && <p className="mt-0.5 text-xs text-sk-text-muted">{sponsor.desc}</p>}
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-sk-primary px-5 py-2.5 text-xs font-bold text-white transition group-hover:bg-sk-primary-hover">
            {sponsor.cta} <ArrowUpRight size={14} />
          </span>
        </a>
      )}
    </aside>
  );
}
