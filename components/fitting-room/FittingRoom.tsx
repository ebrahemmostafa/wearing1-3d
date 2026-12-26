"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { SLOT_LABEL } from "@/lib/outfit";
import { formatPrice, getProduct } from "@/lib/store";
import { baseId, colorChoices } from "@/lib/variants";
import { useFittingRoom } from "../providers/FittingRoomProvider";
import { useCart } from "../providers/CartProvider";
import { useSize } from "../providers/SizeProvider";
import { ColorSwatches } from "../ColorSwatches";
import { BagPlusIcon, CloseIcon, HangerIcon, ResetIcon, RulerIcon, SparkleIcon, ZoomIcon } from "../icons";
import { MannequinStage } from "./MannequinStage";
import { useOutfitImage } from "./useOutfitImage";

export function FittingRoom() {
  const fitting = useFittingRoom();
  if (!fitting.isOpen) return null;
  return <FittingRoomPanel />;
}

function FittingRoomPanel() {
  const fitting = useFittingRoom();
  const cart = useCart();
  const sizing = useSize();
  const { display, loading, aiEnabled, notice } = useOutfitImage(fitting.outfit);
  const [zoom, setZoom] = useState(false);

  const picks = fitting.order.map(getProduct).filter((p) => !!p);
  const total = picks.reduce((sum, p) => sum + p.price, 0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || sizing.finder) return;
      if (zoom) setZoom(false);
      else if (!window.matchMedia("(min-width: 1024px)").matches) fitting.close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoom, fitting, sizing.finder]);

  return (
    <>
      {/* Mobile: full-screen sheet with backdrop. Desktop: panel pinned on the left while you browse. */}
      <div className="fixed inset-0 z-40 bg-black/60 animate-fade-in lg:hidden" onClick={fitting.close} aria-hidden />
      <aside
        aria-label="Fitting room"
        className="fixed inset-x-0 bottom-0 top-10 z-50 flex flex-col rounded-t-3xl border-t border-line bg-bg animate-slide-up lg:inset-auto lg:bottom-0 lg:left-0 lg:top-16 lg:z-30 lg:w-[var(--panel-w)] lg:animate-fade-in lg:rounded-none lg:border-r lg:border-t-0 lg:bg-bg/95 lg:backdrop-blur-xl"
      >
        <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-5">
          <div>
            <h2 className="flex items-center gap-2 font-display text-xl font-bold">
              <HangerIcon size={20} className="text-accent" /> Fitting room
            </h2>
            <p className="mt-0.5 text-xs text-white/50">Add another piece, or swap one for another.</p>
          </div>
          <button type="button" onClick={fitting.close} aria-label="Close fitting room" className="grid size-9 shrink-0 place-items-center rounded-full text-white/70 hover:bg-white/5 hover:text-white">
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="scrollbar-thin flex-1 overflow-y-auto px-5 pb-4">
          <div className="mx-auto w-full" style={{ maxWidth: "min(100%, calc((100dvh - 22rem) * 0.6667))" }}>
            <MannequinStage display={display} loading={loading} flyTarget>
              <button
                type="button"
                onClick={() => setZoom(true)}
                aria-label="View outfit large"
                className="absolute right-2.5 top-2.5 grid size-9 place-items-center rounded-full bg-black/55 text-white backdrop-blur transition hover:bg-black/75"
              >
                <ZoomIcon size={16} />
              </button>
              {aiEnabled !== null && picks.length > 0 && (
                <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-medium text-white backdrop-blur">
                  {aiEnabled ? (
                    <>
                      <SparkleIcon size={11} className="text-accent" /> AI preview
                    </>
                  ) : (
                    "Quick preview"
                  )}
                </span>
              )}
            </MannequinStage>
          </div>
          {notice && <p className="mt-2 text-center text-xs text-amber-300/80">{notice}</p>}

          <div className="mt-5 flex items-center justify-between">
            <h3 className="text-sm font-semibold">
              Your picks <span className="ml-1 rounded-full bg-surface-2 px-2 py-0.5 text-xs font-medium text-white/60">{picks.length} {picks.length === 1 ? "piece" : "pieces"}</span>
            </h3>
            {picks.length > 0 && (
              <button type="button" onClick={fitting.reset} className="inline-flex items-center gap-1.5 text-xs text-white/50 transition hover:text-white">
                <ResetIcon size={14} /> Start over
              </button>
            )}
          </div>

          {picks.length ? (
            <>
              <button
                type="button"
                onClick={() => sizing.openFinder()}
                className="mt-3 flex w-full items-center gap-2.5 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-left text-xs transition hover:border-accent/60"
              >
                <RulerIcon size={16} className="shrink-0 text-accent" />
                {sizing.body ? (
                  <>
                    <span className="flex-1 tabular-nums">
                      {sizing.body.height} cm · {sizing.body.weight} kg
                    </span>
                    <span className="text-white/50">Edit</span>
                  </>
                ) : (
                  <span className="flex-1">Add your height and weight to see your size</span>
                )}
              </button>
              <ul className="mt-1 divide-y divide-line">
                {picks.map((p) => {
                  const advice = sizing.adviceFor(p.id);
                  return (
                    <li key={baseId(p.id)} className="flex items-center gap-3 py-3 animate-rise">
                      <div className="relative size-16 shrink-0 overflow-hidden rounded-xl border border-line">
                        <Image src={p.image} alt="" fill sizes="64px" className="object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{p.name}</p>
                        <p className="truncate text-[11px] text-white/45">
                          {SLOT_LABEL[p.layer]} · {p.color}
                        </p>
                        <ColorSwatches label={`Colour of ${p.name}`} choices={colorChoices(getProduct(baseId(p.id))!)} value={p.id} onChange={fitting.recolor} />
                      </div>
                      {p.sizes.length > 1 && (advice || p.layer === "shoes") && (
                        <button
                          type="button"
                          onClick={() => sizing.openFinder(p.id)}
                          aria-label={advice ? `Your size in ${p.name}: ${advice.size}` : `Pick a size for ${p.name}`}
                          className="grid h-10 min-w-10 shrink-0 place-items-center rounded-xl bg-accent-soft px-2 text-sm font-bold transition hover:brightness-125"
                        >
                          {advice ? advice.size : <RulerIcon size={16} />}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => fitting.remove(p.id)}
                        aria-label={`Remove ${p.name}`}
                        className="grid size-8 shrink-0 place-items-center rounded-full text-white/50 transition hover:bg-white/5 hover:text-white"
                      >
                        <CloseIcon size={14} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <p className="mt-3 rounded-2xl border border-dashed border-line px-4 py-5 text-center text-xs leading-relaxed text-white/45">
              Tap the <HangerIcon size={13} className="inline -mt-0.5 text-accent" /> hanger on any product to put it on the mannequin.
            </p>
          )}
        </div>

        <div className="border-t border-line p-4">
          <button
            type="button"
            disabled={!picks.length}
            onClick={() => cart.addMany(picks.map((p) => p.id))}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent text-sm font-semibold text-accent-fg transition hover:brightness-110 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <BagPlusIcon size={18} />
            Add the whole outfit to cart{picks.length > 0 && ` · ${formatPrice(total)}`}
          </button>
        </div>
      </aside>

      {zoom && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/85 p-4 backdrop-blur animate-fade-in" role="dialog" aria-modal="true" aria-label="Your outfit" onClick={() => setZoom(false)}>
          <div className="relative h-full max-h-[92dvh] animate-rise" style={{ aspectRatio: "2 / 3", maxWidth: "100%" }} onClick={(e) => e.stopPropagation()}>
            <MannequinStage display={display} loading={loading} className="h-full w-auto shadow-2xl" />
            <button type="button" onClick={() => setZoom(false)} aria-label="Close" className="absolute right-3 top-3 grid size-10 place-items-center rounded-full bg-black/60 text-white backdrop-blur hover:bg-black/80">
              <CloseIcon size={18} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
