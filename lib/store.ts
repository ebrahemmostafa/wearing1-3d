import data from "@/data/store.json";
import type { Brand, Product, StoreData } from "./types";

const store = data as StoreData;

export const brand: Brand = store.brand;
export const categories: string[] = store.categories;
export const products: Product[] = store.products;

const byId = new Map(products.map((p) => [p.id, p]));
export const getProduct = (id: string): Product | undefined => byId.get(id);

export const isOnSale = (p: Product) => !!p.compareAtPrice && p.compareAtPrice > p.price;

export const formatPrice = (amount: number) =>
  new Intl.NumberFormat(brand.locale, {
    style: "currency",
    currency: brand.currency,
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
