"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { isBody, recommendSize, type Body, type SizeAdvice } from "@/lib/size";
import { getProduct, sizeGuides } from "@/lib/store";
import { usePersistentState } from "@/lib/use-persistent-state";

interface SizeContextValue {
  /** The shopper's height and weight. Kept in this browser only. */
  body: Body | null;
  setBody: (body: Body | null) => void;
  /** Which size of this product to buy, or null without measurements or for shoes and hats. */
  adviceFor: (ref: string) => SizeAdvice | null;
  /** The size used when none was picked: the recommended one, else the middle of the range (M for apparel). */
  sizeFor: (ref: string) => string;
  /** The open size finder: for a product, or just to edit the measurements. */
  finder: { ref: string | null } | null;
  openFinder: (ref?: string) => void;
  closeFinder: () => void;
}

const SizeContext = createContext<SizeContextValue | null>(null);

export function SizeProvider({ children }: { children: React.ReactNode }) {
  const [saved, setBody] = usePersistentState<Body | null>("vanta.body", null);
  const [finder, setFinder] = useState<SizeContextValue["finder"]>(null);

  const value = useMemo<SizeContextValue>(() => {
    const body = isBody(saved) ? saved : null;
    const adviceFor = (ref: string) => {
      const product = getProduct(ref);
      return product && body ? recommendSize(product, sizeGuides, body) : null;
    };
    return {
      body,
      setBody,
      adviceFor,
      sizeFor: (ref) => {
        const sizes = getProduct(ref)?.sizes ?? ["One size"];
        return adviceFor(ref)?.size ?? (sizes.includes("M") ? "M" : sizes[Math.floor((sizes.length - 1) / 2)]);
      },
      finder,
      openFinder: (ref) => setFinder({ ref: ref ?? null }),
      closeFinder: () => setFinder(null),
    };
  }, [saved, setBody, finder]);

  return <SizeContext.Provider value={value}>{children}</SizeContext.Provider>;
}

export function useSize() {
  const ctx = useContext(SizeContext);
  if (!ctx) throw new Error("useSize must be used inside <SizeProvider>");
  return ctx;
}
