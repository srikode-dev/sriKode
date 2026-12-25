import Image from "next/image";
import Link from "next/link";
import { formatDate } from "@/data";
import SaveButton from "@/components/shared/SaveButton";
import NewBadge from "@/components/shared/NewBadge";

/**
 * Post card. On phones it is a compact row (small picture beside the title) unless featured;
 * from the small breakpoint up it is the usual card with the picture on top.
 */
export default function BlogCard({ blog, eager = false, featured = false }) {
  const date = blog.publishedAt || blog.createdAt;
  const row = !featured; // compact row on phones

  return (
    <article
      className={`group relative flex overflow-hidden rounded-xl shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-md sm:flex-col ${
        row ? "flex-row items-center gap-3 p-2.5 sm:gap-0 sm:p-0" : "flex-col"
      }`}
      style={{
        backgroundColor: "var(--sk-bg-card)",
        border: "1px solid var(--sk-border)",
      }}
    >
      {/* Thumbnail */}
      <Link
        href={`/blog/${blog.slug}`}
        className={`relative block overflow-hidden sm:aspect-video sm:w-full sm:rounded-none ${row ? "aspect-4/3 w-28 shrink-0 rounded-lg" : "aspect-video"}`}
      >
        <Image
          src={blog.coverImage || "/placeholder-banner.webp"}
          alt={blog.title}
          loading={eager ? "eager" : undefined}
          fill
          className="object-cover transition-transform duration-500 group-hover:scale-105"
          sizes="(max-width: 640px) 120px, (max-width: 1024px) 50vw, 420px"
        />
        {/* Category Badge */}
        <span
          className={`absolute left-3 top-3 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white shadow ${row ? "hidden sm:block" : ""}`}
          style={{ backgroundColor: "var(--sk-primary)" }}
        >
          {blog.category}
        </span>
      </Link>

      {/* Save (on the picture for cards) */}
      <SaveButton post={blog} variant="overlay" className={`absolute right-3 top-3 ${row ? "hidden sm:flex" : ""}`} />

      {/* Content */}
      <div className={`flex min-w-0 flex-1 flex-col sm:p-5 ${row ? "py-0.5" : "p-4"}`}>
        {row && <span className="mb-0.5 text-[10px] font-bold uppercase tracking-wide text-sk-primary sm:hidden">{blog.category}</span>}
        <Link href={`/blog/${blog.slug}`}>
          <h3 className={`line-clamp-2 font-bold leading-snug text-sk-text transition-colors hover:text-sk-primary sm:text-base ${row ? "text-sm" : "text-base"}`}>
            {blog.title}
          </h3>
        </Link>

        <p className={`mt-2 line-clamp-2 text-sm ${row ? "hidden sm:block" : ""}`} style={{ color: "var(--sk-text-muted)" }}>
          {blog.excerpt}
        </p>

        {/* Meta */}
        <div className={`mt-auto flex items-center gap-2 text-xs sm:pt-4 ${row ? "pt-1.5" : "pt-3"}`} style={{ color: "var(--sk-text-faint)" }}>
          <span>{formatDate(date)}</span>
          {blog.readingTime && (
            <>
              <span>•</span>
              <span>{blog.readingTime}</span>
            </>
          )}
          <NewBadge date={date} />
          {row && <SaveButton post={blog} className="-my-1 ml-auto sm:hidden" />}
        </div>
      </div>
    </article>
  );
}
