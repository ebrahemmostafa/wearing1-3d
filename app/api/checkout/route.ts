import { NextResponse, type NextRequest } from "next/server";
import { computeTotals, type ShippingMethod } from "@/lib/pricing";
import { getProduct } from "@/lib/store";
import type { CartLine } from "@/lib/types";

export const runtime = "nodejs";

interface CheckoutBody {
  lines?: CartLine[];
  shippingMethod?: ShippingMethod;
  contact?: { email?: string; phone?: string };
  address?: { name?: string; line1?: string; line2?: string; city?: string; region?: string; postalCode?: string; country?: string };
}

const required = (v: unknown) => typeof v === "string" && v.trim().length > 0;

/**
 * Creates an order. Payments are a placeholder: this is where you would create a
 * payment session with your provider (Stripe Checkout, PayPal, Adyen…) and return
 * its redirect URL instead of confirming the order straight away. See README → Payments.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as CheckoutBody | null;
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const lines = (body.lines || []).filter(
    (l) => l && getProduct(l.id) && Number.isInteger(l.qty) && l.qty > 0 && l.qty <= 99 && getProduct(l.id)!.sizes.includes(l.size),
  );
  if (!lines.length) return NextResponse.json({ error: "Your bag is empty." }, { status: 400 });

  const { contact = {}, address = {} } = body;
  const email = contact.email?.trim() || "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  for (const field of ["name", "line1", "city", "postalCode", "country"] as const) {
    if (!required(address[field])) return NextResponse.json({ error: "Please complete your shipping address." }, { status: 400 });
  }

  const method: ShippingMethod = body.shippingMethod === "express" ? "express" : "standard";
  const totals = computeTotals(lines, method);

  // ── Payment provider goes here ───────────────────────────────────────────────
  // const session = await stripe.checkout.sessions.create({ line_items: ..., mode: "payment", ... });
  // return NextResponse.json({ redirectUrl: session.url });
  // ─────────────────────────────────────────────────────────────────────────────

  const orderId = `VT-${Date.now().toString(36).toUpperCase()}`;
  return NextResponse.json({ orderId, total: totals.total, email });
}
