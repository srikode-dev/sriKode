import Link from "next/link";
import Container from "../shared/Container";
import Logo from "../shared/Logo";
import AppVersion from "../shared/AppVersion";
import { navLinks } from "@/data/navigation";

export default function Footer() {
  return (
    <footer className="border-t border-sk-border bg-sk-bg-subtle text-sk-text-muted transition-colors duration-300">
      <Container>
        <div className="grid gap-10 py-12 md:grid-cols-4">
          {/* Brand */}
          <div>
            <Link
              href="/"
              className="inline-flex items-center transition-opacity hover:opacity-90"
            >
              <Logo className="h-9 w-auto" />
            </Link>

            <p className="mt-4 text-sm text-sk-text-muted leading-relaxed">
              Learn HTML, CSS, JavaScript, React, Next.js and modern web development through practical tutorials and projects.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="mb-4 font-bold text-sm uppercase tracking-wider text-sk-text">
              Quick Links
            </h3>

            <div className="space-y-2.5">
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
            <h3 className="mb-4 font-bold text-sm uppercase tracking-wider text-sk-text">
              Legal & Policies
            </h3>

            <div className="space-y-2.5">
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
            </div>
          </div>

          {/* Newsletter Placeholder */}
          <div>
            <h3 className="mb-4 font-bold text-sm uppercase tracking-wider text-sk-text">
              Stay Updated
            </h3>

            <p className="mb-4 text-sm text-sk-text-muted leading-relaxed">
              Subscribe for new tutorials, projects and development tips.
            </p>

            <input
              type="email"
              placeholder="Your email"
              className="w-full rounded-lg border border-sk-border-strong bg-sk-bg-card px-3 py-2 text-sm text-sk-text outline-none focus:border-sk-primary transition-colors duration-200 placeholder:text-sk-text-faint"
            />

            <button
              className="mt-3 w-full rounded-lg bg-sk-primary px-4 py-2 text-white text-sm font-semibold hover:bg-sk-primary-hover active:scale-[0.98] transition-all duration-200"
            >
              Subscribe
            </button>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-sk-border py-6 text-center text-xs font-semibold text-sk-text-faint">
          <p>© 2026 SRIKODE. All rights reserved.</p>
          <AppVersion className="mt-2" />
        </div>
      </Container>
    </footer>
  );
}