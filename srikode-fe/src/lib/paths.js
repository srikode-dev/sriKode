/**
 * Learning paths: every category with at least MIN_POSTS posts becomes a path,
 * read in the order the posts were published (oldest first), so each one builds on the last.
 */
const MIN_POSTS = 3;

export const categorySlug = (name = "") => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const when = (b) => new Date(b.publishedAt || b.createdAt || 0).getTime();

export function buildPaths(blogs = [], max = 6) {
  const groups = {};
  for (const b of blogs) {
    if (!b?.category || !b.slug) continue;
    (groups[b.category] ||= []).push(b);
  }
  return Object.entries(groups)
    .filter(([, posts]) => posts.length >= MIN_POSTS)
    .map(([category, posts]) => ({
      category,
      slug: categorySlug(category),
      posts: [...posts]
        .sort((a, b) => when(a) - when(b))
        .map((p) => ({ slug: p.slug, title: p.title, coverImage: p.coverImage || "", readingTime: p.readingTime || "" })),
    }))
    .sort((a, b) => b.posts.length - a.posts.length)
    .slice(0, max);
}

/** The path a post belongs to, or null. */
export function pathFor(blog, blogs = []) {
  if (!blog?.category) return null;
  return buildPaths(blogs, 50).find((p) => p.category === blog.category && p.posts.some((x) => x.slug === blog.slug)) || null;
}
