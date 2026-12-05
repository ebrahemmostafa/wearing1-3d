import { brand, getProduct } from "./store";
import type { CartLine } from "./types";

export type ShippingMethod = "standard" | "express";

/** Totals are always computed from store data, never from prices sent by the browser. */
export function computeTotals(lines: CartLine[], method: ShippingMethod = "standard") {
  const items = lines
    .map((l) => ({ line: l, product: getProduct(l.id) }))
    .filter((x): x is { line: CartLine; product: NonNullable<ReturnType<typeof getProduct>> } => !!x.product);

  const subtotal = items.reduce((sum, { line, product }) => sum + product.price * line.qty, 0);
  const count = items.reduce((sum, { line }) => sum + line.qty, 0);
  const freeShipping = subtotal >= brand.freeShippingThreshold;
  const shipping = count === 0 ? 0 : method === "express" ? brand.expressShipping : freeShipping ? 0 : brand.shippingFlat;
  const tax = Math.round(subtotal * brand.taxRate * 100) / 100;
  const total = Math.round((subtotal + shipping + tax) * 100) / 100;

  return { items, subtotal, shipping, tax, total, count, freeShipping };
}
