"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";
import { brand, formatPrice, getProduct } from "@/lib/store";
import { computeTotals } from "@/lib/pricing";
import { useCart } from "./providers/CartProvider";
import { useSize } from "./providers/SizeProvider";
import { BagIcon, CloseIcon, MinusIcon, PlusIcon } from "./icons";

export function CartDrawer() {
  const cart = useCart();
  const { adviceFor } = useSize();
  const { subtotal, freeShipping } = computeTotals(cart.lines);
  const toFree = Math.max(0, brand.freeShippingThreshold - subtotal);

  useEffect(() => {
    if (!cart.isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && cart.close();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [cart]);

  if (!cart.isOpen) return null;

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Shopping bag">
      <div className="absolute inset-0 bg-black/60 animate-fade-in" onClick={cart.close} />
      <div className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-line bg-bg shadow-2xl animate-slide-in-right">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="font-display text-xl font-bold">
            Your bag <span className="text-white/40">({cart.count})</span>
          </h2>
          <button type="button" onClick={cart.close} aria-label="Close bag" className="grid size-10 place-items-center rounded-full hover:bg-white/5">
            <CloseIcon />
          </button>
        </div>

        {cart.lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
            <span className="grid size-16 place-items-center rounded-full bg-surface-2 text-white/50">
              <BagIcon size={28} />
            </span>
            <p className="font-display text-lg font-bold">Your bag is empty</p>
            <p className="text-sm text-white/50">Build a look in the fitting room, then add the whole outfit in one tap.</p>
            <Link href="/shop" onClick={cart.close} className="mt-2 h-11 rounded-full bg-accent px-6 text-sm font-semibold leading-[2.75rem] text-accent-fg">
              Continue shopping
            </Link>
          </div>
        ) : (
          <>
            <div className="border-b border-line px-5 py-3.5">
              <p className="text-xs text-white/60">
                {freeShipping ? "You've unlocked free shipping." : `You're ${formatPrice(toFree)} away from free shipping.`}
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${Math.min(100, (subtotal / brand.freeShippingThreshold) * 100)}%` }} />
              </div>
            </div>

            <ul className="scrollbar-thin flex-1 divide-y divide-line overflow-y-auto px-5">
              {cart.lines.map((line) => {
                const p = getProduct(line.id);
                if (!p) return null;
                const yours = adviceFor(line.id)?.size;
                return (
                  <li key={`${line.id}-${line.size}`} className="flex gap-4 py-4 animate-fade-in">
                    <div className="relative size-24 shrink-0 overflow-hidden rounded-2xl border border-line">
                      <Image src={p.image} alt={p.name} fill sizes="96px" className="object-cover" />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{p.name}</p>
                          <p className="text-xs text-white/45">
                            {p.color}
                            {yours && yours !== line.size && ` · Your size is ${yours}`}
                          </p>
                        </div>
                        <p className="font-semibold tabular-nums">{formatPrice(p.price * line.qty)}</p>
                      </div>
                      <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                        <div className="flex items-center gap-2">
                          {p.sizes.length > 1 ? (
                            <select
                              aria-label={`Size for ${p.name}`}
                              value={line.size}
                              onChange={(e) => cart.setSize(line.id, line.size, e.target.value)}
                              className="h-8 rounded-full border border-line bg-surface px-3 text-xs outline-none focus:border-accent/70"
                            >
                              {p.sizes.map((s) => (
                                <option key={s} value={s} className="bg-neutral-900">
                                  {s}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-xs text-white/45">{line.size}</span>
                          )}
                          <div className="flex h-8 items-center rounded-full border border-line">
                            <button type="button" aria-label="Decrease quantity" onClick={() => cart.setQty(line.id, line.size, line.qty - 1)} className="grid size-8 place-items-center text-white/70 hover:text-white">
                              <MinusIcon size={14} />
                            </button>
                            <span className="w-5 text-center text-sm tabular-nums">{line.qty}</span>
                            <button type="button" aria-label="Increase quantity" onClick={() => cart.setQty(line.id, line.size, line.qty + 1)} className="grid size-8 place-items-center text-white/70 hover:text-white">
                              <PlusIcon size={14} />
                            </button>
                          </div>
                        </div>
                        <button type="button" onClick={() => cart.remove(line.id, line.size)} className="text-xs text-white/40 underline-offset-4 hover:text-white hover:underline">
                          Remove
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="space-y-3 border-t border-line p-5">
              <div className="flex items-center justify-between">
                <span className="text-white/60">Subtotal</span>
                <span className="text-lg font-semibold tabular-nums">{formatPrice(subtotal)}</span>
              </div>
              <p className="text-xs text-white/40">Shipping and taxes calculated at checkout.</p>
              <Link
                href="/checkout"
                onClick={cart.close}
                className="flex h-12 items-center justify-center rounded-full bg-accent font-semibold text-accent-fg transition hover:brightness-110 active:scale-[.98]"
              >
                Checkout
              </Link>
              <button type="button" onClick={cart.close} className="w-full text-center text-sm text-white/50 hover:text-white">
                Continue shopping
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
