import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import "./globals.css";
import { brand } from "@/lib/store";
import { CartProvider } from "@/components/providers/CartProvider";
import { SizeProvider } from "@/components/providers/SizeProvider";
import { WishlistProvider } from "@/components/providers/WishlistProvider";
import { FittingRoomProvider } from "@/components/providers/FittingRoomProvider";
import { AppShell } from "@/components/AppShell";

const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin"], weight: ["500", "700", "800"] });
const body = Inter({ variable: "--font-body", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: `${brand.name} — ${brand.tagline}`, template: `%s · ${brand.name}` },
  description: brand.hero.subtext,
};

export const viewport: Viewport = { themeColor: brand.backgroundColor };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Brand colours come from data/store.json so a shop can rebrand without touching CSS.
  // Only plain colour values are accepted, so nothing else can end up inside the <style> tag.
  const color = (v: string, fallback: string) => (/^(#[0-9a-f]{3,8}|[a-z]+|(rgb|hsl|oklch)a?\([\d\s.,%/-]+\))$/i.test(v) ? v : fallback);
  const themeVars = `:root{--accent:${color(brand.accentColor, "#8b5cf6")};--accent-fg:${color(brand.accentForeground, "#fff")};--bg:${color(brand.backgroundColor, "#0a0a0b")}}`;
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeVars }} />
      </head>
      <body className="min-h-dvh font-sans">
        <WishlistProvider>
          <SizeProvider>
            <CartProvider>
              <FittingRoomProvider>
                <AppShell>{children}</AppShell>
              </FittingRoomProvider>
            </CartProvider>
          </SizeProvider>
        </WishlistProvider>
      </body>
    </html>
  );
}
