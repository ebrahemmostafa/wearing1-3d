import Link from "next/link";
import { brand, categories, formatPrice } from "@/lib/store";

export function Footer() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto grid max-w-[1440px] gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="max-w-sm">
          <p className="font-display text-2xl font-extrabold tracking-[0.2em]">{brand.name}</p>
          <p className="mt-3 text-sm leading-relaxed text-white/50">{brand.tagline}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-white/40">Shop</p>
          <ul className="mt-4 space-y-2 text-sm text-white/70">
            {categories.map((c) => (
              <li key={c}>
                <Link className="hover:text-white" href={`/shop?category=${encodeURIComponent(c)}`}>
                  {c}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-white/40">Help</p>
          <ul className="mt-4 space-y-2 text-sm text-white/70">
            <li>Free shipping over {formatPrice(brand.freeShippingThreshold)}</li>
            <li>30-day returns</li>
            <li>Try anything on in the fitting room</li>
          </ul>
        </div>
      </div>
      <p className="border-t border-line px-4 py-6 text-center text-xs text-white/35">{brand.footer}</p>
    </footer>
  );
}
