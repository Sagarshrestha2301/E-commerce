"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/client";
import { whatsappHref } from "@/lib/whatsapp";
import { ThemeToggle } from "@/components/store/ThemeToggle";

const navLinks = [
  { href: "/shop?audience=women", label: "Women" },
  { href: "/shop?audience=men", label: "Men" },
  { href: "/shop?sort=newest", label: "New in" },
  { href: "/shop?sale=true", label: "Sale" }
];

function SearchIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" strokeLinecap="round" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6" strokeLinecap="round" />
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M12 20s-7-4.5-7-9.2A4.1 4.1 0 0 1 12 8a4.1 4.1 0 0 1 7 2.8C19 15.5 12 20 12 20Z" strokeLinejoin="round" />
    </svg>
  );
}

function BagIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M5 8h14l-1 12H6L5 8Z" strokeLinejoin="round" />
      <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
    </svg>
  );
}

export function Header({ contactPhone }: { contactPhone: string }) {
  const [cartCount, setCartCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [search, setSearchParams] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  const pathname = usePathname();
  const router = useRouter();
  const activeHref =
    pathname === "/shop"
      ? navLinks.find((link) => search && link.href.endsWith(search))?.href
      : undefined;

  useEffect(() => {
    let active = true;
    const load = () => {
      apiFetch<{ data: { itemCount: number } }>("/api/v1/cart")
        .then((result) => {
          if (active) setCartCount(result.data.itemCount);
        })
        .catch(() => null);
      apiFetch<{ data: { id: string } | null }>("/api/v1/auth/session")
        .then((result) => {
          if (active) setSignedIn(Boolean(result.data));
        })
        .catch(() => null);
    };
    load();
    window.addEventListener("cart:updated", load);
    return () => {
      active = false;
      window.removeEventListener("cart:updated", load);
    };
  }, [pathname]);

  useEffect(() => {
    setOpen(false);
    setSearchOpen(false);
    setSearchParams(window.location.search);
  }, [pathname]);

  useEffect(() => {
    if (searchOpen) searchInput.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setSearchOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [searchOpen]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (open || searchOpen) setHidden(false);
  }, [open, searchOpen]);

  // Give the hero back to the page while scrolling down; return the header the
  // moment the reader scrolls up or tabs into it.
  useEffect(() => {
    let lastY = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      setScrolled(y > 8);
      const delta = y - lastY;
      if (Math.abs(delta) > 8) {
        setHidden(delta > 0 && y > 220 && !open && !searchOpen);
        lastY = y;
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [open, searchOpen]);

  function submitSearch(event: React.FormEvent) {
    event.preventDefault();
    const value = query.trim();
    if (value.length >= 2) {
      setSearchOpen(false);
      router.push(`/search?q=${encodeURIComponent(value)}`);
    }
  }

  function quickSearch(term: string) {
    setQuery(term);
    setSearchOpen(false);
    router.push(`/search?q=${encodeURIComponent(term)}`);
  }

  return (
    <>
      <div className="bg-surface text-ink">
        <div className="shell flex flex-wrap items-center justify-center gap-x-5 gap-y-0.5 py-2 text-center text-[12.5px] sm:justify-between">
          <p>Cash on delivery</p>
          <p>Easy returns</p>
          <p>
            Call{" "}
            <a href={`tel:${contactPhone}`} className="textlink font-semibold">
              {contactPhone}
            </a>
            , 10am–7pm
          </p>
        </div>
      </div>

      <header
        className="site-header sticky top-0 z-50 border-b border-line bg-bg/95 backdrop-blur-md"
        data-scrolled={scrolled}
        data-hidden={hidden}
        onFocusCapture={() => setHidden(false)}
      >
        <div className="shell flex h-16 items-center gap-4">
          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            className="-ml-2 flex h-11 w-11 flex-col items-center justify-center gap-[5px] md:hidden"
            onClick={() => setOpen((value) => !value)}
          >
            <span className="h-[1.5px] w-5 bg-ink" />
            <span className="h-[1.5px] w-5 bg-ink" />
            <span className="h-[1.5px] w-5 bg-ink" />
          </button>

          <Link href="/" aria-label="AARAM home" className="font-display text-[1.6rem] leading-none tracking-[-0.03em]">
            AARAM
          </Link>

          <nav aria-label="Main navigation" className="ml-6 hidden items-center gap-7 text-[14px] md:flex">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                data-active={activeHref === link.href}
                aria-current={activeHref === link.href ? "page" : undefined}
                className="nav-link text-ink/80 transition-colors hover:text-ink"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              aria-label="Search products"
              aria-expanded={searchOpen}
              aria-controls="site-search"
              onClick={() => setSearchOpen((value) => !value)}
              className="flex h-11 w-11 items-center justify-center text-ink/80 transition-colors hover:text-ink"
            >
              <SearchIcon />
            </button>
            <ThemeToggle />
            <Link
              href={signedIn ? "/account" : "/login"}
              aria-label={signedIn ? "My account" : "Sign in"}
              className="hidden h-11 w-11 items-center justify-center text-ink/80 transition-colors hover:text-ink sm:flex"
            >
              <UserIcon />
            </Link>
            <Link
              href="/wishlist"
              aria-label="Saved pieces"
              className="hidden h-11 w-11 items-center justify-center text-ink/80 transition-colors hover:text-ink sm:flex"
            >
              <HeartIcon />
            </Link>
            <Link
              href="/cart"
              aria-label={`Bag, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}
              className="flex h-11 items-center gap-2 px-2 text-ink/80 transition-colors hover:text-ink"
            >
              <BagIcon />
              <span
                key={cartCount}
                className="count-bump inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-action px-1 text-[11px] font-semibold tabular-nums text-on-action"
              >
                {cartCount}
              </span>
            </Link>
          </div>
        </div>

        {searchOpen ? (
          <div id="site-search" className="panel-in border-t border-line bg-bg">
            <div className="shell py-5">
              <form onSubmit={submitSearch} className="flex items-center gap-3">
                <SearchIcon />
                <label htmlFor="header-search" className="sr-only">
                  Search products
                </label>
                <input
                  ref={searchInput}
                  id="header-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search shirts, dresses, kurta…"
                  className="min-w-0 flex-1 border-none bg-transparent py-1 text-[16px] outline-none placeholder:text-ink/65"
                />
                <button type="submit" className="btn h-11 min-h-11 shrink-0 px-5 text-[13px]">
                  Search
                </button>
                <button
                  type="button"
                  aria-label="Close search"
                  onClick={() => setSearchOpen(false)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center text-ink/70 hover:text-ink"
                >
                  ×
                </button>
              </form>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
                <span>Popular</span>
                {["Linen", "Kurta", "Dress", "Trousers"].map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => quickSearch(term)}
                    className="rounded-full border border-line px-3 py-1 transition-colors hover:border-ink hover:text-ink"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {open ? (
          <div id="mobile-menu" className="panel-in border-t border-line bg-bg md:hidden">
            <div className="shell py-5">
              <nav aria-label="Mobile navigation">
                {navLinks.map((link, index) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className="menu-link flex items-center justify-between border-b border-dashed border-line-strong py-3.5 transition-colors hover:text-action"
                    style={{ animationDelay: `${100 + index * 50}ms` }}
                  >
                    <span className="font-display text-[1.5rem]">{link.label}</span>
                    <span aria-hidden="true" className="text-sm text-muted">
                      →
                    </span>
                  </Link>
                ))}
              </nav>
              <div className="mt-5 grid grid-cols-2 gap-2 text-[14px] text-ink/80">
                <Link href={signedIn ? "/account" : "/login"} className="flex min-h-11 items-center">
                  {signedIn ? "My account" : "Sign in"}
                </Link>
                <Link href="/wishlist" className="flex min-h-11 items-center">
                  Saved pieces
                </Link>
                <Link href="/account/orders" className="flex min-h-11 items-center">
                  Track order
                </Link>
                <Link href="/contact" className="flex min-h-11 items-center">
                  Help &amp; contact
                </Link>
              </div>
              <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-dashed border-line-strong pt-4 text-[13px] text-ink/80">
                <a href={`tel:${contactPhone}`} className="flex min-h-11 items-center">
                  Call {contactPhone}
                </a>
                <a
                  href={whatsappHref(contactPhone, "Hi AARAM, I'd like help with an order.")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 items-center textlink"
                >
                  WhatsApp us
                </a>
              </div>
            </div>
          </div>
        ) : null}
      </header>
    </>
  );
}
