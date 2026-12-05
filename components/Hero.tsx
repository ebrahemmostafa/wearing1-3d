import Image from "next/image";
import Link from "next/link";
import { brand, formatPrice, getProduct } from "@/lib/store";
import { ArrowRightIcon, HangerIcon } from "./icons";

export function Hero() {
  const { hero } = brand;
  const picks = hero.productIds.map(getProduct).filter((p) => !!p);
  const [main, ...rest] = picks;

  return (
    <section className="relative overflow-hidden border-b border-line">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(60% 60% at 75% 40%, color-mix(in oklab, var(--accent) 22%, transparent), transparent 70%), radial-gradient(40% 50% at 10% 90%, color-mix(in oklab, var(--accent) 10%, transparent), transparent 70%)",
        }}
      />
      <div className="relative mx-auto grid max-w-[1440px] items-center gap-12 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-[1.05fr_1fr] lg:py-24">
        <div className="animate-rise">
          {hero.eyebrow && (
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-white/70">
              <span className="size-1.5 rounded-full bg-accent" />
              {hero.eyebrow}
            </span>
          )}
          <h1 className="mt-6 max-w-xl font-display text-5xl font-extrabold leading-[0.95] tracking-tight text-balance sm:text-6xl xl:text-7xl">
            {hero.headline}
          </h1>
          <p className="mt-6 max-w-md text-base leading-relaxed text-white/60 sm:text-lg">{hero.subtext}</p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link
              href={hero.ctaHref}
              className="group inline-flex h-12 items-center gap-2 rounded-full bg-accent px-7 font-semibold text-accent-fg shadow-[0_10px_40px_-10px_var(--accent)] transition hover:brightness-110 active:scale-[.98]"
            >
              {hero.ctaLabel}
              <ArrowRightIcon size={18} className="transition group-hover:translate-x-0.5" />
            </Link>
            <span className="inline-flex items-center gap-2 text-sm text-white/50">
              <HangerIcon size={18} className="text-accent" /> Try pieces on before you buy
            </span>
          </div>
        </div>

        {main && (
          <div className="relative grid grid-cols-3 grid-rows-2 gap-3 animate-rise [animation-delay:120ms] sm:gap-4">
            <Link
              href="/shop"
              className="group relative col-span-2 row-span-2 aspect-square overflow-hidden rounded-3xl border border-line shadow-2xl shadow-black/50"
            >
              <Image
                src={main.image}
                alt={main.name}
                fill
                preload
                sizes="(min-width:1024px) 30vw, 55vw"
                className="object-cover transition duration-700 group-hover:scale-105"
              />
              <span className="absolute bottom-4 left-4 rounded-full bg-black/60 px-3 py-1.5 text-sm font-medium backdrop-blur">
                {main.name} · {formatPrice(main.price)}
              </span>
            </Link>
            {rest.slice(0, 2).map((p) => (
              <Link
                key={p.id}
                href="/shop"
                className="group relative aspect-square overflow-hidden rounded-3xl border border-line shadow-xl shadow-black/40"
              >
                <Image src={p.image} alt={p.name} fill sizes="(min-width:1024px) 18vw, 35vw" className="object-cover transition duration-700 group-hover:scale-105" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
