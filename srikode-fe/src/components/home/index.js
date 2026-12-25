import Container from "@/components/shared/Container";
import { Hero } from "./hero";
import BlogGrid from "./blog/BlogGrid";
import Sidebar from "./sidebar/Sidebar";
import LatestVideos from "./LatestVideos";
import NewsletterCTA from "./NewsletterCTA";
import ContinueReading from "./ContinueReading";
import LearningPaths from "./LearningPaths";
import { adsenseFrom } from "@/lib/api";
import { adSpot } from "@/lib/ads";
import { buildPaths } from "@/lib/paths";

const HERO_COUNT = 4;

// Only what the cards need, so sending every post to the page stays light
const lite = (b) => ({
  _id: b._id,
  slug: b.slug,
  title: b.title,
  excerpt: b.excerpt,
  category: b.category,
  coverImage: b.coverImage,
  readingTime: b.readingTime,
  publishedAt: b.publishedAt,
  createdAt: b.createdAt,
  viewCount: b.viewCount,
  isFeatured: b.isFeatured,
});

export default function HomeSection({ blogs: allBlogs = [], videos = [], cmsConfig = null }) {
  const blogs = allBlogs.map(lite);
  const sponsors = cmsConfig?.sponsors || [];
  const sidebarSponsor = sponsors.find(s => s.isActive && (s.slot === 'sidebar' || s.slot === 'all'));
  const ads = adsenseFrom(cmsConfig);
  const sidebarAd = ads.enabled && ads.slots.sidebar ? { adClient: ads.client, adSlot: ads.slots.sidebar } : { adClient: null };

  const heroBlogs = blogs.slice(0, HERO_COUNT);
  const paths = buildPaths(blogs);
  const youtube = (cmsConfig?.socialCard?.links || []).find((l) => /youtu/i.test(`${l.platform} ${l.href}`))?.href;

  return (
    <>
      {/* ── Pick up where you left off (only for readers part-way through a post) ── */}
      <ContinueReading />

      {/* ── Hero ── */}
      <Hero blogs={heroBlogs} stats={cmsConfig?.stats} />

      {/* ── Blog Grid + Sidebar ── */}
      <section className="pt-4 pb-8 sm:py-12">
        <Container>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px] lg:gap-10">
            {/* Main — Recent Posts (the hero's posts aren't repeated) */}
            <BlogGrid blogs={blogs} skip={heroBlogs.map((b) => b.slug)} newsletter={cmsConfig?.newsletter} feedAd={adSpot(cmsConfig, "feed")} />

            {/* Right — Sticky Sidebar */}
            <div className="lg:sticky lg:top-20 lg:self-start">
              <Sidebar blogs={blogs} socialCard={cmsConfig?.socialCard} sponsor={sidebarSponsor} ad={sidebarAd} />
            </div>
          </div>
        </Container>
      </section>

      {/* ── Learning paths ── */}
      <LearningPaths paths={paths} />

      {/* ── Latest Videos ── */}
      <LatestVideos videos={videos} channelUrl={youtube} />

      {/* ── Newsletter CTA ── */}
      <NewsletterCTA data={cmsConfig?.newsletter} />
    </>
  );
}
