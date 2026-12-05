"use client";

import Image from "next/image";
import { useRef } from "react";
import { formatPrice, isOnSale } from "@/lib/store";
import type { Product } from "@/lib/types";
import { useCart } from "./providers/CartProvider";
import { useWishlist } from "./providers/WishlistProvider";
import { useFittingRoom } from "./providers/FittingRoomProvider";
import { BagPlusIcon, CheckIcon, HangerIcon, HeartIcon } from "./icons";
import { Stars } from "./Stars";

export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const imageRef = useRef<HTMLDivElement>(null);
  const cart = useCart();
  const wishlist = useWishlist();
  const fitting = useFittingRoom();
  const sale = isOnSale(product);
  const liked = wishlist.has(product.id);
  const wearing = fitting.isWearing(product.id);

  return (
    <article className="group flex flex-col rounded-3xl border border-line bg-surface p-2.5 transition duration-300 hover:-translate-y-0.5 hover:border-white/15 hover:shadow-[0_24px_60px_-24px_rgba(0,0,0,.8)]">
      <div ref={imageRef} className="relative aspect-square overflow-hidden rounded-2xl bg-black">
        <Image
          src={product.image}
          alt={product.name}
          fill
          preload={priority}
          sizes="(min-width:1280px) 22vw, (min-width:768px) 30vw, 48vw"
          className="object-cover transition duration-700 group-hover:scale-[1.04]"
        />
        <div className="absolute left-2.5 top-2.5 flex gap-1.5">
          {sale && <span className="rounded-full bg-accent px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-accent-fg">Sale</span>}
          {product.isNew && !sale && (
            <span className="rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-black">New</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => wishlist.toggle(product.id)}
          aria-pressed={liked}
          aria-label={liked ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          className={`absolute right-2.5 top-2.5 grid size-9 place-items-center rounded-full backdrop-blur transition active:scale-90 ${
            liked ? "bg-accent text-accent-fg" : "bg-black/50 text-white hover:bg-black/70"
          }`}
        >
          <HeartIcon size={17} filled={liked} />
        </button>
        {wearing && (
          <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-medium backdrop-blur">
            <CheckIcon size={12} className="text-accent" /> In fitting room
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col px-1.5 pb-1 pt-3">
        <Stars rating={product.rating} reviews={product.reviews} />
        <h3 className="mt-1.5 font-medium leading-snug">{product.name}</h3>
        <div className="mt-1 flex items-baseline gap-2">
          <span className={`font-semibold ${sale ? "text-accent" : ""}`}>{formatPrice(product.price)}</span>
          {sale && <span className="text-sm text-white/40 line-through">{formatPrice(product.compareAtPrice!)}</span>}
        </div>

        <div className="mt-3.5 flex gap-2">
          <button
            type="button"
            onClick={() => fitting.tryOn(product, imageRef.current)}
            title="Try on in the fitting room"
            className={`inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full border text-sm font-medium transition active:scale-[.97] ${
              wearing ? "border-accent bg-accent-soft text-white" : "border-line text-white/85 hover:border-accent/60 hover:bg-accent-soft"
            }`}
          >
            <HangerIcon size={18} />
            {wearing ? "Wearing" : "Try on"}
          </button>
          <button
            type="button"
            onClick={() => cart.add(product.id)}
            aria-label={`Add ${product.name} to cart`}
            title="Add to cart"
            className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-accent-fg transition hover:brightness-110 active:scale-90"
          >
            <BagPlusIcon size={18} />
          </button>
        </div>
      </div>
    </article>
  );
}
