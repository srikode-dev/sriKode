import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import {
  Calendar, Clock, ArrowLeft, ArrowRight, Tag, User,
  Eye, ChevronRight, ExternalLink, Code2, Play, Sparkles
} from "lucide-react";
import { formatDate } from "@/data";
import { getAllBlogs, getBlogBySlug, getCmsConfig, adsenseFrom, authorFor } from "@/lib/api";
import { adSpot, wordCount, LONG_POST_WORDS } from "@/lib/ads";
import AdSpot from "@/components/shared/AdSpot";
import Container from "@/components/shared/Container";
import FitImage from "@/components/shared/FitImage";
import Sidebar from "@/components/home/sidebar/Sidebar";
import TableOfContents from "@/components/blog/TableOfContents";
import ArticleContent from "@/components/blog/ArticleContent";
import CommentSection from "@/components/blog/CommentSection";
import ReadingProgressBar from "@/components/blog/ReadingProgressBar";
import ScrollToTop from "@/components/blog/ScrollToTop";
import BlogFaq from "@/components/blog/BlogFaq";
import SocialShare from "@/components/blog/SocialShare";
import AuthorBio from "@/components/blog/AuthorBio";
import AdBanner from "@/components/shared/AdBanner";
import SaveButton from "@/components/shared/SaveButton";
import ReadingTracker from "@/components/blog/ReadingTracker";
import HelpfulVote from "@/components/blog/HelpfulVote";
import PathNav from "@/components/blog/PathNav";
import { pathFor } from "@/lib/paths";
import { SITE_URL } from "@/lib/site";
import { parseYouTube } from "@/lib/youtube";
import YouTubePlayer from "@/components/shared/YouTubePlayer";

export async function generateStaticParams() {
  try {
    const res = await getAllBlogs();
    return res.blogs?.map((b) => ({ slug: b.slug })) || [];
  } catch (error) {
    console.error("Error generating static params for blogs: ", error);
    return [];
  }
}

export async function generateMetadata({ params, searchParams }) {
  const { slug } = await params;
  const preview = (searchParams ? await searchParams : {})?.preview;
  // Draft previews must never be indexed
  if (preview) return { title: "Preview", robots: { index: false, follow: false } };
  try {
    const res = await getBlogBySlug(slug);
    const blog = res.blog;
    if (!blog) return {};
    const authorName = authorFor(blog, await getCmsConfig()).name || "SriKode";
    return {
      title: blog.title,
      description: blog.excerpt,
      authors: [{ name: authorName }],
      alternates: {
        canonical: `/blog/${slug}`,
      },
      // og:type "article" + dates/author help browser reader views (Chrome Reading mode) detect the post
      openGraph: {
        type: "article",
        title: blog.title,
        description: blog.excerpt,
        publishedTime: blog.createdAt,
        modifiedTime: blog.updatedAt || blog.createdAt,
        authors: [authorName],
        section: blog.category,
        tags: blog.tags,
        images: [{ url: blog.coverImage || "/placeholder-banner.webp" }],
      },
    };
  } catch {
    return {};
  }
}

export default async function BlogDetailPage({ params, searchParams }) {
  const { slug } = await params;
  const search = searchParams ? await searchParams : {};
  // Signed preview token from the admin (the API checks it); empty for normal visits
  const isPreview = typeof search?.preview === "string" && /^\d+\.[\w-]+$/.test(search.preview) ? search.preview : "";

  let blog = null;
  let prevBlog = null;
  let nextBlog = null;
  let dbBlogs = [];

  let clientHeaders = {};
  try {
    const headerList = await headers();
    clientHeaders = {
      "x-client-country": headerList.get("x-vercel-ip-country") || headerList.get("cf-ipcountry") || "",
      "x-client-city": headerList.get("x-vercel-ip-city") || headerList.get("cf-ipcity") || "",
      "x-timezone": headerList.get("x-timezone") || "",
      "x-forwarded-for": headerList.get("x-forwarded-for") || "",
    };
  } catch {
    // Static generation context fallback
  }

  let cmsConfig = null;
  try {
    const res = await getBlogBySlug(slug, isPreview, clientHeaders);
    blog = res.blog;

    const listRes = await getAllBlogs();
    dbBlogs = listRes.blogs || [];

    const currentIndex = dbBlogs.findIndex((b) => b.slug === slug);
    prevBlog = currentIndex > 0 ? dbBlogs[currentIndex - 1] : null;
    nextBlog = currentIndex < dbBlogs.length - 1 ? dbBlogs[currentIndex + 1] : null;

    cmsConfig = await getCmsConfig();
  } catch (error) {
    if (error?.status !== 404) console.error("Failed to load blog page dynamically: ", error);
  }

  if (!blog) notFound();

  // Active custom sponsors from CMS
  const sponsors = cmsConfig?.sponsors || [];
  const mapSponsor = (s) => s ? {
    title: s.title,
    desc: s.description,
    badge: s.badge,
    cta: s.ctaText,
    link: s.targetUrl
  } : null;

  const ads = adsenseFrom(cmsConfig);
  const adUnit = (key) => (ads.enabled && ads.slots[key] ? { adClient: ads.client, adSlot: ads.slots[key] } : { adClient: null });
  const author = authorFor(blog, cmsConfig);
  const headerSponsor = mapSponsor(sponsors.find(s => s.isActive && (s.slot === 'header' || s.slot === 'all')));
  const showHeaderSponsor = blog.adsEnabled !== false && Boolean(headerSponsor);
  const postVideo = parseYouTube(blog.videoUrl);
  const inArticleSponsor = mapSponsor(sponsors.find(s => s.isActive && (s.slot === 'inArticle' || s.slot === 'all')));
  const preCommentsSponsor = mapSponsor(sponsors.find(s => s.isActive && (s.slot === 'footer' || s.slot === 'all')));
  const sidebarSponsor = mapSponsor(sponsors.find(s => s.isActive && (s.slot === 'sidebar' || s.slot === 'all')));
  // Newer spots: only when set up in the admin, and never on posts with ads switched off
  const postAds = blog.adsEnabled !== false;
  const midSpot = postAds && wordCount(blog.content) >= LONG_POST_WORDS ? adSpot(cmsConfig, "midArticle") : null;
  const endSpot = postAds ? adSpot(cmsConfig, "endOfPost") : null;
  const stickySpot = postAds ? adSpot(cmsConfig, "sidebarSticky") : null;

  // Related posts: the ones picked in the admin first, then the closest matches
  // (same category, shared tags, newest first), so every post links to 3 others.
  const relatedBlogs = pickRelated(blog, dbBlogs, 3);
  // The learning path this post belongs to (its category, read in publishing order)
  const path = pathFor(blog, dbBlogs);
  const savable = { slug: blog.slug, title: blog.title, coverImage: blog.coverImage || "", category: blog.category || "", readingTime: blog.readingTime || "" };

  // Dynamically generate table of contents items from headings inside the article content
  const tocItems = blog.content
    ? blog.content
        .filter((block) => block.type === "heading")
        .map((block) => ({
          id: block.text.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
          title: block.text,
        }))
    : [];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": blog.title,
    "description": blog.excerpt,
    "image": blog.coverImage || `${SITE_URL}/placeholder-banner.webp`,
    "datePublished": blog.createdAt,
    "dateModified": blog.updatedAt || blog.createdAt,
    "author": {
      "@type": "Person",
      "name": author.name || "SriKode Team",
      "url": `${SITE_URL}/about`,
      ...(Object.values(author.links || {}).filter(Boolean).length ? { "sameAs": Object.values(author.links).filter(Boolean) } : {})
    },
    "publisher": {
      "@type": "Organization",
      "name": "SriKode",
      "logo": {
        "@type": "ImageObject",
        "url": `${SITE_URL}/favicon.ico`
      }
    },
    "mainEntityOfPage": {
      "@type": "WebPage",
      "@id": `${SITE_URL}/blog/${blog.slug}`
    }
  };

  return (
    <>
      {/* ── Reading Progress Bar fixed at top ── */}
      <ReadingProgressBar />
      <ReadingTracker post={savable} />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />

      {/* Semantic article wrapper: Chrome Reading mode keeps the <article> and drops
          the <nav>/<aside>/<footer> parts (ads, share bars, sidebar, related, comments) */}
      <article>
      {/* ── Breadcrumb & Title Area ── */}
      <header className="pt-3 pb-5 border-b border-sk-border sm:pt-4 sm:pb-8">
        <Container>
          {/* Breadcrumbs */}
          <nav aria-label="Breadcrumb" className="mb-3 flex sm:mb-6 items-center gap-2 text-xs text-sk-text-faint font-medium">
            <Link href="/" className="hover:text-sk-primary transition-colors">Home</Link>
            <ChevronRight size={12} />
            <Link href="/blogs" className="hover:text-sk-primary transition-colors">Blogs</Link>
            <ChevronRight size={12} />
            <span className="text-sk-text-muted line-clamp-1 max-w-[200px] sm:max-w-xs">{blog.title}</span>
          </nav>

          <div className={`grid grid-cols-1 gap-6 items-center ${showHeaderSponsor ? "lg:grid-cols-[1fr_300px]" : ""}`}>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="inline-block rounded-full bg-sk-primary-light px-3 py-1 text-[11px] font-black uppercase tracking-wider text-sk-primary-text border border-sk-primary/20">
                  {blog.category}
                </span>
                {blog.difficulty && (
                  <span className="inline-block rounded-full bg-sk-bg-subtle border border-sk-border px-3 py-1 text-[11px] font-bold text-sk-text-muted">
                    {blog.difficulty}
                  </span>
                )}
                {isPreview && (
                  <span className="inline-block rounded-full bg-amber-500/10 border border-amber-500/30 px-3 py-1 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    Draft Preview Mode
                  </span>
                )}
              </div>

              <h1 className="mt-2.5 text-[1.75rem] font-black leading-tight tracking-tight text-sk-text sm:mt-3 sm:text-4xl md:text-5xl">
                {blog.title}
              </h1>
            </div>

            {/* Top-right sponsor: only when one is set up in the admin */}
            {showHeaderSponsor && (
              <aside className="hidden lg:block">
                <AdBanner slot="header" customSponsor={headerSponsor} />
              </aside>
            )}
          </div>
        </Container>
      </header>

      {/* ── Body ── */}
      <div className="pt-4 pb-8 sm:py-10">
        <Container>
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_300px]">

            {/* ── Left: Article ── */}
            <div className="min-w-0">
              {/* Author / Meta Bar */}
              <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-sk-border pb-4 text-xs text-sk-text-muted sm:mb-6 sm:gap-x-5 sm:gap-y-3 sm:pb-6 sm:text-sm">
                <div className="flex items-center gap-2">
                  <User size={14} className="text-sk-text-faint" />
                  <span className="font-semibold text-sk-text">{author.name || "SriKode"}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar size={14} className="text-sk-text-faint" />
                  <time dateTime={blog.createdAt}>{formatDate(blog.createdAt)}</time>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock size={14} className="text-sk-text-faint" />
                  {blog.readingTime}
                </div>
                <div className="flex items-center gap-1.5">
                  <Eye size={14} className="text-sk-text-faint" />
                  {(blog.viewCount || 0).toLocaleString()} views
                </div>
              </div>

              {/* Cover Image Card */}
              <figure className="w-full overflow-hidden rounded-xl bg-sk-bg-subtle shadow-xs border border-sk-border mb-5 sm:mb-8 sm:rounded-2xl">
                {/* Natural aspect ratio so the uploaded cover is never cropped */}
                <Image
                  src={blog.coverImage || "/placeholder-banner.webp"}
                  alt={blog.title}
                  width={1200}
                  height={800}
                  priority
                  className="block h-auto w-full"
                  style={{ width: "100%", height: "auto" }}
                  sizes="(max-width: 1024px) 100vw, 800px"
                />
              </figure>

              {/* Excerpt lead */}
              <p className="mb-5 text-base leading-relaxed text-sk-text-muted border-l-4 border-sk-primary pl-4 italic sm:mb-8 sm:pl-5 sm:text-lg">
                {blog.excerpt}
              </p>

              {/* Top Social Share Bar */}
              <aside aria-label="Share this post" className="mb-6 flex flex-wrap items-center gap-2 sm:mb-8 sm:gap-3">
                <SocialShare title={blog.title} slug={blog.slug} />
                <SaveButton post={savable} variant="pill" />
              </aside>

              {/* Table of Contents (mobile) */}
              {tocItems.length > 0 && (
                <nav aria-label="Table of contents" className="mb-6 lg:hidden sm:mb-8">
                  <TableOfContents items={tocItems} />
                </nav>
              )}

              {/* Article body */}
              <ArticleContent
                content={blog.content}
                toc={tocItems}
                midAd={midSpot && <AdSpot spot={midSpot} />}
              />

              {/* Mid-Article In-Content Ad Banner Slot */}
              {blog.adsEnabled !== false && (
                <aside aria-label="Sponsored">
                  <AdBanner slot="in-article" customSponsor={inArticleSponsor} {...adUnit("inArticle")} />
                </aside>
              )}

              {/* The post's YouTube video (Shorts play in a tall player) */}
              {postVideo && (
                <section className="mt-12 space-y-4">
                  <h3 className="text-lg font-extrabold text-sk-text flex items-center gap-2">
                    <Play className="text-red-500" size={20} fill="currentColor" />
                    {postVideo.isShort ? "Watch the short video" : "Video walkthrough"}
                  </h3>
                  <YouTubePlayer id={postVideo.id} isShort={postVideo.isShort} title={`Video: ${blog.title}`} />
                  <p className="text-center text-xs text-sk-text-faint">
                    <a href={postVideo.watch} target="_blank" rel="noopener noreferrer" className="font-semibold text-sk-primary hover:underline">
                      Watch on YouTube
                    </a>
                  </p>
                </section>
              )}

              {/* Action buttons (Live Demo & Source Code) */}
              {(blog.liveUrl || blog.demoUrl || blog.githubUrl || blog.sourceCodeUrl) && (
                <div className="mt-12 flex flex-col sm:flex-row items-center justify-center gap-4 rounded-2xl border border-sk-border bg-sk-bg-subtle p-6 select-none">
                  {(blog.liveUrl || blog.demoUrl) && (
                    <a
                      href={blog.liveUrl || blog.demoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-sk-primary px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-sk-primary-hover hover:shadow active:scale-[0.98]"
                    >
                      <ExternalLink size={16} />
                      Live Demo
                    </a>
                  )}
                  {(blog.githubUrl || blog.sourceCodeUrl) && (
                    <a
                      href={blog.githubUrl || blog.sourceCodeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-sk-border bg-sk-bg-card px-6 py-3 text-sm font-semibold text-sk-text-muted shadow-xs transition hover:bg-sk-primary-light hover:text-sk-primary active:scale-[0.98]"
                    >
                      <Code2 size={16} />
                      Source Code
                    </a>
                  )}
                </div>
              )}

              {/* Tags */}
              {blog.tags?.length > 0 && (
                <div className="mt-10 flex flex-wrap items-center gap-2 border-t border-sk-border pt-6">
                  <Tag size={14} className="text-sk-text-faint" />
                  {blog.tags.map((tag) => (
                    <Link
                      key={tag}
                      href={`/blogs?search=${tag}`}
                      className="rounded-full border border-sk-border bg-sk-bg-card px-3 py-1 text-xs text-sk-text-muted transition-colors duration-200 hover:border-sk-primary hover:bg-sk-primary-light hover:text-sk-primary"
                    >
                      #{tag}
                    </Link>
                  ))}
                </div>
              )}

              {/* ── Frequently Asked Questions (FAQ) Accordion ── */}
              {blog.faq && blog.faq.length > 0 && (
                <BlogFaq items={blog.faq} />
              )}

              {/* Everything below is post chrome, not article text */}
              {/* End of the post text (reading progress is measured up to here) */}
              <div id="sk-article-end" aria-hidden="true" />

              <footer>
              {/* ── Was this helpful? ── */}
              <HelpfulVote slug={blog.slug} />

              {/* ── End-of-post ad (readers who got this far) ── */}
              <AdSpot spot={endSpot} />

              {/* ── Learning path this post is part of ── */}
              {path && <PathNav path={path} slug={blog.slug} />}

              {/* ── Author Bio Box ── */}
              <AuthorBio author={author} />

              {/* Bottom Social Share Bar */}
              <aside aria-label="Share this post" className="my-6 sm:my-8">
                <SocialShare title={blog.title} slug={blog.slug} />
              </aside>

              {/* Prev / Next navigation */}
              <nav aria-label="More posts" className="mt-6 grid grid-cols-2 gap-2 border-t border-sk-border pt-6 sm:mt-10 sm:gap-4 sm:pt-8">
                {prevBlog ? (
                  <Link
                    href={`/blog/${prevBlog.slug}`}
                    className="group flex items-center gap-3 rounded-xl border border-sk-border bg-sk-bg-card p-3 transition hover:border-sk-primary hover:bg-sk-primary-light/30 sm:p-4"
                  >
                    <ArrowLeft size={18} className="hidden shrink-0 sm:block text-sk-text-faint transition-colors group-hover:text-sk-primary" />
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-widest text-sk-text-faint">Previous</p>
                      <p className="line-clamp-2 text-xs font-bold sm:line-clamp-1 sm:text-sm text-sk-text group-hover:text-sk-primary">
                        {prevBlog.title}
                      </p>
                    </div>
                  </Link>
                ) : <div />}

                {nextBlog && (
                  <Link
                    href={`/blog/${nextBlog.slug}`}
                    className="group col-start-2 flex items-center justify-end gap-3 rounded-xl border border-sk-border bg-sk-bg-card p-3 text-right transition hover:border-sk-primary hover:bg-sk-primary-light/30 sm:p-4"
                  >
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-widest text-sk-text-faint">Next</p>
                      <p className="line-clamp-2 text-xs font-bold sm:line-clamp-1 sm:text-sm text-sk-text group-hover:text-sk-primary">
                        {nextBlog.title}
                      </p>
                    </div>
                    <ArrowRight size={18} className="hidden shrink-0 sm:block text-sk-text-faint transition-colors group-hover:text-sk-primary" />
                  </Link>
                )}
              </nav>

              {/* Pre-Comments / Wide Leaderboard Ad Slot */}
              {blog.adsEnabled !== false && (
                <aside aria-label="Sponsored">
                  <AdBanner slot="pre-comments" customSponsor={preCommentsSponsor} {...adUnit("preComments")} />
                </aside>
              )}

              {/* Related Posts */}
              {relatedBlogs.length > 0 && (
                <aside aria-label="Related posts" className="mt-8 border-t border-sk-border pt-6 sm:mt-12 sm:pt-10">
                  <div className="mb-3 flex items-center gap-3 sm:mb-5">
                    <span className="h-4 w-1 rounded-full bg-sk-primary" />
                    <h2 className="text-base font-bold sm:text-lg uppercase tracking-widest text-sk-text">Related Posts</h2>
                  </div>
                  {/* Phones: compact rows (picture beside the title); larger screens: three cards */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-4">
                    {relatedBlogs.map((rb) => (
                      <Link key={rb._id || rb.id} href={`/blog/${rb.slug}`} className="group flex gap-3 overflow-hidden rounded-xl border border-sk-border bg-sk-bg-card p-2 shadow-sm transition hover:-translate-y-1 hover:shadow-md sm:block sm:p-0">
                        <div className="relative aspect-video w-28 shrink-0 self-center overflow-hidden rounded-lg sm:w-auto sm:rounded-none">
                          <FitImage src={rb.coverImage || "/placeholder-banner.webp"} alt={rb.title} className="transition-transform duration-500 group-hover:scale-105" sizes="300px" />
                        </div>
                        <div className="min-w-0 py-0.5 sm:p-3">
                          <span className="text-[10px] font-semibold uppercase text-sk-primary">{rb.category}</span>
                          <p className="mt-1 line-clamp-2 text-sm font-bold text-sk-text group-hover:text-sk-primary">{rb.title}</p>
                          <p className="mt-1 text-[11px] text-sk-text-faint">{formatDate(rb.createdAt)}</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </aside>
              )}

              {/* Comment Section */}
              <section aria-label="Comments">
                <CommentSection blogId={blog._id || blog.id} slug={blog.slug} />
              </section>
              </footer>
            </div>

            {/* ── Right: Sticky Sidebar ── */}
            <aside className="hidden lg:sticky lg:top-20 lg:block lg:self-start">
              {/* Table of Contents (desktop) */}
              {tocItems.length > 0 && (
                <div className="mb-6 hidden lg:block">
                  <TableOfContents items={tocItems} />
                </div>
              )}
              {/* Sits under the contents list, which stays in view while reading (desktop only) */}
              <AdSpot spot={stickySpot} variant="box" className="mb-6 hidden lg:block" />
              <Sidebar blogs={dbBlogs} sponsor={sidebarSponsor} ad={adUnit("sidebar")} />
            </aside>
          </div>
        </Container>
      </div>
      </article>

      {/* ── Floating Scroll To Top Button ── */}
      <ScrollToTop />
    </>
  );
}

/** Picked related posts first, then other posts ranked by same category and shared tags. */
function pickRelated(blog, all, count) {
  const picked = (blog.relatedPosts || []).filter((p) => p && p.slug && p.slug !== blog.slug);
  const taken = new Set([blog.slug, ...picked.map((p) => p.slug)]);
  const tags = new Set((blog.tags || []).map((t) => String(t).toLowerCase()));
  const ranked = (all || [])
    .filter((p) => p && p.slug && !taken.has(p.slug))
    .map((p) => ({
      p,
      score: (p.category && p.category === blog.category ? 3 : 0) + (p.tags || []).filter((t) => tags.has(String(t).toLowerCase())).length * 2,
      time: new Date(p.createdAt || 0).getTime()
    }))
    .sort((a, b) => b.score - a.score || b.time - a.time)
    .map((x) => x.p);
  return [...picked, ...ranked].slice(0, count);
}
