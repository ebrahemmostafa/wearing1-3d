"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { brand } from "@/lib/store";
import { useCart } from "./providers/CartProvider";
import { useWishlist } from "./providers/WishlistProvider";
import { BagIcon, CloseIcon, HeartIcon, MenuIcon, SearchIcon } from "./icons";

const NAV = [
  { label: "Home", href: "/" },
  { label: "Shop", href: "/shop" },
  { label: "New Arrivals", href: "/shop?view=new" },
  { label: "Sale", href: "/shop?view=sale" },
];

function useIsActive() {
  const pathname = usePathname();
  const params = useSearchParams();
  return (href: string) => {
    const [path, query] = href.split("?");
    if (path !== pathname) return false;
    const view = new URLSearchParams(query).get("view");
    return (params.get("view") || null) === view;
  };
}

function NavLinks({ onNavigate, vertical }: { onNavigate?: () => void; vertical?: boolean }) {
  const isActive = useIsActive();
  return (
    <nav className={vertical ? "flex flex-col gap-1" : "flex items-center gap-1"} aria-label="Main">
      {NAV.map((item) => {
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${
              active ? "bg-accent-soft text-white" : "text-white/60 hover:text-white"
            } ${vertical ? "text-base" : ""}`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function SearchField({ className = "", onSubmitted }: { className?: string; onSubmitted?: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const urlQ = params.get("q") ?? "";
  const [q, setQ] = useState(urlQ);
  // Keep the field in sync when the URL's search term changes (adjusting state during render).
  const [lastUrlQ, setLastUrlQ] = useState(urlQ);
  if (lastUrlQ !== urlQ) {
    setLastUrlQ(urlQ);
    setQ(urlQ);
  }
  return (
    <form
      role="search"
      className={`relative ${className}`}
      onSubmit={(e) => {
        e.preventDefault();
        router.push(q.trim() ? `/shop?q=${encodeURIComponent(q.trim())}` : "/shop");
        onSubmitted?.();
      }}
    >
      <SearchIcon size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search merch"
        aria-label="Search products"
        className="h-10 w-full rounded-full border border-line bg-surface pl-10 pr-4 text-sm text-white placeholder:text-white/35 outline-none transition focus:border-accent/70 focus:ring-4 focus:ring-accent/15"
      />
    </form>
  );
}

function Logo() {
  return (
    <Link href="/" className="flex items-center justify-center" aria-label={`${brand.name} home`}>
      {brand.logo ? (
        <Image src={brand.logo} alt={brand.name} width={124} height={27} preload className="h-6 w-auto" />
      ) : (
        <span className="font-display text-2xl font-extrabold tracking-[0.2em]">{brand.name}</span>
      )}
    </Link>
  );
}

function IconBadgeButton({ label, count, onClick, href, children }: { label: string; count: number; onClick?: () => void; href?: string; children: React.ReactNode }) {
  const cls = "relative grid size-10 place-items-center rounded-full text-white/80 transition hover:bg-white/5 hover:text-white";
  const badge = count > 0 && (
    <span className="absolute -right-0.5 -top-0.5 grid min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[10px] font-bold leading-[18px] text-accent-fg">
      {count}
    </span>
  );
  return href ? (
    <Link href={href} aria-label={`${label} (${count})`} className={cls}>
      {children}
      {badge}
    </Link>
  ) : (
    <button type="button" aria-label={`${label} (${count})`} onClick={onClick} className={cls}>
      {children}
      {badge}
    </button>
  );
}

function HeaderInner() {
  const cart = useCart();
  const wishlist = useWishlist();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto grid h-16 max-w-[1440px] grid-cols-[1fr_auto_1fr] items-center gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="grid size-10 place-items-center rounded-full text-white/80 hover:bg-white/5 lg:hidden"
            aria-label="Open menu"
            onClick={() => setMenuOpen(true)}
          >
            <MenuIcon />
          </button>
          <div className="hidden lg:block">
            <NavLinks />
          </div>
        </div>

        <Logo />

        <div className="flex items-center justify-end gap-1 sm:gap-2">
          <SearchField className="hidden w-56 md:block xl:w-64" />
          <IconBadgeButton label="Wishlist" count={wishlist.ids.length} href="/shop?wishlist=1">
            <HeartIcon />
          </IconBadgeButton>
          <IconBadgeButton label="Cart" count={cart.count} onClick={cart.open}>
            <BagIcon />
          </IconBadgeButton>
        </div>
      </div>

      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/60 animate-fade-in" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[82%] max-w-xs flex-col gap-6 border-r border-line bg-bg p-5 animate-rise">
            <div className="flex items-center justify-between">
              <span className="font-display text-xl font-extrabold tracking-[0.2em]">{brand.name}</span>
              <button type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} className="grid size-10 place-items-center rounded-full hover:bg-white/5">
                <CloseIcon />
              </button>
            </div>
            <SearchField onSubmitted={() => setMenuOpen(false)} />
            <NavLinks vertical onNavigate={() => setMenuOpen(false)} />
          </div>
        </div>
      )}
    </header>
  );
}

export function Header() {
  // useSearchParams needs a Suspense boundary for static rendering.
  return (
    <Suspense fallback={<header className="sticky top-0 z-40 h-16 border-b border-line bg-bg/80" />}>
      <HeaderInner />
    </Suspense>
  );
}
