import { getAllBlogs, getCmsConfig } from "@/lib/api";
import BlogsClient from "./BlogsClient";

/**
 * All posts. Loaded on the server so search engines and the AdSense crawler get
 * the full list of posts in the page itself; search and filters then work in the browser.
 */
export default async function BlogsPage() {
  const [blogsRes, cmsRes] = await Promise.allSettled([getAllBlogs(), getCmsConfig()]);
  const blogs = blogsRes.status === "fulfilled" ? blogsRes.value?.blogs || [] : [];
  const cms = cmsRes.status === "fulfilled" ? cmsRes.value : null;

  return <BlogsClient initialBlogs={blogs} initialCms={cms} />;
}
