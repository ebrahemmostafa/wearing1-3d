"use client";
/* eslint-disable react-hooks/set-state-in-effect -- this hook syncs UI state with an async generator */

import { useEffect, useState } from "react";
import { outfitKey } from "@/lib/outfit";
import type { Outfit } from "@/lib/types";

/** Every look generated in this tab, keyed by outfit. The server keeps its own cache too. */
const clientCache = new Map<string, string>();
let statusPromise: Promise<{ enabled: boolean }> | null = null;
const getStatus = () =>
  (statusPromise ??= fetch("/api/try-on")
    .then((r) => r.json())
    .catch(() => ({ enabled: false })));

export type StageDisplay =
  | { mode: "empty" }
  | { mode: "ai"; src: string }
  | { mode: "cutouts"; outfit: Outfit };

export interface OutfitImageState {
  display: StageDisplay;
  loading: boolean;
  aiEnabled: boolean | null;
  notice: string | null;
}

/**
 * Turns the current outfit into what the stage should show.
 * - With an API key: asks /api/try-on for a dressed mannequin (keeps the previous look on screen, dimmed, while loading).
 * - Without one, or if generation fails: layers the transparent cut-outs on the mannequin.
 */
export function useOutfitImage(outfit: Outfit): OutfitImageState {
  const key = outfitKey(outfit);
  const [aiEnabled, setAiEnabled] = useState<boolean | null>(null);
  const [aiImage, setAiImage] = useState<{ key: string; src: string } | null>(null);
  const [cutoutOutfit, setCutoutOutfit] = useState<Outfit>(outfit);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    getStatus().then((s) => alive && setAiEnabled(!!s.enabled));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (aiEnabled === null) return;
    setNotice(null);

    if (!key) {
      setLoading(false);
      setCutoutOutfit({});
      setAiImage(null);
      return;
    }

    // Quick preview: brief loading state so every change feels the same, then show the layered cut-outs.
    if (!aiEnabled) {
      setLoading(true);
      const t = setTimeout(() => {
        setCutoutOutfit(outfit);
        setLoading(false);
      }, 420);
      return () => clearTimeout(t);
    }

    const hit = clientCache.get(key);
    if (hit) {
      setAiImage({ key, src: hit });
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    // Short debounce so tapping several pieces quickly only generates the final look.
    const t = setTimeout(async () => {
      try {
        const res = await fetch("/api/try-on", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ outfit }),
        });
        const data = (await res.json()) as { image?: string; error?: string };
        if (!res.ok || !data.image) throw new Error(data.error || "Generation failed");
        clientCache.set(key, data.image); // cache even if the shopper has moved on
        if (cancelled) return;
        setAiImage({ key, src: data.image });
        setFailedKey(null);
      } catch (err) {
        if (cancelled) return;
        setFailedKey(key);
        setCutoutOutfit(outfit);
        setNotice(`${(err as Error).message}. Showing a quick preview instead.`);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` captures everything in `outfit`
  }, [key, aiEnabled]);

  let display: StageDisplay = { mode: "empty" };
  if (!key && !loading) display = { mode: "empty" };
  else if (aiEnabled && failedKey !== key) {
    // While the first look is generating there is nothing to show yet but the bare mannequin.
    if (aiImage) display = { mode: "ai", src: aiImage.src };
  } else if (Object.keys(cutoutOutfit).length) display = { mode: "cutouts", outfit: cutoutOutfit };

  return { display, loading, aiEnabled, notice };
}
