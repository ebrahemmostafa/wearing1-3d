import data from "@/data/store.json";
import type { Brand, Product, SizeGuide, StoreData } from "./types";
import { resolveRef } from "./variants";

const store = data as StoreData;

export const brand: Brand = store.brand;
export const categories: string[] = store.categories;
export const sizeGuides: Record<string, SizeGuide> = store.sizeGuides;
export const products: Product[] = store.products;

const byId = new Map(products.map((p) => [p.id, p]));
/** Takes a product id, or an id with a colour ("hoodie~navy"). */
export const getProduct = (ref: string): Product | undefined => resolveRef(ref, (id) => byId.get(id));

export const isOnSale = (p: Product) => !!p.compareAtPrice && p.compareAtPrice > p.price;

export const formatPrice = (amount: number) =>
  new Intl.NumberFormat(brand.locale, {
    style: "currency",
    currency: brand.currency,
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
