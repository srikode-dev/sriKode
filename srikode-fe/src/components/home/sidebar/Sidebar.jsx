import SocialStats from "./SocialStats";
import MostPopular from "./MostPopular";
import FeaturedPost from "./FeaturedPost";
import CategoryList from "./CategoryList";
import AdBanner from "@/components/shared/AdBanner";

export default function Sidebar({ blogs = [], socialCard, sponsor, ad = { adClient: null } }) {
  // Find posts marked as featured, or fallback to blogs sorted by likes
  const featuredPosts = (blogs || []).filter((b) => b.isFeatured);
  const fallbackFeatured = [...(blogs || [])].sort((a, b) => (b.likes || 0) - (a.likes || 0));
  const featured = featuredPosts.length > 0 ? featuredPosts : fallbackFeatured;

  return (
    <aside className="flex min-w-0 flex-col gap-4 lg:gap-6">
      <SocialStats data={socialCard} />
      <MostPopular blogs={blogs} />
      <AdBanner slot="sidebar" customSponsor={sponsor} {...ad} />
      {/* On phones these repeat the top of the page and the category chips, so they show from desktop up */}
      <div className="hidden lg:block">
        <FeaturedPost blog={featured} blogs={featuredPosts} />
      </div>
      <div className="hidden lg:block">
        <CategoryList blogs={blogs} />
      </div>
    </aside>
  );
}
