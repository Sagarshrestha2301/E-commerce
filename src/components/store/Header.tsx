"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/client";
import { whatsappHref } from "@/lib/whatsapp";

const navLinks = [
  { href: "/shop?audience=women", label: "Women" },
  { href: "/shop?audience=men", label: "Men" },
  { href: "/shop?sort=newest", label: "New in" },
  { href: "/shop?sale=true", label: "Sale" }
];

const announcements = [
  "Cash on delivery across Nepal",
  "3-day size exchanges",
  "Kathmandu Valley in 1–2 days",
  "Call us for sizing help"
];

function SearchIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" strokeLinecap="round" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6" strokeLinecap="round" />
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M12 20s-7-4.5-7-9.2A4.1 4.1 0 0 1 12 8a4.1 4.1 0 0 1 7 2.8C19 15.5 12 20 12 20Z" strokeLinejoin="round" />
    </svg>
  );
}

function BagIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5">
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
  const searchInput = useRef<HTMLInputElement>(null);
  const pathname = usePathname();
  const router = useRouter();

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

  function search(event: React.FormEvent) {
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
      <div className="bg-ink text-paper">
        <div className="ticker shell flex h-8 items-center overflow-hidden text-[10.5px] tracking-[0.02em]">
          <div className="ticker-track">
            {[0, 1].map((copy) => (
              <div
                key={copy}
                aria-hidden={copy === 1}
                className="flex shrink-0 items-center gap-6 pr-6"
              >
                {announcements.map((message) => (
                  <span key={message} className="flex items-center gap-6 whitespace-nowrap">
                    {message}
                    <span aria-hidden="true" className="text-paper/30">·</span>
                  </span>
                ))}
                <a
                  href={`tel:${contactPhone}`}
                  tabIndex={copy === 1 ? -1 : undefined}
                  className="whitespace-nowrap underline decoration-paper/30 underline-offset-4"
                >
                  {contactPhone}
                </a>
              </div>
            ))}
          </div>
        </div>
      </div>

      <header
        className="site-header sticky top-0 z-50 border-b border-line bg-paper/95 backdrop-blur-md"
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
            <span className="h-px w-5 bg-ink" />
            <span className="h-px w-5 bg-ink" />
            <span className="h-px w-5 bg-ink" />
          </button>

          <Link
            href="/"
            aria-label="AARAM home"
            className="font-display text-[1.55rem] leading-none tracking-[-0.01em]"
          >
            AARAM<span className="text-accent">.</span>
          </Link>

          <nav aria-label="Main navigation" className="ml-6 hidden items-center gap-6 text-[13.5px] md:flex">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="nav-link text-ink/75 transition-colors hover:text-ink"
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
                className="count-bump inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-[10px] tabular-nums text-paper"
              >
                {cartCount}
              </span>
            </Link>
          </div>
        </div>

        {searchOpen ? (
          <div id="site-search" className="panel-in border-t border-line bg-paper">
            <div className="shell py-5">
              <form onSubmit={search} className="flex items-center gap-3">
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
                <button type="submit" className="btn h-11 min-h-11 shrink-0 px-4 text-[12px]">
                  Search
                </button>
                <button
                  type="button"
                  aria-label="Close search"
                  onClick={() => setSearchOpen(false)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center text-ink/60 hover:text-ink"
                >
                  ×
                </button>
              </form>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[11.5px] text-[var(--muted)]">
                <span>Popular</span>
                {["Linen", "Kurta", "Dress", "Trousers"].map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => quickSearch(term)}
                    className="border-b border-line pb-0.5 transition-colors hover:border-ink hover:text-ink"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {open ? (
          <div id="mobile-menu" className="panel-in border-t border-line bg-paper md:hidden">
            <div className="shell py-6">
              <nav aria-label="Mobile navigation" className="border-t border-line">
                {navLinks.map((link, index) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className="menu-link flex items-baseline justify-between border-b border-line py-3.5 transition-colors hover:text-[var(--accent)]"
                    style={{ animationDelay: `${120 + index * 55}ms` }}
                  >
                    <span className="font-display text-[1.5rem]">{link.label}</span>
                    <span className="text-[11px] tabular-nums text-[var(--muted)]">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </Link>
                ))}
              </nav>
              <div className="mt-5 grid grid-cols-2 gap-3 text-[13px] text-ink/75">
                <Link href={signedIn ? "/account" : "/login"}>
                  {signedIn ? "My account" : "Sign in"}
                </Link>
                <Link href="/wishlist">Saved pieces</Link>
                <Link href="/account/orders">Track order</Link>
                <Link href="/contact">Help &amp; contact</Link>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px] text-ink/70">
                <a
                  href={`tel:${contactPhone}`}
                  className="underline decoration-line underline-offset-4"
                >
                  Call {contactPhone}
                </a>
                <a
                  href={whatsappHref(contactPhone, "Hi AARAM, I'd like help with an order.")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-line underline-offset-4"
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
