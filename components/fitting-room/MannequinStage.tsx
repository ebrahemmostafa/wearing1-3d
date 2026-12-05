/* eslint-disable @next/next/no-img-element -- generated data URLs and stacked layers are plain <img> */
import { MANNEQUIN_SRC, SLOT_BOX, SLOT_ORDER } from "@/lib/outfit";
import { getProduct } from "@/lib/store";
import type { StageDisplay } from "./useOutfitImage";

/** Presentational: draws whatever useOutfitImage decided, plus the loading veil. */
export function MannequinStage({
  display,
  loading,
  className = "",
  flyTarget = false,
  children,
}: {
  display: StageDisplay;
  loading: boolean;
  className?: string;
  flyTarget?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div
      data-fly-target={flyTarget ? "stage" : undefined}
      className={`relative aspect-[2/3] overflow-hidden rounded-2xl bg-[#d8d8d7] shadow-inner ${className}`}
    >
      {display.mode === "ai" ? (
        <img key={display.src.slice(-48)} src={display.src} alt="Mannequin wearing your outfit" className="absolute inset-0 size-full object-cover animate-fade-in" />
      ) : (
        <>
          <img src={MANNEQUIN_SRC} alt={display.mode === "empty" ? "Empty mannequin" : "Mannequin wearing your outfit"} className="absolute inset-0 size-full object-cover" />
          {display.mode === "cutouts" &&
            SLOT_ORDER.map((slot) => {
              const product = display.outfit[slot] ? getProduct(display.outfit[slot]!) : undefined;
              if (!product) return null;
              if (product.cutout) {
                // Under a closed outer layer the top only shows where the jacket covers it or below its hem.
                const cover = slot === "top" && display.outfit.outer ? getProduct(display.outfit.outer)?.coverMask : null;
                const mask = cover
                  ? { maskImage: `url(${cover})`, WebkitMaskImage: `url(${cover})`, maskSize: "cover", WebkitMaskSize: "cover", maskPosition: "center", WebkitMaskPosition: "center" }
                  : undefined;
                return <img key={slot} src={product.cutout} alt="" style={mask} className="absolute inset-0 size-full object-cover animate-fade-in" />;
              }
              // No aligned cut-out: place the product photo in its slot.
              const box = SLOT_BOX[slot];
              return (
                <img
                  key={slot}
                  src={product.image}
                  alt=""
                  className="absolute rounded-xl object-cover shadow-lg animate-fade-in"
                  style={{ left: `${box.left}%`, top: `${box.top}%`, width: `${box.width}%`, height: `${box.height}%` }}
                />
              );
            })}
        </>
      )}

      <div
        aria-hidden={!loading}
        className={`absolute inset-0 grid place-items-center bg-black/45 backdrop-blur-[2px] transition-opacity duration-300 ${loading ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        <div className="flex flex-col items-center gap-3 text-white">
          <span className="size-10 animate-spin rounded-full border-[3px] border-white/25 border-t-accent" />
          <span className="text-xs font-medium tracking-wide" role="status">
            {loading ? "Dressing your mannequin…" : ""}
          </span>
        </div>
      </div>
      {children}
    </div>
  );
}
