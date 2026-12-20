import Image from "next/image";
import Link from "next/link";
import { formatDate } from "@/data";

export default function BlogCard({ blog, eager = false }) {
  return (
    <article
      className="group flex flex-col overflow-hidden rounded-xl shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
      style={{
        backgroundColor: "var(--sk-bg-card)",
        border: "1px solid var(--sk-border)",
      }}
    >
      {/* Thumbnail */}
      <Link href={`/blog/${blog.slug}`} className="relative block aspect-video overflow-hidden">
        <Image
          src={blog.coverImage || "/placeholder-banner.webp"}
          alt={blog.title}
          loading={eager ? "eager" : undefined}
          fill
          className="object-cover transition-transform duration-500 group-hover:scale-105"
          sizes="(max-width: 768px) 100vw, 50vw"
        />
        {/* Category Badge */}
        <span
          className="absolute left-3 top-3 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white shadow"
          style={{ backgroundColor: "var(--sk-primary)" }}
        >
          {blog.category}
        </span>
      </Link>

      {/* Content */}
      <div className="flex flex-1 flex-col p-5">
        <Link href={`/blog/${blog.slug}`}>
          <h3 className="line-clamp-2 text-base font-bold leading-snug text-sk-text hover:text-sk-primary transition-colors">
            {blog.title}
          </h3>
        </Link>

        <p className="mt-2 line-clamp-2 text-sm" style={{ color: "var(--sk-text-muted)" }}>
          {blog.excerpt}
        </p>

        {/* Meta - Clean typography without bottom icons */}
        <div
          className="mt-auto flex items-center gap-2 pt-4 text-xs"
          style={{ color: "var(--sk-text-faint)" }}
        >
          <span>{formatDate(blog.publishedAt || blog.createdAt)}</span>
          {blog.readingTime && (
            <>
              <span>•</span>
              <span>{blog.readingTime}</span>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

