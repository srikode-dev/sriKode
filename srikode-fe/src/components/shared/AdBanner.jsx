"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowUpRight, Zap, Sparkles } from "lucide-react";

/**
 * AdBanner Component
 * 
 * Slots supported:
 * - "in-article": Horizontal responsive banner inside the reading content
 * - "sidebar": 300x250 square / vertical banner in the sticky sidebar
 * - "pre-comments": Wide leaderboard banner before comments & related posts
 */
export default function AdBanner({
  slot = "in-article",
  adClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID,
  adSlot,
  className = "",
  // Optional custom sponsor data
  customSponsor = null,
}) {
  const adRef = useRef(null);
  const isAdsense = Boolean(adClient && adSlot);

  // If using Google AdSense, automatically initialize the ad push
  useEffect(() => {
    if (adClient && adSlot && typeof window !== "undefined") {
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch (err) {
        console.warn("AdSense push error:", err);
      }
    }
  }, [adClient, adSlot]);

  // Header compact ad/sponsor card
  if (slot === "header") {
    return (
      <div className={`relative overflow-hidden rounded-2xl border border-dashed border-sk-border bg-sk-bg-card p-3.5 shadow-2xs text-left ${className}`}>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-bold tracking-widest text-sk-text-faint uppercase">
            {customSponsor?.badge || "Featured Sponsor"}
          </span>
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-blue-500/10 text-sk-primary">
            <Zap size={10} />
          </span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-xs">
            <Sparkles size={16} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-sk-text truncate">
              {customSponsor?.title || "Master Modern Full-Stack"}
            </p>
            <p className="text-[11px] text-sk-text-muted truncate">
              {customSponsor?.desc || customSponsor?.description || "Explore SriKode dev guides & starter code"}
            </p>
          </div>
        </div>
        <a
          href={customSponsor?.link || customSponsor?.targetUrl || "/blogs"}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2.5 flex items-center justify-between rounded-lg bg-sk-bg-subtle px-3 py-1.5 text-[11px] font-bold text-sk-primary hover:bg-sk-primary-light transition"
        >
          <span>{customSponsor?.cta || customSponsor?.ctaText || "Explore Free Tutorials"}</span>
          <ArrowUpRight size={12} />
        </a>
      </div>
    );
  }

  // Sidebar compact ad slot (300x250)
  if (slot === "sidebar") {
    return (
      <div className={`relative overflow-hidden rounded-2xl border border-dashed border-sk-border bg-sk-bg-card p-4 shadow-xs text-center lg:p-5 ${className}`}>
        <div className="mb-2 flex items-center justify-between lg:mb-3">
          <span className="text-[10px] font-bold tracking-widest text-sk-text-faint uppercase">
            {isAdsense ? "Advertisement" : customSponsor?.badge || "Sponsor"}
          </span>
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500/10 text-amber-500">
            <Zap size={11} />
          </span>
        </div>

        {adClient && adSlot ? (
          <div ref={adRef} className="min-h-[250px] w-full flex items-center justify-center">
            <ins
              className="adsbygoogle"
              style={{ display: "block" }}
              data-ad-client={adClient}
              data-ad-slot={adSlot}
              data-ad-format="rectangle"
              data-full-width-responsive="true"
            />
          </div>
        ) : (
          // Phones: a short row (picture, text, button); desktop: the tall card
          <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-3 text-left lg:block lg:space-y-3 lg:py-4 lg:text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-sm lg:mx-auto">
              <Sparkles size={20} />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-extrabold text-sk-text">
                {customSponsor?.title || "Supercharge Your Dev Stack"}
              </h4>
              <p className="mt-1 text-xs text-sk-text-muted leading-relaxed">
                {customSponsor?.desc || customSponsor?.description || "High-performance React & Next.js starter templates built for production."}
              </p>
            </div>
            <a
              href={customSponsor?.link || customSponsor?.targetUrl || "/blogs"}
              target="_blank"
              rel="noopener noreferrer"
              className="col-span-2 inline-flex items-center justify-center gap-1.5 w-full rounded-xl bg-sk-primary px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-sk-primary-hover transition active:scale-[0.98]"
            >
              <span>{customSponsor?.cta || customSponsor?.ctaText || "Explore SriKode Pro"}</span>
              <ArrowUpRight size={13} />
            </a>
          </div>
        )}
      </div>
    );
  }

  // Horizontal wide banners ("in-article" or "pre-comments")
  return (
    <div className={`my-6 overflow-hidden rounded-2xl border border-dashed border-sk-border bg-gradient-to-r from-sk-bg-subtle/70 via-sk-bg-card to-sk-bg-subtle/70 p-4 sm:my-8 sm:p-6 shadow-xs ${className}`}>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[10px] font-bold tracking-widest text-sk-text-faint uppercase">
          {isAdsense ? "Advertisement" : customSponsor?.badge || "Advertisement"}
        </span>
        {/* AdSense forbids wording that encourages clicks next to real ads */}
        {!isAdsense && (
          <span className="text-[10px] text-sk-text-faint">
            Support SriKode
          </span>
        )}
      </div>

      {adClient && adSlot ? (
        <div ref={adRef} className="min-h-[90px] w-full flex items-center justify-center">
          <ins
            className="adsbygoogle"
            style={{ display: "block" }}
            data-ad-client={adClient}
            data-ad-slot={adSlot}
            data-ad-format="auto"
            data-full-width-responsive="true"
          />
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 sm:py-2 text-left">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sk-primary-light text-sk-primary border border-sk-primary/20">
              <Zap size={22} />
            </div>
            <div>
              <p className="text-sm font-extrabold text-sk-text">
                {customSponsor?.title || "SriKode Developer Hub • Master Modern Web Tech"}
              </p>
              <p className="text-xs text-sk-text-muted mt-0.5">
                {customSponsor?.desc || customSponsor?.description || "Explore source code, full-stack video guides, and production architecture."}
              </p>
            </div>
          </div>

          <a
            href={customSponsor?.link || customSponsor?.targetUrl || "/blogs"}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-sk-primary px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-sk-primary-hover transition active:scale-[0.98]"
          >
            <span>{customSponsor?.cta || customSponsor?.ctaText || "Browse Free Code"}</span>
            <ArrowUpRight size={14} />
          </a>
        </div>
      )}
    </div>
  );
}
