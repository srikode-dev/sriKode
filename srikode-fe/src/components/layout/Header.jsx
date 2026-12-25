"use client";

import React, { useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";

import { IoChevronDown } from "react-icons/io5";
import { HiOutlineMenuAlt3 } from "react-icons/hi";

import Container from "../shared/Container";
import Logo from "../shared/Logo";
import { categories, navLinks } from "@/data/navigation";
import { cn } from "@/lib/utils";
import MobileMenu from "./MobileMenu";
import ThemeToggle from "./ThemeToggle";
import SearchDialog from "./SearchDialog";
import { Bookmark } from "lucide-react";
import { useSaved } from "@/lib/reader";
import useIsClient from "@/lib/useIsClient";

/** Bookmark link to the reader's saved posts, with how many there are. */
function SavedLink() {
  const saved = useSaved();
  const ready = useIsClient();
  const count = ready ? saved.length : 0;
  return (
    <Link
      href="/saved"
      aria-label={count ? `Saved posts (${count})` : "Saved posts"}
      title="Saved posts"
      className="relative flex h-9 w-9 items-center justify-center rounded-full border border-sk-border-strong bg-sk-bg-card/60 text-sk-text-muted transition hover:border-sk-primary hover:text-sk-primary"
    >
      <Bookmark size={16} className={count ? "fill-current text-sk-primary" : ""} />
      {count > 0 && (
        <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-sk-primary px-1 text-[9px] font-bold text-white">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}

const Header = () => {
  const [menuOpen, setMenuOpen] = useState(false);

  const pathname = usePathname();

  const isCategoryPage = pathname.startsWith("/category");

  return (
    <header className="sticky top-0 z-50 border-b border-sk-border bg-sk-bg/85 backdrop-blur-md">
      <Container>
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-center transition-opacity hover:opacity-90">
            <Logo className="h-8 md:h-9 w-auto" priority />
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-8">
            {navLinks.map((item, index) => (
              <React.Fragment key={item.name}>
                <Link
                  href={item.href}
                  className={cn(
                    "text-sm font-semibold transition-colors duration-200",
                    pathname === item.href
                      ? "text-sk-primary"
                      : "text-sk-text-muted hover:text-sk-primary",
                  )}
                >
                  {item.name}
                </Link>
              </React.Fragment>
            ))}
          </nav>

          {/* Right Side */}
          <div className="flex items-center gap-2 sm:gap-3">
            <SearchDialog />
            <SavedLink />
            {/* Theme Toggle */}
            <ThemeToggle />

            {/* Mobile Menu Button */}
            <button
              className="md:hidden ml-1 text-2xl text-sk-text hover:text-sk-primary transition-colors"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
            >
              <HiOutlineMenuAlt3 />
            </button>
          </div>
        </div>
      </Container>

      {/* Mobile Drawer */}
      <MobileMenu menuOpen={menuOpen} setMenuOpen={setMenuOpen} />
    </header>
  );
};

export default Header;
