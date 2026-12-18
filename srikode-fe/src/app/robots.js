export default function robots() {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: "/admin",
    },
    sitemap: "https://srikode.srikantsahu.in/sitemap.xml",
  };
}
