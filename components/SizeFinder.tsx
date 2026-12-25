"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { BODY_LIMITS, parseMeasure, type Body, type SizeAdvice } from "@/lib/size";
import { getProduct } from "@/lib/store";
import type { Product } from "@/lib/types";
import { useCart } from "./providers/CartProvider";
import { useSize } from "./providers/SizeProvider";
import { BagPlusIcon, CloseIcon } from "./icons";

export function SizeFinder() {
  const { finder } = useSize();
  if (!finder) return null;
  return <SizeFinderDialog key={finder.ref} product={finder.ref ? getProduct(finder.ref) : undefined} />;
}

const FIT_NOTE: Record<SizeAdvice["fit"], (a: SizeAdvice) => string> = {
  good: () => "Should fit you well.",
  between: (a) => `You're close to the next size. Take ${a.alt} for a looser fit.`,
  loose: () => "The smallest we make in this piece. It may be loose on you.",
  tight: () => "The largest we make in this piece. It may be tight on you.",
};

function SizeFinderDialog({ product }: { product?: Product }) {
  const { body, setBody, adviceFor, closeFinder } = useSize();
  const cart = useCart();
  const panel = useRef<HTMLDivElement>(null);
  const [text, setText] = useState({ height: body ? String(body.height) : "", weight: body ? String(body.weight) : "" });
  const [picked, setPicked] = useState<string | null>(null);

  const typed = { height: parseMeasure(text.height, "height"), weight: parseMeasure(text.weight, "weight") };
  const complete = typed.height !== null && typed.weight !== null;

  const type = (kind: keyof Body, value: string) => {
    const next = { ...text, [kind]: value };
    setText(next);
    setPicked(null);
    const height = parseMeasure(next.height, "height");
    const weight = parseMeasure(next.weight, "weight");
    if (height !== null && weight !== null) setBody({ height, weight });
  };

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    panel.current?.querySelector("input")?.focus();
    return () => opener?.focus?.();
  }, []);

  // Advice only for what is in the fields now, not for older saved measurements.
  const advice = product && complete ? adviceFor(product.id) : null;
  const sizable = !product || product.layer === "top" || product.layer === "outer" || product.layer === "bottom";
  const size = picked ?? advice?.size ?? null;

  const field = (kind: keyof Body, label: string, unit: string) => {
    const { min, max } = BODY_LIMITS[kind];
    const wrong = text[kind].trim() !== "" && typed[kind] === null;
    return (
      <label className="block flex-1">
        <span className="text-xs font-medium text-white/60">{label}</span>
        <span className={`mt-1.5 flex h-12 items-center rounded-2xl border bg-surface px-4 transition focus-within:border-accent/70 focus-within:ring-4 focus-within:ring-accent/15 ${wrong ? "border-amber-300/60" : "border-line"}`}>
          <input
            inputMode="decimal"
            autoComplete="off"
            maxLength={6}
            value={text[kind]}
            onChange={(e) => type(kind, e.target.value)}
            aria-invalid={wrong}
            className="w-full min-w-0 bg-transparent text-lg font-semibold tabular-nums outline-none"
          />
          <span className="text-sm text-white/40">{unit}</span>
        </span>
        <span className={`mt-1 block text-[11px] text-amber-300/80 ${wrong ? "" : "invisible"}`}>
          {min}–{max} {unit}
        </span>
      </label>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[80] grid place-items-end sm:place-items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Find my size"
      onKeyDown={(e) => {
        if (e.key === "Escape") closeFinder();
        if (e.key !== "Tab") return;
        const stops = panel.current!.querySelectorAll<HTMLElement>("button:not(:disabled), input");
        const edge = e.shiftKey ? stops[0] : stops[stops.length - 1];
        if (document.activeElement === edge) {
          e.preventDefault();
          (e.shiftKey ? stops[stops.length - 1] : stops[0]).focus();
        }
      }}
    >
      <div className="absolute inset-0 bg-black/60 animate-fade-in" onClick={closeFinder} />
      <div ref={panel} className="relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-line bg-bg p-5 shadow-2xl animate-slide-up sm:max-w-md sm:rounded-3xl sm:p-6">
        <div className="flex items-center gap-4">
          {product && (
            <div className="relative size-16 shrink-0 overflow-hidden rounded-2xl border border-line">
              <Image src={product.image} alt="" fill sizes="64px" className="object-cover" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl font-bold">Find my size</h2>
            <p className="truncate text-sm text-white/50">{product ? `${product.name} · ${product.color}` : "For every piece you try on"}</p>
          </div>
          <button type="button" onClick={closeFinder} aria-label="Close size finder" className="grid size-10 shrink-0 place-items-center self-start rounded-full hover:bg-white/5">
            <CloseIcon size={18} />
          </button>
        </div>

        {sizable && (
          <div className="mt-5 flex gap-3">
            {field("height", "Height", "cm")}
            {field("weight", "Weight", "kg")}
          </div>
        )}

        {product && (
          <>
            <div className="mt-3 rounded-2xl bg-surface-2 p-4" role="status">
              {!sizable ? (
                <p className="text-sm text-white/70">{product.sizes.length > 1 ? "Height and weight can't tell your shoe size. Pick the EU size you usually wear." : "One size fits most."}</p>
              ) : advice ? (
                <div className="flex items-center gap-4">
                  <span className="font-display text-4xl font-extrabold text-accent">{advice.size}</span>
                  <p className="text-sm text-white/70">{FIT_NOTE[advice.fit](advice)}</p>
                </div>
              ) : (
                <p className="text-sm text-white/60">Enter your height and weight to see your size in this piece.</p>
              )}
            </div>
            {product.sizes.length > 1 && (
              <div role="group" aria-label="Size" className="mt-4 flex flex-wrap gap-2">
                {product.sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setPicked(s)}
                    aria-pressed={s === size}
                    className={`h-10 min-w-12 rounded-full border px-3 text-sm font-medium transition ${s === size ? "border-accent bg-accent-soft text-white" : "border-line text-white/70 hover:border-white/30"}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        <button
          type="button"
          disabled={product ? !size && product.sizes.length > 1 : !complete}
          onClick={() => {
            closeFinder();
            if (product) cart.add(product.id, { size: size ?? product.sizes[0] });
          }}
          className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent text-sm font-semibold text-accent-fg transition hover:brightness-110 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {!product ? (
            "Done"
          ) : (
            <>
              <BagPlusIcon size={18} /> {size ? `Add size ${size} to cart` : "Add to cart"}
            </>
          )}
        </button>

        {sizable && (
          <p className="mt-3 text-center text-[11px] leading-relaxed text-white/40">
            An estimate from your height and weight, saved only in this browser.
            {body && (
              <>
                {" "}
                <button
                  type="button"
                  onClick={() => {
                    setBody(null);
                    setText({ height: "", weight: "" });
                    setPicked(null);
                    panel.current?.querySelector("input")?.focus();
                  }}
                  className="underline underline-offset-2 hover:text-white"
                >
                  Forget it
                </button>
              </>
            )}
          </p>
        )}
      </div>
    </div>
  );
}
