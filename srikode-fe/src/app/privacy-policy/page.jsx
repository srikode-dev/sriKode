import Link from "next/link";
import Container from "@/components/shared/Container";
import LegalPageWrapper from "@/components/shared/LegalPageWrapper";
import { getCmsConfig } from "@/lib/api";
import { SITE_HOST } from "@/lib/site";

export const metadata = {
  title: "Privacy Policy",
  description: "What SriKode collects, why, who helps us run the site, how advertising works here and the choices you have.",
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

export default async function PrivacyPolicyPage() {
  const email = (await getCmsConfig())?.contact?.email || "srikode.hq@gmail.com";

  return (
    <LegalPageWrapper titleWidth="w-64">
      <div className="py-12" style={{ backgroundColor: "var(--sk-bg)" }}>
      <Container>
        <div className="mx-auto max-w-3xl">
          <div className="mb-10 text-center">
            <h1 className="text-3xl font-black md:text-4xl" style={{ color: "var(--sk-text)" }}>Privacy Policy</h1>
            <p className="mt-3 text-sm" style={{ color: "var(--sk-text-muted)" }}>Last updated: {UPDATED}</p>
          </div>

          <div className="prose-content space-y-6 text-sm leading-relaxed" style={{ color: "var(--sk-text-muted)" }}>
            <p>
              SriKode (&quot;we&quot;, &quot;our&quot;, &quot;us&quot;) publishes web development tutorials at {SITE_HOST}.
              This page explains what we collect, why, who helps us run the site, how advertising works here and the choices you have.
            </p>

            <hr className="my-8" style={{ borderColor: "var(--sk-border)" }} />

            <H2>1. What we collect</H2>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                <strong>Newsletter:</strong> your email address. We only start sending after you click the confirmation link in the first email,
                and unconfirmed sign-ups are deleted automatically after 7 days.
              </li>
              <li>
                <strong>Comments:</strong> the name, email address and comment you submit. Your email address is never published.
              </li>
              <li>
                <strong>Contact form:</strong> your name, email address and message, so we can reply.
              </li>
              <li>
                <strong>Reading statistics:</strong> which page was read, the site that linked to it, your country (from our hosting provider),
                device and browser type, and how far and how long the page was read. To count visitors without identifying anyone, we turn your
                IP address and browser into a one-way code that changes every day. <strong>We do not store your IP address</strong> and we do not
                use cookies for these statistics. These records are deleted after about 13 months.
              </li>
              <li>
                <strong>Security logs:</strong> to stop spam and attacks, our server and hosting provider process IP addresses for rate limiting and in short-lived request logs.
              </li>
            </ul>

            <H2>2. How we use it</H2>
            <ul className="list-disc pl-6 space-y-2">
              <li>To send the emails you asked for: new posts and occasional announcements, which you can change or stop at any time.</li>
              <li>To show and moderate comments and to answer messages.</li>
              <li>To understand which tutorials help readers, so we can write better ones.</li>
              <li>To keep the site secure and working.</li>
            </ul>
            <p>We do not sell your personal information.</p>

            <H2>3. Advertising</H2>
            <p>
              We may show ads from Google AdSense to keep SriKode free. When ads are shown:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Third-party vendors, including Google, use cookies to serve ads based on your previous visits to this and other websites.</li>
              <li>
                Google&apos;s use of advertising cookies lets it and its partners serve ads to you based on your visits to this site and/or other
                sites on the Internet.
              </li>
              <li>
                You can opt out of personalised advertising in <A href="https://adssettings.google.com">Google&apos;s Ads Settings</A>, or opt out
                of some third-party vendors&apos; use of cookies at <A href="https://www.aboutads.info/choices/">aboutads.info</A>.
              </li>
              <li>
                Learn more in <A href="https://policies.google.com/technologies/partner-sites">How Google uses information from sites that use its services</A>.
              </li>
              <li>
                If you are in the European Economic Area, the UK or Switzerland, you will be asked for consent before personalised ads are shown,
                and you can change your choice at any time from the privacy link Google shows on the page.
              </li>
            </ul>

            <H2>4. Services that help us run the site</H2>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>Vercel</strong>: hosting (handles every request to the site).</li>
              <li><strong>MongoDB Atlas</strong>: our database.</li>
              <li><strong>Resend</strong>: sends newsletter and confirmation emails.</li>
              <li><strong>ImageKit</strong>: stores and serves images.</li>
              <li><strong>YouTube</strong>: embedded videos; YouTube may set its own cookies when you play one.</li>
              <li><strong>Google AdSense</strong>: advertising, as described above.</li>
            </ul>
            <p>Each provider only gets what it needs for its job and handles it under its own privacy policy.</p>

            <H2>5. Cookies and browser storage</H2>
            <p>
              Our own code stores just one setting in your browser: your light or dark theme. Advertising and embedded videos may add
              cookies as described above. See our <Link href="/cookie-policy" className="font-semibold underline" style={{ color: "var(--sk-primary)" }}>Cookie Policy</Link> for details.
            </p>

            <H2>6. How long we keep things</H2>
            <ul className="list-disc pl-6 space-y-2">
              <li>Newsletter: until you unsubscribe (unconfirmed sign-ups: 7 days).</li>
              <li>Comments: while the post is online, unless you ask us to remove them.</li>
              <li>Contact messages: as long as needed to deal with them.</li>
              <li>Reading statistics: about 13 months.</li>
            </ul>

            <H2>7. Your choices and rights</H2>
            <p>
              Every email has a link to change your preferences or unsubscribe. You can also ask us to show, correct or delete what we hold about
              you by emailing <A href={`mailto:${email}`}>{email}</A>. Depending on where you live (for example under GDPR in Europe or the DPDP Act
              in India) you may have further rights, and you can complain to your data protection authority.
            </p>

            <H2>8. Children</H2>
            <p>SriKode is not directed at children under 13, and we do not knowingly collect their information.</p>

            <H2>9. Changes</H2>
            <p>If we change this policy, we will update the date at the top of this page.</p>

            <H2>10. Contact</H2>
            <p>
              Questions about privacy? Email <A href={`mailto:${email}`}>{email}</A> or use our{" "}
              <Link href="/contact-us" className="font-semibold underline" style={{ color: "var(--sk-primary)" }}>contact page</Link>.
            </p>
          </div>
        </div>
      </Container>
    </div>
    </LegalPageWrapper>
  );
}
