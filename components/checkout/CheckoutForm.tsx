"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { brand, formatPrice } from "@/lib/store";
import { computeTotals, type ShippingMethod } from "@/lib/pricing";
import { useCart } from "../providers/CartProvider";
import { CheckIcon, LockIcon } from "../icons";

const input =
  "h-12 w-full rounded-xl border border-line bg-surface px-4 text-sm text-white placeholder:text-white/30 outline-none transition focus:border-accent/70 focus:ring-4 focus:ring-accent/15";

function Field({ label, className = "", ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-xs font-medium text-white/60">{label}</span>
      <input className={input} {...props} />
    </label>
  );
}

function Section({ step, title, children }: { step: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-line bg-surface/60 p-5 sm:p-6">
      <h2 className="mb-5 flex items-center gap-3 font-display text-lg font-bold">
        <span className="grid size-7 place-items-center rounded-full bg-accent-soft text-sm text-accent">{step}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export function CheckoutForm() {
  const cart = useCart();
  const [method, setMethod] = useState<ShippingMethod>("standard");
  const [status, setStatus] = useState<"idle" | "submitting" | "error">("idle");
  const [error, setError] = useState("");
  const [order, setOrder] = useState<{ orderId: string; total: number; email: string } | null>(null);
  const totals = computeTotals(cart.lines, method);

  async function onSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) || "");
    setStatus("submitting");
    setError("");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          lines: cart.lines,
          shippingMethod: method,
          contact: { email: get("email"), phone: get("phone") },
          address: {
            name: `${get("firstName")} ${get("lastName")}`.trim(),
            line1: get("line1"),
            line2: get("line2"),
            city: get("city"),
            region: get("region"),
            postalCode: get("postalCode"),
            country: get("country"),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      if (data.redirectUrl) {
        window.location.href = data.redirectUrl; // a real payment provider's hosted checkout
        return;
      }
      setOrder(data);
      cart.clear();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setStatus("error");
      setError((err as Error).message);
      return;
    }
    setStatus("idle");
  }

  if (order) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center animate-rise">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-accent text-accent-fg">
          <CheckIcon size={30} />
        </span>
        <h1 className="mt-6 font-display text-4xl font-extrabold">Thank you!</h1>
        <p className="mt-3 text-white/60">
          Order <span className="font-semibold text-white">{order.orderId}</span> is confirmed. A receipt for {formatPrice(order.total)} is on its way to {order.email}.
        </p>
        <Link href="/shop" className="mt-8 inline-flex h-12 items-center rounded-full bg-accent px-7 font-semibold text-accent-fg">
          Keep shopping
        </Link>
      </div>
    );
  }

  if (!cart.lines.length) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <h1 className="font-display text-3xl font-bold">Your bag is empty</h1>
        <p className="mt-3 text-white/55">Add a few pieces before checking out.</p>
        <Link href="/shop" className="mt-8 inline-flex h-12 items-center rounded-full bg-accent px-7 font-semibold text-accent-fg">
          Shop the merch
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 lg:py-14">
      <h1 className="font-display text-4xl font-extrabold tracking-tight">Checkout</h1>
      <form onSubmit={onSubmit} className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_400px]">
        <div className="space-y-5">
          <Section step={1} title="Contact details">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" className="sm:col-span-2" />
              <Field label="First name" name="firstName" autoComplete="given-name" required />
              <Field label="Last name" name="lastName" autoComplete="family-name" required />
              <Field label="Phone (optional)" name="phone" type="tel" autoComplete="tel" className="sm:col-span-2" />
            </div>
          </Section>

          <Section step={2} title="Shipping address">
            <div className="grid gap-4 sm:grid-cols-6">
              <Field label="Address" name="line1" autoComplete="address-line1" required className="sm:col-span-6" />
              <Field label="Apartment, suite (optional)" name="line2" autoComplete="address-line2" className="sm:col-span-6" />
              <Field label="City" name="city" autoComplete="address-level2" required className="sm:col-span-3" />
              <Field label="State / Region" name="region" autoComplete="address-level1" className="sm:col-span-3" />
              <Field label="Postal code" name="postalCode" autoComplete="postal-code" required className="sm:col-span-2" />
              <Field label="Country" name="country" autoComplete="country-name" required defaultValue="United States" className="sm:col-span-4" />
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {(
                [
                  { id: "standard", label: "Standard", note: "3–5 business days", price: totals.subtotal >= brand.freeShippingThreshold ? 0 : brand.shippingFlat },
                  { id: "express", label: "Express", note: "1–2 business days", price: brand.expressShipping },
                ] as const
              ).map((m) => (
                <label
                  key={m.id}
                  className={`flex cursor-pointer items-center justify-between rounded-2xl border p-4 transition ${
                    method === m.id ? "border-accent bg-accent-soft" : "border-line hover:border-white/20"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <input type="radio" name="shipping" value={m.id} checked={method === m.id} onChange={() => setMethod(m.id)} className="accent-[var(--accent)]" />
                    <span>
                      <span className="block text-sm font-medium">{m.label}</span>
                      <span className="block text-xs text-white/45">{m.note}</span>
                    </span>
                  </span>
                  <span className="text-sm font-semibold">{m.price === 0 ? "Free" : formatPrice(m.price)}</span>
                </label>
              ))}
            </div>
          </Section>

          <Section step={3} title="Payment">
            <div className="rounded-2xl border border-dashed border-accent/40 bg-accent-soft/40 p-5">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <LockIcon size={16} className="text-accent" /> Payment provider not connected yet
              </p>
              <p className="mt-2 text-sm leading-relaxed text-white/55">
                This is a placeholder. Connect Stripe, PayPal or another provider in <code className="rounded bg-black/40 px-1.5 py-0.5 text-xs">app/api/checkout/route.ts</code>. Until then, placing an order simply confirms it without charging.
              </p>
            </div>
          </Section>
        </div>

        <aside className="rounded-3xl border border-line bg-surface p-5 sm:p-6 lg:sticky lg:top-24">
          <h2 className="font-display text-lg font-bold">Order summary</h2>
          <ul className="mt-4 space-y-4">
            {totals.items.map(({ line, product }) => (
              <li key={`${line.id}-${line.size}`} className="flex items-center gap-3">
                <div className="relative size-16 shrink-0 overflow-hidden rounded-xl border border-line">
                  <Image src={product.image} alt={product.name} fill sizes="64px" className="object-cover" />
                  <span className="absolute right-1 top-1 grid min-w-5 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold leading-5 text-accent-fg">{line.qty}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{product.name}</p>
                  <p className="text-xs text-white/45">{product.color ? `${product.color} · ` : ""}Size {line.size}</p>
                </div>
                <p className="text-sm font-semibold tabular-nums">{formatPrice(product.price * line.qty)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-6 space-y-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between text-white/60">
              <dt>Subtotal</dt>
              <dd className="tabular-nums">{formatPrice(totals.subtotal)}</dd>
            </div>
            <div className="flex justify-between text-white/60">
              <dt>Shipping</dt>
              <dd className="tabular-nums">{totals.shipping === 0 ? "Free" : formatPrice(totals.shipping)}</dd>
            </div>
            {totals.tax > 0 && (
              <div className="flex justify-between text-white/60">
                <dt>Tax</dt>
                <dd className="tabular-nums">{formatPrice(totals.tax)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-line pt-3 text-base font-semibold">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatPrice(totals.total)}</dd>
            </div>
          </dl>
          {status === "error" && <p className="mt-4 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
          <button
            type="submit"
            disabled={status === "submitting"}
            className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent font-semibold text-accent-fg transition hover:brightness-110 active:scale-[.98] disabled:opacity-60"
          >
            {status === "submitting" ? <span className="size-5 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <LockIcon size={16} />}
            Place order · {formatPrice(totals.total)}
          </button>
        </aside>
      </form>
    </div>
  );
}
