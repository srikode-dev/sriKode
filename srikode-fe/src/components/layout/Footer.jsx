import Link from "next/link";
import Container from "../shared/Container";
import Logo from "../shared/Logo";
import AppVersion from "../shared/AppVersion";
import FooterSubscribe from "./FooterSubscribe";
import { navLinks } from "@/data/navigation";

export default function Footer() {
  return (
    <footer className="border-t border-sk-border bg-sk-bg-subtle text-sk-text-muted transition-colors duration-300">
      <Container>
        {/* Phones: brand, then the two link lists side by side, then the signup */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-7 py-8 md:grid-cols-4 md:gap-10 md:py-12">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1">
            <Link
              href="/"
              className="inline-flex items-center transition-opacity hover:opacity-90"
            >
              <Logo className="h-8 w-auto md:h-9" />
            </Link>

            <p className="mt-3 text-sm md:mt-4 text-sk-text-muted leading-relaxed">
              Learn HTML, CSS, JavaScript, React, Next.js and modern web development through practical tutorials and projects.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="mb-3 font-bold text-xs uppercase tracking-wider text-sk-text md:mb-4 md:text-sm">
              Quick Links
            </h3>

            <div className="space-y-2 md:space-y-2.5">
              {navLinks.map((link) => (
                <Link
                  key={link.name}
                  href={link.href}
                  className="block text-sm text-sk-text-muted hover:text-sk-primary transition-colors duration-200"
                >
                  {link.name}
                </Link>
              ))}
            </div>
          </div>

          {/* Legal & Policies */}
          <div>
            <h3 className="mb-3 font-bold text-xs uppercase tracking-wider text-sk-text md:mb-4 md:text-sm">
              Legal & Policies
            </h3>

            <div className="space-y-2 md:space-y-2.5">
              <Link
                href="/privacy-policy"
                className="block text-sm text-sk-text-muted hover:text-sk-primary transition-colors duration-200"
              >
                Privacy Policy
              </Link>
              <Link
                href="/terms-of-service"
                className="block text-sm text-sk-text-muted hover:text-sk-primary transition-colors duration-200"
              >
                Terms of Service
              </Link>
              <Link
                href="/cookie-policy"
                className="block text-sm text-sk-text-muted hover:text-sk-primary transition-colors duration-200"
              >
                Cookie Policy
              </Link>
              <Link
                href="/disclaimer"
                className="block text-sm text-sk-text-muted hover:text-sk-primary transition-colors duration-200"
              >
                Disclaimer
              </Link>
            </div>
          </div>

          {/* Newsletter */}
          <div className="col-span-2 md:col-span-1">
            <h3 className="mb-2 font-bold text-xs uppercase tracking-wider text-sk-text md:mb-4 md:text-sm">
              Stay Updated
            </h3>

            <p className="mb-3 text-sm md:mb-4 text-sk-text-muted leading-relaxed">
              Subscribe for new tutorials, projects and development tips.
            </p>

            <FooterSubscribe />
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-sk-border py-4 text-center md:py-6 text-xs font-semibold text-sk-text-faint">
          <p>© 2026 SRIKODE. All rights reserved.</p>
          <AppVersion className="mt-2" />
        </div>
      </Container>
    </footer>
  );
}