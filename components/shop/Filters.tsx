import { categories, formatPrice, products } from "@/lib/store";

export const PRICE_MIN = 20;
export const PRICE_MAX = 200;

export interface FilterState {
  category: string; // "All" or a category name
  maxPrice: number;
  onSale: boolean;
  wishlistOnly: boolean;
}

export const DEFAULT_FILTERS: FilterState = { category: "All", maxPrice: PRICE_MAX, onSale: false, wishlistOnly: false };

const counts = products.reduce<Record<string, number>>((acc, p) => ((acc[p.category] = (acc[p.category] || 0) + 1), acc), {});

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 text-sm text-white/80 transition hover:bg-white/5">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span className="grid size-5 place-items-center rounded-md border border-white/20 transition peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:ring-4 peer-focus-visible:ring-accent/25">
        <svg viewBox="0 0 24 24" className={`size-3.5 text-accent-fg ${checked ? "opacity-100" : "opacity-0"}`} fill="none" stroke="currentColor" strokeWidth="3">
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      </span>
      {label}
    </label>
  );
}

export function Filters({ value, onChange, onReset }: { value: FilterState; onChange: (v: FilterState) => void; onReset: () => void }) {
  const set = <K extends keyof FilterState>(k: K, v: FilterState[K]) => onChange({ ...value, [k]: v });
  const pct = ((value.maxPrice - PRICE_MIN) / (PRICE_MAX - PRICE_MIN)) * 100;
  const changed = JSON.stringify(value) !== JSON.stringify(DEFAULT_FILTERS);

  return (
    <div className="space-y-7">
      <section>
        <h3 className="mb-2 px-2 text-xs font-semibold uppercase tracking-widest text-white/40">Categories</h3>
        <ul className="space-y-0.5">
          {["All", ...categories].map((c) => {
            const active = value.category === c;
            return (
              <li key={c}>
                <button
                  type="button"
                  onClick={() => set("category", c)}
                  aria-pressed={active}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${
                    active ? "bg-accent-soft font-medium text-white" : "text-white/65 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <span>{c}</span>
                  <span className={`text-xs tabular-nums ${active ? "text-accent" : "text-white/35"}`}>{c === "All" ? products.length : counts[c] || 0}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="px-2">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-white/40">Max price</h3>
          <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-sm font-medium tabular-nums">{formatPrice(value.maxPrice)}</span>
        </div>
        <input
          type="range"
          className="range w-full"
          min={PRICE_MIN}
          max={PRICE_MAX}
          step={5}
          value={value.maxPrice}
          aria-label="Maximum price"
          onChange={(e) => set("maxPrice", Number(e.target.value))}
          style={{ "--pct": `${pct}%` } as React.CSSProperties}
        />
        <div className="mt-2 flex justify-between text-xs text-white/35">
          <span>{formatPrice(PRICE_MIN)}</span>
          <span>{formatPrice(PRICE_MAX)}</span>
        </div>
      </section>

      <section>
        <h3 className="mb-1 px-2 text-xs font-semibold uppercase tracking-widest text-white/40">Show</h3>
        <Check label="On sale" checked={value.onSale} onChange={(v) => set("onSale", v)} />
        <Check label="Wishlist only" checked={value.wishlistOnly} onChange={(v) => set("wishlistOnly", v)} />
      </section>

      {changed && (
        <button type="button" onClick={onReset} className="mx-2 text-sm text-white/50 underline-offset-4 hover:text-white hover:underline">
          Clear all filters
        </button>
      )}
    </div>
  );
}
