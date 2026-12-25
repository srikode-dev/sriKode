"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Mail } from "lucide-react";
import BlogCard from "./BlogCard";
import Pagination from "@/components/shared/Pagination";
import FooterSubscribe from "@/components/layout/FooterSubscribe";
import { categorySlug } from "@/lib/paths";
import ChipScroller from "@/components/shared/ChipScroller";
import AdSpot from "@/components/shared/AdSpot";

const POSTS_PER_PAGE = 8;

/** Email signup shown between posts on phones (most readers never reach the bottom of the page). */
function InlineNewsletter({ data }) {
  return (
    <div className="rounded-xl border border-sk-primary/30 bg-sk-primary-light/40 p-4 sm:hidden">
      <p className="flex items-center gap-2 text-sm font-bold text-sk-text">
        <Mail size={16} className="text-sk-primary" /> {data?.heading || "Never miss a tutorial"}
      </p>
      <p className="mt-1 mb-3 text-xs text-sk-text-muted">New posts in your inbox. No spam, unsubscribe anytime.</p>
      <FooterSubscribe />
    </div>
  );
}

/**
 * Recent posts with category chips. skip: slugs already shown in the hero (not repeated under "All").
 * Phones get compact rows after the first post; larger screens keep the two-column cards.
 */
export default function BlogGrid({ blogs = [], skip = [], newsletter, feedAd = null }) {
  const [currentPage, setCurrentPage] = useState(1);
  const [category, setCategory] = useState("all");

  const chips = useMemo(() => {
    const counts = {};
    blogs.forEach((b) => b.category && (counts[b.category] = (counts[b.category] || 0) + 1));
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }));
  }, [blogs]);

  const list = useMemo(() => {
    if (category !== "all") return blogs.filter((b) => b.category === category);
    const rest = blogs.filter((b) => !skip.includes(b.slug));
    return rest.length ? rest : blogs;
  }, [blogs, skip, category]);

  const totalPages = Math.ceil(list.length / POSTS_PER_PAGE);
  const paginated = list.slice((currentPage - 1) * POSTS_PER_PAGE, currentPage * POSTS_PER_PAGE);

  const scrollUp = () => document.getElementById("recent-posts-grid")?.scrollIntoView({ behavior: "smooth", block: "start" });

  const goTo = (page) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
    scrollUp();
  };

  const pick = (name) => {
    setCategory(name);
    setCurrentPage(1);
  };

  const chip = (active) =>
    `shrink-0 snap-start rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
      active ? "border-sk-primary bg-sk-primary text-white shadow-sm" : "border-sk-border-strong text-sk-text-muted hover:border-sk-primary hover:text-sk-primary"
    }`;

  return (
    <div id="recent-posts-grid" className="min-w-0 scroll-mt-20">
      {/* Section heading */}
      <div className="mb-4 flex items-center gap-3">
        <span className="h-5 w-1 rounded-full bg-sk-primary" />
        <h2 className="text-lg font-bold uppercase tracking-widest text-sk-text">Recent Posts</h2>
      </div>

      {/* Category chips: always one row, scrolls sideways however many categories there are */}
      {chips.length > 1 && (
        <ChipScroller label="Filter by category" activeKey={category} className="mb-5">
          <button type="button" className={chip(category === "all")} aria-pressed={category === "all"} onClick={() => pick("all")}>
            All
          </button>
          {chips.map((c) => (
            <button key={c.name} type="button" className={chip(category === c.name)} aria-pressed={category === c.name} onClick={() => pick(c.name)}>
              {c.name} <span className={category === c.name ? "text-white/70" : "text-sk-text-faint"}>{c.count}</span>
            </button>
          ))}
        </ChipScroller>
      )}

      {/* Posts */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-6">
        {paginated.map((blog, i) => (
          <Fragment key={blog._id || blog.slug}>
            <BlogCard blog={blog} featured={i === 0} />
            {i === 2 && currentPage === 1 && <InlineNewsletter data={newsletter} />}
            {/* One sponsored card per page, after the 6th post (the email signup sits after the 3rd) */}
            {paginated.length >= 3 && i === Math.min(5, paginated.length - 1) && <AdSpot spot={feedAd} variant="card" />}
          </Fragment>
        ))}
      </div>

      {category !== "all" && (
        <Link
          href={`/category/${categorySlug(category)}`}
          className="mt-6 flex items-center justify-center gap-1.5 rounded-lg border border-sk-border py-2.5 text-xs font-semibold text-sk-text transition hover:border-sk-primary hover:text-sk-primary"
        >
          See all {category} posts <ArrowRight size={13} />
        </Link>
      )}

      <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={goTo} className="mt-8 sm:mt-10" />
    </div>
  );
}
