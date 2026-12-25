import Link from "next/link";
import Container from "@/components/shared/Container";
import LegalPageWrapper from "@/components/shared/LegalPageWrapper";
import { getCmsConfig } from "@/lib/api";

export const metadata = {
  title: "Disclaimer",
  description: "How to use SriKode tutorials and code, how ads and sponsors work on the site, and the limits of our responsibility.",
  alternates: { canonical: "/disclaimer" },
};

const UPDATED = "December 25, 2026";
const H2 = ({ children }) => (
  <h2 className="text-lg font-bold pt-4" style={{ color: "var(--sk-text)" }}>{children}</h2>
);
const L = ({ href, children }) => (
  <Link href={href} className="font-semibold underline" style={{ color: "var(--sk-primary)" }}>{children}</Link>
);

export default async function DisclaimerPage() {
  const email = (await getCmsConfig())?.contact?.email || "srikode.hq@gmail.com";

  return (
    <LegalPageWrapper titleWidth="w-52">
      <div className="py-12" style={{ backgroundColor: "var(--sk-bg)" }}>
      <Container>
        <div className="mx-auto max-w-3xl">
          <div className="mb-10 text-center">
            <h1 className="text-3xl font-black md:text-4xl" style={{ color: "var(--sk-text)" }}>Disclaimer</h1>
            <p className="mt-3 text-sm" style={{ color: "var(--sk-text-muted)" }}>Last updated: {UPDATED}</p>
          </div>

          <div className="prose-content space-y-6 text-sm leading-relaxed" style={{ color: "var(--sk-text-muted)" }}>
            <p>
              SriKode publishes web development tutorials, guides and code examples. Please read this page before relying on anything you
              find here.
            </p>

            <hr className="my-8" style={{ borderColor: "var(--sk-border)" }} />

            <H2>1. Educational purpose only</H2>
            <p>
              Everything on SriKode is shared to help you learn. It is not professional, legal, financial or security advice for your
              particular project. Test code yourself, and get a qualified review before using it in production, especially where security,
              payments or personal data are involved.
            </p>

            <H2>2. Accuracy and changing tools</H2>
            <p>
              Each article is checked when it is written, but frameworks, libraries and browser APIs change quickly. A tutorial can go out of
              date, and an example may not work with a newer version. We correct mistakes when we find them; if you spot one, please tell
              us.
            </p>

            <H2>3. Code is provided &quot;as is&quot;</H2>
            <p>
              Code samples come without any warranty. You use them at your own risk, and SriKode is not responsible for any loss, data
              damage, downtime or other harm that comes from using them. How you may reuse code and text is described in the{" "}
              <L href="/terms-of-service">Terms of Service</L>.
            </p>

            <H2>4. Advertising and sponsors</H2>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                SriKode may show ads served by Google AdSense. We do not choose individual ads, and showing an ad does not mean we
                recommend the product. How ad cookies work is explained in the <L href="/cookie-policy">Cookie Policy</L>.
              </li>
              <li>
                Some placements are sponsored. Sponsored banners are labelled as such, and sponsors have no say over what our tutorials
                say.
              </li>
              <li>Opinions in articles are our own and are not paid for.</li>
            </ul>

            <H2>5. Links to other websites</H2>
            <p>
              Articles link to documentation, tools and other sites we find useful. We do not control those sites and are not responsible
              for their content, availability or privacy practices.
            </p>

            <H2>6. Trademarks</H2>
            <p>
              Names such as React, Next.js, JavaScript, Node.js and others belong to their owners. They are used only to describe the
              technologies covered, and SriKode is not affiliated with or endorsed by them.
            </p>

            <H2>7. Comments</H2>
            <p>
              Comments are the views of the people who write them, not of SriKode. We may remove comments that are spam, abusive or
              misleading.
            </p>

            <H2>8. Contact</H2>
            <p>
              Questions or corrections? Email <a href={`mailto:${email}`} className="font-semibold underline" style={{ color: "var(--sk-primary)" }}>{email}</a>{" "}
              or use the <L href="/contact-us">contact page</L>.
            </p>
          </div>
        </div>
      </Container>
    </div>
    </LegalPageWrapper>
  );
}
