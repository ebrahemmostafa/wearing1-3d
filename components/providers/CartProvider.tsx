"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { usePersistentState } from "@/lib/use-persistent-state";
import { getProduct } from "@/lib/store";
import type { CartLine } from "@/lib/types";

interface CartContextValue {
  lines: CartLine[];
  count: number;
  isOpen: boolean;
  open: () => void;
  close: () => void;
  add: (id: string, opts?: { size?: string; qty?: number; silent?: boolean }) => void;
  addMany: (ids: string[]) => void;
  setQty: (id: string, size: string, qty: number) => void;
  setSize: (id: string, from: string, to: string) => void;
  remove: (id: string, size: string) => void;
  clear: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

/** Default size: the middle of the product's range (M for apparel). */
export const defaultSize = (id: string) => {
  const sizes = getProduct(id)?.sizes ?? ["One size"];
  return sizes.includes("M") ? "M" : sizes[Math.floor((sizes.length - 1) / 2)];
};

function addLine(lines: CartLine[], id: string, size: string, qty: number) {
  const i = lines.findIndex((l) => l.id === id && l.size === size);
  if (i === -1) return [...lines, { id, size, qty }];
  return lines.map((l, j) => (j === i ? { ...l, qty: Math.min(99, l.qty + qty) } : l));
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = usePersistentState<CartLine[]>("vanta.cart", []);
  const [isOpen, setOpen] = useState(false);

  const add = useCallback<CartContextValue["add"]>(
    (id, opts = {}) => {
      if (!getProduct(id)) return;
      setLines((prev) => addLine(prev, id, opts.size ?? defaultSize(id), opts.qty ?? 1));
      if (!opts.silent) setOpen(true);
    },
    [setLines],
  );

  const addMany = useCallback(
    (ids: string[]) => {
      setLines((prev) => ids.reduce((acc, id) => (getProduct(id) ? addLine(acc, id, defaultSize(id), 1) : acc), prev));
      setOpen(true);
    },
    [setLines],
  );

  const setQty = useCallback(
    (id: string, size: string, qty: number) =>
      setLines((prev) =>
        qty <= 0
          ? prev.filter((l) => !(l.id === id && l.size === size))
          : prev.map((l) => (l.id === id && l.size === size ? { ...l, qty: Math.min(99, qty) } : l)),
      ),
    [setLines],
  );

  const setSize = useCallback(
    (id: string, from: string, to: string) =>
      setLines((prev) => {
        const line = prev.find((l) => l.id === id && l.size === from);
        if (!line || from === to) return prev;
        return addLine(prev.filter((l) => l !== line), id, to, line.qty);
      }),
    [setLines],
  );

  const remove = useCallback(
    (id: string, size: string) => setLines((prev) => prev.filter((l) => !(l.id === id && l.size === size))),
    [setLines],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      count: lines.reduce((n, l) => n + l.qty, 0),
      isOpen,
      open: () => setOpen(true),
      close: () => setOpen(false),
      add,
      addMany,
      setQty,
      setSize,
      remove,
      clear: () => setLines([]),
    }),
    [lines, isOpen, add, addMany, setQty, setSize, remove, setLines],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
