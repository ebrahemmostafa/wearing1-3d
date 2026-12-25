"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { categories, isOnSale, products } from "@/lib/store";
import { ProductCard } from "../ProductCard";
import { useWishlist } from "../providers/WishlistProvider";
import { CloseIcon, FilterIcon } from "../icons";
import { DEFAULT_FILTERS, Filters, type FilterState } from "./Filters";

type Sort = "newest" | "price-asc" | "price-desc" | "rating";
const SORTS: { value: Sort; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "rating", label: "Top rated" },
];

function filtersFromParams(params: URLSearchParams): FilterState {
  const category = params.get("category");
  return {
    ...DEFAULT_FILTERS,
    category: category && categories.includes(category) ? category : "All",
    onSale: params.get("view") === "sale",
    wishlistOnly: params.get("wishlist") === "1",
  };
}

export function ShopView({ title = "New arrivals" }: { title?: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const wishlist = useWishlist();
  const view = params.get("view");
  const query = (params.get("q") || "").trim().toLowerCase();

  const [filters, setFilters] = useState<FilterState>(() => filtersFromParams(params));
  const [sort, setSort] = useState<Sort>("newest");
  const [showFilters, setShowFilters] = useState(false);

  // Header links (Sale, Wishlist, a category) change the URL: follow them.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- URL is the source of truth for these presets
  useEffect(() => setFilters(filtersFromParams(params)), [params]);

  const heading = query ? `Results for “${params.get("q")}”` : view === "sale" ? "Sale" : view === "new" ? "New arrivals" : title;

  const visible = useMemo(() => {
    const list = products.filter((p) => {
      if (view === "new" && !p.isNew) return false;
      if (filters.category !== "All" && p.category !== filters.category) return false;
      if (p.price > filters.maxPrice) return false;
      if (filters.onSale && !isOnSale(p)) return false;
      if (filters.wishlistOnly && !wishlist.has(p.id)) return false;
      if (query && !`${p.name} ${p.category} ${p.color ?? ""} ${(p.colors ?? []).map((c) => c.name).join(" ")} ${p.description ?? ""}`.toLowerCase().includes(query)) return false;
      return true;
    });
    const sorters: Record<Sort, (a: (typeof list)[number], b: (typeof list)[number]) => number> = {
      newest: (a, b) => b.addedAt.localeCompare(a.addedAt),
      "price-asc": (a, b) => a.price - b.price,
      "price-desc": (a, b) => b.price - a.price,
      rating: (a, b) => b.rating - a.rating,
    };
    return list.sort(sorters[sort]);
  }, [filters, sort, view, query, wishlist]);

  const reset = () => {
    setFilters(DEFAULT_FILTERS);
    if (params.toString()) router.replace("/shop", { scroll: false });
  };

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:py-14" id="shop">
      <div className="grid gap-8 lg:grid-cols-[230px_1fr]">
        {/* Sidebar (desktop) / sheet (mobile) */}
        <aside className="hidden lg:block">
          <div className="sticky top-24">
            <Filters value={filters} onChange={setFilters} onReset={reset} />
          </div>
        </aside>
        {showFilters && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
            <div className="absolute inset-0 bg-black/60 animate-fade-in" onClick={() => setShowFilters(false)} />
            <div className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-3xl border-t border-line bg-bg p-5 animate-slide-up">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-xl font-bold">Filters</h2>
                <button type="button" aria-label="Close filters" onClick={() => setShowFilters(false)} className="grid size-10 place-items-center rounded-full hover:bg-white/5">
                  <CloseIcon />
                </button>
              </div>
              <Filters value={filters} onChange={setFilters} onReset={reset} />
              <button type="button" onClick={() => setShowFilters(false)} className="mt-6 h-12 w-full rounded-full bg-accent font-semibold text-accent-fg">
                Show {visible.length} {visible.length === 1 ? "item" : "items"}
              </button>
            </div>
          </div>
        )}

        <div className="@container min-w-0">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{heading}</h2>
              <p className="mt-1 text-sm text-white/45">
                {visible.length} {visible.length === 1 ? "product" : "products"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowFilters(true)}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm lg:hidden"
              >
                <FilterIcon size={16} /> Filters
              </button>
              <label className="relative">
                <span className="sr-only">Sort by</span>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as Sort)}
                  className="h-10 appearance-none rounded-full border border-line bg-surface pl-4 pr-10 text-sm text-white outline-none transition focus:border-accent/70"
                >
                  {SORTS.map((s) => (
                    <option key={s.value} value={s.value} className="bg-neutral-900">
                      {s.label}
                    </option>
                  ))}
                </select>
                <svg className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-white/50" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </label>
            </div>
          </div>

          {visible.length ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 @xl:grid-cols-3 @4xl:grid-cols-4">
              {visible.map((p, i) => (
                <div key={p.id} className="animate-rise" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                  <ProductCard product={p} priority={i < 4} />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid place-items-center rounded-3xl border border-dashed border-line px-6 py-20 text-center">
              <p className="font-display text-xl font-bold">Nothing matches yet</p>
              <p className="mt-2 max-w-sm text-sm text-white/50">
                {filters.wishlistOnly && wishlist.ids.length === 0 ? "Tap the heart on any product to save it here." : "Try a higher price or a different category."}
              </p>
              <button type="button" onClick={reset} className="mt-6 h-10 rounded-full bg-accent px-5 text-sm font-semibold text-accent-fg">
                Clear filters
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
