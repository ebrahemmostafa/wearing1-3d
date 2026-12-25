"use client";

import { Header } from "./Header";
import { Footer } from "./Footer";
import { CartDrawer } from "./CartDrawer";
import { SizeFinder } from "./SizeFinder";
import { FittingRoom } from "./fitting-room/FittingRoom";
import { MobileTryOnButton } from "./fitting-room/MobileTryOnButton";
import { useFittingRoom } from "./providers/FittingRoomProvider";

/** Page frame. When the fitting room is open on desktop, the page slides right to make room for it. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { isOpen } = useFittingRoom();
  return (
    <>
      <Header />
      <FittingRoom />
      <div className={`transition-[padding] duration-300 ease-out ${isOpen ? "lg:pl-[var(--panel-w)]" : ""}`}>
        <main className="min-h-[70dvh]">{children}</main>
        <Footer />
      </div>
      <MobileTryOnButton />
      <CartDrawer />
      <SizeFinder />
    </>
  );
}
