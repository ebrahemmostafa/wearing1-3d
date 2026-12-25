import type { Product } from "./types";

/**
 * Colour variants. A product in its original colour is referred to by its id ("hoodie"); another colour by
 * "<id>~<colour id>" ("hoodie~navy"). The cart, the outfit and the APIs all store that one string.
 */
const SEP = "~";

export const baseId = (ref: string) => ref.split(SEP)[0];

/** The product as it looks in the referred colour, or undefined if there is no such product or colour. */
export function resolveRef(ref: unknown, find: (id: string) => Product | undefined): Product | undefined {
  if (typeof ref !== "string") return undefined;
  const [id, colorId, ...rest] = ref.split(SEP);
  const product = find(id);
  if (!product || rest.length) return undefined;
  if (colorId === undefined) return product;
  const color = product.colors?.find((c) => c.id === colorId);
  if (!color) return undefined;
  return { ...product, id: ref, variant: color.id, color: color.name, swatch: color.swatch, image: color.image, cutout: color.cutout };
}

export interface ColorChoice {
  ref: string;
  name: string;
  swatch: string;
}

/** Every colour of a product, original first. Empty when it only comes in one. */
export function colorChoices(product: Product): ColorChoice[] {
  if (!product.colors?.length) return [];
  return [
    { ref: product.id, name: product.color ?? "Original", swatch: product.swatch ?? "#888888" },
    ...product.colors.map((c) => ({ ref: `${product.id}${SEP}${c.id}`, name: c.name, swatch: c.swatch })),
  ];
}
