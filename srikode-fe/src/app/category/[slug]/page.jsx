import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { formatDate } from "@/data";
import { Fragment } from "react";
import { getBlogs, getCmsConfig, adsenseFrom } from "@/lib/api";
import { adSpot } from "@/lib/ads";
import AdSpot from "@/components/shared/AdSpot";
import Container from "@/components/shared/Container";
import Sidebar from "@/components/home/sidebar/Sidebar";
import BlogCard from "@/components/home/blog/BlogCard";
import ChipScroller from "@/components/shared/ChipScroller";

// Dynamic revalidation settings
export const revalidate = 60; // 60 seconds

// Build categories dynamically from listing response
function buildCategories(blogs) {
  const map = {};
  blogs.forEach((b) => {
    if (!b.category) return;
    if (!map[b.category]) {
      map[b.category] = {
        name: b.category,
        slug: b.category.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        count: 0,
      };
    }
    map[b.category].count++;
  });
  return Object.values(map).sort((a, b) => b.count - a.count);
}

export async function generateStaticParams() {
  try {
    const res = await getBlogs({ limit: 100 });
    const categories = buildCategories(res.blogs || []);
    return categories.map((cat) => ({ slug: cat.slug }));
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  try {
    const res = await getBlogs({ limit: 100 });
    const categories = buildCategories(res.blogs || []);
    const cat = categories.find((c) => c.slug === slug);
    if (!cat) return {};
    return {
      title: `${cat.name} Tutorials`,
      description: `Browse all ${cat.name} tutorials and articles on SriKode.`,
      alternates: {
        canonical: `/category/${slug}`,
      },
    };
  } catch {
    return {};
  }
}

export default async function CategoryPage({ params }) {
  const { slug } = await params;
  
  let dbBlogs = [];
  let feedAd = null;
  let sidebarSponsor = null;
  let sidebarAd = { adClient: null };
  try {
    const [res, cms] = await Promise.all([getBlogs({ limit: 100 }), getCmsConfig().catch(() => null)]);
    dbBlogs = res.blogs || [];
    feedAd = adSpot(cms, "feed");
    // Same sidebar ad as the home page
    sidebarSponsor = (cms?.sponsors || []).find((s) => s.isActive && (s.slot === "sidebar" || s.slot === "all")) || null;
    const ads = adsenseFrom(cms);
    if (ads.enabled && ads.slots.sidebar) sidebarAd = { adClient: ads.client, adSlot: ads.slots.sidebar };
  } catch (error) {
    console.error("Failed to load category page logs in SSR: ", error);
  }

  const categories = buildCategories(dbBlogs);
  const cat = categories.find((c) => c.slug === slug);
  if (!cat) notFound();

  const categoryBlogs = dbBlogs.filter(
    (b) => b.category?.toLowerCase().replace(/[^a-z0-9]+/g, "-") === slug
  );

  return (
    <div className="pt-4 pb-10 sm:py-10">
      <Container>
        {/* Breadcrumb */}
        <nav className="mb-3 flex items-center gap-2 text-xs text-sk-text-faint sm:mb-6">
          <Link href="/" className="hover:text-sk-primary">Home</Link>
          <ChevronRight size={12} />
          <Link href="/blogs" className="hover:text-sk-primary">Blogs</Link>
          <ChevronRight size={12} />
          <span className="font-semibold text-sk-text-muted">{cat.name}</span>
        </nav>

        {/* Page Header */}
        <div className="mb-4 sm:mb-8">
          <span className="mb-2 inline-block rounded-full bg-sk-primary-light px-4 py-1 text-xs font-semibold uppercase tracking-widest text-sk-primary-text">
            Category
          </span>
          <h1 className="text-2xl font-extrabold text-sk-text sm:text-3xl md:text-4xl">{cat.name}</h1>
          <p className="mt-1 text-sm text-sk-text-muted sm:mt-2 sm:text-base">
            {categoryBlogs.length} article{categoryBlogs.length !== 1 ? "s" : ""} in {cat.name}
          </p>
        </div>

        {/* Category pills */}
        <ChipScroller label="Categories" activeKey={slug} className="mb-4 sm:mb-8">
          {categories.map((c) => (
            <Link
              key={c.slug}
              href={`/category/${c.slug}`}
              aria-current={c.slug === slug ? "page" : undefined}
              className={`shrink-0 snap-start rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                c.slug === slug
                  ? "bg-sk-primary text-white shadow"
                  : "border border-sk-border-strong bg-sk-bg-card text-sk-text-muted hover:border-sk-primary hover:text-sk-primary"
              }`}
            >
              {c.name}
              <span className="ml-1.5 opacity-70">({c.count})</span>
            </Link>
          ))}
        </ChipScroller>

        {/* Main layout */}
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_300px]">
          {/* Blog grid */}
          <div>
            {categoryBlogs.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-6">
                {categoryBlogs.map((blog, i) => (
                  <Fragment key={blog._id || blog.id}>
                    <BlogCard blog={blog} featured={i === 0} />
                    {/* One sponsored card, after the 4th post */}
                    {categoryBlogs.length >= 3 && i === Math.min(3, categoryBlogs.length - 1) && <AdSpot spot={feedAd} variant="card" />}
                  </Fragment>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-sk-border py-20 text-center">
                <span className="text-4xl">📂</span>
                <p className="mt-4 font-semibold text-sk-text">No posts in this category yet</p>
                <Link href="/blogs" className="mt-4 rounded-full bg-sk-primary px-5 py-2 text-sm font-semibold text-white hover:bg-sk-primary-hover">
                  Browse All Posts
                </Link>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="hidden lg:sticky lg:top-20 lg:block lg:self-start">
            <Sidebar blogs={dbBlogs} sponsor={sidebarSponsor} ad={sidebarAd} />
          </div>
        </div>
      </Container>
    </div>
  );
}
