import { Suspense } from "react";
import { Hero } from "@/components/Hero";
import { ShopView } from "@/components/shop/ShopView";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Suspense>
        <ShopView title="New arrivals" />
      </Suspense>
    </>
  );
}
