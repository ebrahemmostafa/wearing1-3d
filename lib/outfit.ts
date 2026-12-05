import type { Outfit, Slot } from "./types";

/** Base mannequin photo (848×1264, light studio background). Cut-outs are aligned to it. */
export const MANNEQUIN_SRC = "/mannequin.png";

/** Draw order on the mannequin, bottom-most first. The outer layer always sits over the top. */
export const SLOT_ORDER: Slot[] = ["bottom", "shoes", "top", "outer", "hat"];

export const SLOT_LABEL: Record<Slot, string> = {
  top: "Top",
  outer: "Outer layer",
  bottom: "Bottom",
  shoes: "Shoes",
  hat: "Hat",
};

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
