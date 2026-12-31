// Draft previews from the admin. proxy.js sends /blog/SLUG?preview=TOKEN here, so the address in the
// browser stays the same. Unlike the normal post page (built ahead of time), this one is rendered on
// every visit, because a draft must always show its latest saved version. The API checks the token.
export const dynamic = "force-dynamic";

export { default, generateMetadata } from "../../../blog/[slug]/page";
