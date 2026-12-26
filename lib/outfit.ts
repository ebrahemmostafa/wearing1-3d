import type { Outfit, Product, Slot } from "./types";

/** Base mannequin photo (848×1264, light studio background). Cut-outs are aligned to it. */
export const MANNEQUIN_SRC = "/mannequin.png";

/** Draw order on the mannequin, bottom-most first. */
export const SLOT_ORDER: Slot[] = ["bottom", "shoes", "top", "outer", "hat"];

export const SLOT_LABEL: Record<Slot, string> = {
  top: "Top",
  outer: "Jacket",
  bottom: "Bottom",
  shoes: "Shoes",
  hat: "Hat",
};

/** What is on the mannequin, and the product ids in the order they were added. */
export interface FittingState {
  outfit: Outfit;
  order: string[];
}

/** A top and a jacket share the torso: only one is worn at a time, never one over the other. */
const TORSO: Partial<Record<Slot, Slot>> = { top: "outer", outer: "top" };

/** Puts a piece on. It replaces the piece in its slot, and a jacket and a top replace each other. */
export function wear(state: FittingState, product: Pick<Product, "id" | "layer">): FittingState {
  const other = TORSO[product.layer];
  const replaced = [state.outfit[product.layer], other && state.outfit[other]];
  if (replaced[0] === product.id && !replaced[1]) return state;
  const outfit: Outfit = { ...state.outfit, [product.layer]: product.id };
  if (other) delete outfit[other];
  return { outfit, order: [...state.order.filter((id) => id !== product.id && !replaced.includes(id)), product.id] };
}

/** Looks saved before jackets replaced tops can hold both: keep the one added last. */
export function singleTop(state: FittingState): FittingState {
  const { top, outer } = state.outfit;
  if (!top || !outer) return state;
  const dropped: Slot = state.order.indexOf(top) > state.order.indexOf(outer) ? "outer" : "top";
  const outfit = { ...state.outfit };
  delete outfit[dropped];
  return { outfit, order: state.order.filter((id) => id !== state.outfit[dropped]) };
}

/** Stable key for an outfit: the same look always gives the same key, whatever order it was built in. */
export const outfitKey = (outfit: Outfit) =>
  SLOT_ORDER.filter((s) => outfit[s]).map((s) => `${s}:${outfit[s]}`).join("|");

export const outfitIds = (outfit: Outfit) => SLOT_ORDER.map((s) => outfit[s]).filter(Boolean) as string[];

/** Where a product photo goes when it has no aligned cut-out (percent of the 2:3 stage). */
export const SLOT_BOX: Record<Slot, { left: number; top: number; width: number; height: number }> = {
  hat: { left: 40, top: 4, width: 20, height: 11 },
  top: { left: 30, top: 19, width: 40, height: 33 },
  outer: { left: 28, top: 19, width: 44, height: 36 },
  bottom: { left: 38, top: 48, width: 24, height: 43 },
  shoes: { left: 40, top: 87, width: 20, height: 9 },
};
