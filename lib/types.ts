export type Slot = "top" | "outer" | "bottom" | "shoes" | "hat";

export interface Product {
  id: string;
  name: string;
  price: number;
  /** Original price. When higher than `price` the product is on sale. */
  compareAtPrice?: number | null;
  category: string;
  layer: Slot;
  rating: number;
  reviews: number;
  /** Product photo (square, dark background works best). */
  image: string;
  /** Optional transparent PNG, same size as /mannequin.png and aligned to it, for the no-API-key preview. */
  cutout?: string | null;
  /** Outer layers only: alpha mask of what this piece covers. The top is masked with it while this is worn. */
  coverMask?: string | null;
  color?: string;
  sizes: string[];
  isNew?: boolean;
  addedAt: string;
  /** Used in the AI try-on prompt. */
  description?: string;
}

export interface Brand {
  name: string;
  logo?: string | null;
  tagline: string;
  accentColor: string;
  accentForeground: string;
  backgroundColor: string;
  currency: string;
  locale: string;
  freeShippingThreshold: number;
  shippingFlat: number;
  expressShipping: number;
  taxRate: number;
  hero: {
    eyebrow?: string;
    headline: string;
    subtext: string;
    ctaLabel: string;
    ctaHref: string;
    productIds: string[];
  };
  footer: string;
}

export interface StoreData {
  brand: Brand;
  categories: string[];
  products: Product[];
}

export type Outfit = Partial<Record<Slot, string>>;

export interface CartLine {
  id: string;
  size: string;
  qty: number;
}
