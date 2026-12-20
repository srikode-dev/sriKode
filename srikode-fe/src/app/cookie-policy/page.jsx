import Link from "next/link";
import Container from "@/components/shared/Container";
import LegalPageWrapper from "@/components/shared/LegalPageWrapper";
import { getCmsConfig } from "@/lib/api";

export const metadata = {
  title: "Cookie Policy",
  description: "Which cookies and browser storage SriKode, Google AdSense and embedded videos use, and how to control them.",
};

const UPDATED = "December 20, 2026";
const H2 = ({ children }) => (
  <h2 className="text-lg font-bold pt-4" style={{ color: "var(--sk-text)" }}>{children}</h2>
);
const A = ({ href, children }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold underline" style={{ color: "var(--sk-primary)" }}>
    {children}
  </a>
);

export default async function CookiePolicyPage() {
  const email = (await getCmsConfig())?.contact?.email || "srikode.hq@gmail.com";

  return (
    <LegalPageWrapper titleWidth="w-60">
      <div className="py-12" style={{ backgroundColor: "var(--sk-bg)" }}>
      <Container>
        <div className="mx-auto max-w-3xl">
          <div className="mb-10 text-center">
            <h1 className="text-3xl font-black md:text-4xl" style={{ color: "var(--sk-text)" }}>Cookie Policy</h1>
            <p className="mt-3 text-sm" style={{ color: "var(--sk-text-muted)" }}>Last updated: {UPDATED}</p>
          </div>

          <div className="prose-content space-y-6 text-sm leading-relaxed" style={{ color: "var(--sk-text-muted)" }}>
            <p>
              Cookies are small files a website stores in your browser. Similar &quot;local storage&quot; does the same job without being sent
              to the server. This page lists what is stored when you visit SriKode.
            </p>

            <hr className="my-8" style={{ borderColor: "var(--sk-border)" }} />

            <H2>1. Set by SriKode</H2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr style={{ color: "var(--sk-text)" }}>
                    <th className="py-2 pr-4">Name</th><th className="py-2 pr-4">Type</th><th className="py-2 pr-4">Purpose</th><th className="py-2">Kept</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t" style={{ borderColor: "var(--sk-border)" }}>
                    <td className="py-2 pr-4 font-mono">theme</td><td className="py-2 pr-4">Local storage</td>
                    <td className="py-2 pr-4">Remembers light or dark mode</td><td className="py-2">Until you clear it</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>
              That is all. Our reading statistics do <strong>not</strong> use cookies: visitors are counted with a one-way code that changes every
              day, and IP addresses are not stored (see the <Link href="/privacy-policy" className="font-semibold underline" style={{ color: "var(--sk-primary)" }}>Privacy Policy</Link>).
            </p>

            <H2>2. Advertising cookies (Google AdSense)</H2>
            <p>
              When ads are shown, Google and its partners may set cookies to show ads, limit how often you see the same ad, measure results
              and, with your consent where required, personalise ads based on your visits to this and other sites.
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>In the European Economic Area, the UK and Switzerland, Google asks for your consent first and you can change it at any time.</li>
              <li>Elsewhere, you can turn off personalised ads in <A href="https://adssettings.google.com">Google&apos;s Ads Settings</A> or at <A href="https://www.aboutads.info/choices/">aboutads.info</A>.</li>
              <li>See <A href="https://policies.google.com/technologies/ads">how Google uses cookies in advertising</A>.</li>
            </ul>

            <H2>3. Embedded videos</H2>
            <p>
              Some tutorials embed YouTube videos. YouTube may set its own cookies when the video loads or plays, under
              <A href="https://policies.google.com/privacy"> Google&apos;s privacy policy</A>.
            </p>

            <H2>4. Controlling cookies</H2>
            <p>
              You can block or delete cookies and site data in your browser settings. The site works without them; your theme choice will just
              reset to the default.
            </p>

            <H2>5. Contact</H2>
            <p>
              Questions? Email <A href={`mailto:${email}`}>{email}</A>.
            </p>
          </div>
        </div>
      </Container>
    </div>
    </LegalPageWrapper>
  );
}
