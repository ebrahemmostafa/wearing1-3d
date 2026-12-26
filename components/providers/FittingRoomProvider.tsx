"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { usePersistentState } from "@/lib/use-persistent-state";
import { flyToMannequin } from "@/lib/fly";
import { singleTop, wear, type FittingState } from "@/lib/outfit";
import { getProduct } from "@/lib/store";
import type { Product } from "@/lib/types";
import { baseId } from "@/lib/variants";

interface FittingRoomContextValue extends FittingState {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  /** The worn colour of this product ("hoodie~navy"), or undefined when it is not on the mannequin. */
  worn: (id: string) => string | undefined;
  /** Changes the colour of a piece that is on the mannequin. */
  recolor: (ref: string) => void;
  tryOn: (product: Product, source?: HTMLElement | null) => void;
  remove: (id: string) => void;
  reset: () => void;
}

const FittingRoomContext = createContext<FittingRoomContextValue | null>(null);
const EMPTY: FittingState = { outfit: {}, order: [] };

export function FittingRoomProvider({ children }: { children: React.ReactNode }) {
  const [saved, setSaved] = usePersistentState<FittingState>("vanta.fitting-room", EMPTY);
  const state = useMemo(() => singleTop(saved), [saved]);
  const setState = useCallback(
    (update: (prev: FittingState) => FittingState) => setSaved((prev) => update(singleTop(prev))),
    [setSaved],
  );
  const [isOpen, setOpen] = useState(false);

  const tryOn = useCallback(
    (product: Product, source?: HTMLElement | null) => {
      setState((prev) => wear(prev, product));
      // Desktop keeps the panel open beside the grid. On mobile the piece flies to the floating button.
      if (window.matchMedia("(min-width: 1024px)").matches) setOpen(true);
      flyToMannequin(source, product.image);
    },
    [setState],
  );

  const recolor = useCallback(
    (ref: string) =>
      setState((prev) => {
        const slot = getProduct(ref)?.layer;
        const current = slot && prev.outfit[slot];
        if (!current || current === ref || baseId(current) !== baseId(ref)) return prev;
        return { outfit: { ...prev.outfit, [slot]: ref }, order: prev.order.map((id) => (id === current ? ref : id)) };
      }),
    [setState],
  );

  const remove = useCallback(
    (id: string) =>
      setState((prev) => {
        const slot = getProduct(id)?.layer;
        if (!slot || prev.outfit[slot] !== id) return prev;
        const outfit = { ...prev.outfit };
        delete outfit[slot];
        return { outfit, order: prev.order.filter((x) => x !== id) };
      }),
    [setState],
  );

  const value = useMemo<FittingRoomContextValue>(
    () => ({
      ...state,
      isOpen,
      open: () => setOpen(true),
      close: () => setOpen(false),
      worn: (id) => Object.values(state.outfit).find((ref) => baseId(ref) === baseId(id)),
      recolor,
      tryOn,
      remove,
      reset: () => setState(() => EMPTY),
    }),
    [state, isOpen, tryOn, recolor, remove, setState],
  );

  return <FittingRoomContext.Provider value={value}>{children}</FittingRoomContext.Provider>;
}

export function useFittingRoom() {
  const ctx = useContext(FittingRoomContext);
  if (!ctx) throw new Error("useFittingRoom must be used inside <FittingRoomProvider>");
  return ctx;
}
