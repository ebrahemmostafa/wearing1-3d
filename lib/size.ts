import type { Product, SizeGuide } from "./types";

export interface Body {
  /** cm */
  height: number;
  /** kg */
  weight: number;
}

export const BODY_LIMITS = { height: { min: 130, max: 220 }, weight: { min: 35, max: 200 } } as const;

/** Reads a typed measurement. Accepts Arabic digits and a decimal comma. Null when it is not a usable number. */
export function parseMeasure(text: string, kind: keyof Body): number | null {
  const plain = text
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[,٫]/g, ".");
  if (!/^\d+(\.\d+)?$/.test(plain)) return null;
  const n = Number(plain);
  return n >= BODY_LIMITS[kind].min && n <= BODY_LIMITS[kind].max ? n : null;
}

/** Saved data can be anything, so check it before use. */
export const isBody = (b: unknown): b is Body => {
  const { height, weight } = (b ?? {}) as Partial<Body>;
  return typeof height === "number" && typeof weight === "number" && parseMeasure(`${height}`, "height") !== null && parseMeasure(`${weight}`, "weight") !== null;
};

/** Typical adult chest and waist (cm) for a height and weight. An estimate: two people of the same build still differ by a few cm. */
export function estimateBody({ height, weight }: Body) {
  const bmi = weight / (height / 100) ** 2;
  return {
    chest: 98 + 1.9 * (bmi - 23.7) + 0.2 * (height - 178),
    waist: 84 + 2.3 * (bmi - 23.7) + 0.1 * (height - 178),
  };
}

export interface SizeAdvice {
  size: string;
  /** good: fits · between: `alt` (one up) is a looser option · loose / tight: nearest size this product comes in */
  fit: "good" | "between" | "loose" | "tight";
  alt?: string;
}

/** Closer than this (cm) to the top of a size counts as between two sizes. */
const BETWEEN = 1.5;

/** The size of this product to buy, or null when height and weight can't tell (hats, shoes). */
export function recommendSize(product: Product, guides: Record<string, SizeGuide>, body: Body): SizeAdvice | null {
  const guide = product.sizeGuide ?? guides[product.layer];
  if (!guide) return null;
  const steps = guide.sizes;
  const stocked = steps.map((s, i) => (product.sizes.includes(s.size) ? i : -1)).filter((i) => i >= 0);
  if (!stocked.length) return null;

  const girth = estimateBody(body)[guide.measure];
  const firstFit = (fits: (s: SizeGuide["sizes"][number]) => boolean) => {
    const i = steps.findIndex(fits);
    return i === -1 ? steps.length : i;
  };
  const byGirth = firstFit((s) => girth <= s.upTo);
  // Tall and slim: go up for length, but stop one short of the size made for that height.
  const byHeight = firstFit((s) => body.height <= s.height) - 1;
  const ideal = Math.max(byGirth, byHeight);

  const pick = stocked.find((i) => i >= ideal);
  if (pick === undefined) return { size: steps[stocked[stocked.length - 1]].size, fit: "tight" };
  const size = steps[pick].size;
  if (pick > ideal) return { size, fit: "loose" };
  const next = stocked.find((i) => i > pick);
  if (next !== undefined && pick === byGirth && steps[pick].upTo - girth < BETWEEN) return { size, fit: "between", alt: steps[next].size };
  return { size, fit: "good" };
}
