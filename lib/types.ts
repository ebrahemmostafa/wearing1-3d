export type Slot = "top" | "outer" | "bottom" | "shoes" | "hat";

/** Another colour of a product. The original colour is the product itself. */
export interface ProductColor {
  id: string;
  name: string;
  /** Colour of the round button. */
  swatch: string;
  image: string;
  cutout?: string | null;
  /** Used by scripts/recolor.py to make `image` and `cutout`. Leave out when you have real photos. */
  tint?: string;
}

/** Body measurements each size is made for, smallest size first. */
export interface SizeGuide {
  measure: "chest" | "waist";
  /** upTo: largest chest/waist in cm · height: tallest wearer in cm */
  sizes: { size: string; upTo: number; height: number }[];
}

export interface Product {
  /** On a colour variant: "<product id>~<colour id>". */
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
  swatch?: string;
  /** Other colours it comes in. */
  colors?: ProductColor[];
  /** Set by getProduct() when this is one of `colors`. */
  variant?: string;
  /** Only for a piece that is cut differently from the rest of its layer. */
  sizeGuide?: SizeGuide;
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
  /** By layer. Layers without one (shoes, hats) get no recommendation. */
  sizeGuides: Record<string, SizeGuide>;
  products: Product[];
}

export type Outfit = Partial<Record<Slot, string>>;

export interface CartLine {
  /** Product id, with the colour: "hoodie" or "hoodie~navy". */
  id: string;
  size: string;
  qty: number;
}
