"use client";

import { useFittingRoom } from "../providers/FittingRoomProvider";
import { HangerIcon } from "../icons";

/** Floating button that opens the fitting room (the main way in on phones). Items fly into it when the panel is closed. */
export function MobileTryOnButton() {
  const fitting = useFittingRoom();
  const count = fitting.order.length;
  if (fitting.isOpen) return null;
  return (
    <button
      type="button"
      data-fly-target="fab"
      onClick={fitting.open}
      className="fixed bottom-5 right-5 z-40 inline-flex h-14 items-center gap-2 rounded-full bg-accent pl-5 pr-4 font-semibold text-accent-fg shadow-[0_14px_40px_-8px_var(--accent)] transition active:scale-95"
    >
      <HangerIcon size={20} />
      Try it on
      <span className="grid min-w-6 place-items-center rounded-full bg-black/25 px-1.5 text-xs leading-6">{count}</span>
    </button>
  );
}
