import Container from "@/components/shared/Container";
import { Hero } from "./hero";
import BlogGrid from "./blog/BlogGrid";
import Sidebar from "./sidebar/Sidebar";
import LatestVideos from "./LatestVideos";
import NewsletterCTA from "./NewsletterCTA";
import { adsenseFrom } from "@/lib/api";

export default function HomeSection({ blogs = [], videos = [], cmsConfig = null }) {
  const sponsors = cmsConfig?.sponsors || [];
  const sidebarSponsor = sponsors.find(s => s.isActive && (s.slot === 'sidebar' || s.slot === 'all'));
  const ads = adsenseFrom(cmsConfig);
  const sidebarAd = ads.enabled && ads.slots.sidebar ? { adClient: ads.client, adSlot: ads.slots.sidebar } : { adClient: null };

  return (
    <>
      {/* ── Hero ── */}
      <Hero blogs={blogs} stats={cmsConfig?.stats} />

      {/* ── Blog Grid + Sidebar ── */}
      <section className="py-12">
        <Container>
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_320px]">
            {/* Main — Recent Posts Grid */}
            <BlogGrid blogs={blogs} />

            {/* Right — Sticky Sidebar */}
            <div className="lg:sticky lg:top-20 lg:self-start">
              <Sidebar blogs={blogs} socialCard={cmsConfig?.socialCard} sponsor={sidebarSponsor} ad={sidebarAd} />
            </div>
          </div>
        </Container>
      </section>

      {/* ── Latest Videos ── */}
      <LatestVideos videos={videos} />

      {/* ── Newsletter CTA ── */}
      <NewsletterCTA data={cmsConfig?.newsletter} />
    </>
  );
}