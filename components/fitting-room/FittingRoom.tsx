"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { SLOT_LABEL } from "@/lib/outfit";
import { formatPrice, getProduct } from "@/lib/store";
import { useFittingRoom } from "../providers/FittingRoomProvider";
import { useCart } from "../providers/CartProvider";
import { BagPlusIcon, CloseIcon, HangerIcon, ResetIcon, SparkleIcon, ZoomIcon } from "../icons";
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
  const { display, loading, aiEnabled, notice } = useOutfitImage(fitting.outfit);
  const [zoom, setZoom] = useState(false);

  const picks = fitting.order.map(getProduct).filter((p) => !!p);
  const total = picks.reduce((sum, p) => sum + p.price, 0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (zoom) setZoom(false);
      else if (!window.matchMedia("(min-width: 1024px)").matches) fitting.close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoom, fitting]);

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
            <p className="mt-0.5 text-xs text-white/50">Add another piece and it goes on top.</p>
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
            <ul className="mt-3 flex flex-wrap gap-2.5">
              {picks.map((p) => (
                <li key={p.id} className="group relative animate-rise" title={`${p.name} · ${SLOT_LABEL[p.layer]}`}>
                  <div className="relative size-16 overflow-hidden rounded-xl border border-line">
                    <Image src={p.image} alt={p.name} fill sizes="64px" className="object-cover" />
                  </div>
                  <span className="mt-1 block w-16 truncate text-center text-[10px] text-white/45">{SLOT_LABEL[p.layer]}</span>
                  <button
                    type="button"
                    onClick={() => fitting.remove(p.id)}
                    aria-label={`Remove ${p.name}`}
                    className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-white text-black shadow transition hover:bg-accent hover:text-accent-fg"
                  >
                    <CloseIcon size={11} strokeWidth={2.6} />
                  </button>
                </li>
              ))}
            </ul>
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
