# VANTA — online clothing store with a virtual fitting room

A dark, premium storefront built with **Next.js 16 (App Router), React 19 and Tailwind CSS v4**.
Shoppers browse, filter and buy as usual, and can dress a mannequin with any product in the
**Fitting room** before they buy.

- Home with hero banner, shop grid with live filters (category, max price, on sale, wishlist), sorting and search
- Colours: every product has colour buttons; the chosen colour shows on the card, the mannequin, the cart and the order
- Size finder: the shopper enters height and weight once and sees their size (S, M, L, XL…) in each piece
- Wishlist and cart (saved in the browser), cart drawer with sizes and quantities
- Fitting room: one item per slot (top or jacket, bottom, shoes, hat); a jacket and a top **replace each other**, products fly
  from the card into the mannequin, "Your picks" with remove buttons, Start over, zoom, "Add the whole outfit to cart"
- AI outfit images through Google Gemini's image-editing model, cached per outfit, with a no-key fallback
- Checkout page with contact details, shipping address, shipping method and order summary (payment provider placeholder)
- Responsive: the fitting room is a left panel on desktop and a full-screen sheet on phones (floating **Try it on** button)

---

## 1. Run it locally

You need **Node.js 20.9 or newer** (`node -v`).

```bash
npm install
cp .env.example .env.local        # Windows PowerShell: Copy-Item .env.example .env.local
npm run dev
```

Open http://localhost:3000.

The fitting room works straight away with the built-in **quick preview** (transparent cut-outs layered on the
mannequin). To switch on **AI outfit images**, add your key to `.env.local` and restart `npm run dev`:

```
GEMINI_API_KEY=your-key-from-aistudio.google.com/apikey
```

Other commands:

| Command | What it does |
| --- | --- |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` | ESLint |
| `npm test` | Tests for sizes and colours (Node 22.18 or newer) |
| `npm run make:cutout -- <photo> <product-id>` | Build a fitting-room cut-out from a photo of the mannequin wearing that product |

---

## 2. Rebrand it in minutes

Everything a shop owner edits lives in **`data/store.json`**.

**Brand**: name, logo, colours, currency, shipping rules and hero copy:

```jsonc
"brand": {
  "name": "VANTA",
  "logo": "/brand/logo.svg",        // put your logo in /public/brand, or set null to show the name as text
  "accentColor": "#8b5cf6",          // buttons, badges, active states
  "accentForeground": "#ffffff",     // text on the accent colour
  "backgroundColor": "#0a0a0b",
  "currency": "USD", "locale": "en-US",
  "freeShippingThreshold": 100, "shippingFlat": 8, "expressShipping": 18, "taxRate": 0,
  "hero": { "headline": "Wear what you discover", "subtext": "…", "ctaLabel": "Shop the merch", "ctaHref": "/shop",
            "productIds": ["varsity-jacket", "hoodie", "graphic-tee"] }
}
```

**Products**: one object per product:

```jsonc
{
  "id": "hoodie",                      // unique, used in URLs and the cart
  "name": "Hoodie",
  "price": 79,
  "compareAtPrice": null,              // set higher than price to show SALE + struck-through price
  "category": "Hoodies & Sweats",      // must be one of "categories"
  "layer": "top",                      // top | outer | bottom | shoes | hat  (decides the fitting-room slot)
  "rating": 4.9, "reviews": 342,
  "image": "/products/hoodie.jpg",     // square photo, dark background looks best
  "cutout": "/cutouts/hoodie.png",     // optional, see below
  "color": "Black", "swatch": "#1c1c1e", // the original colour: its name and its button
  "colors": [                          // optional: other colours, see below
    { "id": "navy", "name": "Navy", "swatch": "#26345a", "tint": "#26345a",
      "image": "/products/colors/hoodie-navy.jpg", "cutout": "/cutouts/colors/hoodie-navy.webp" }
  ],
  "sizes": ["XS", "S", "M", "L", "XL"],
  "isNew": true,                       // shows in New Arrivals
  "addedAt": "2026-11-28",             // "Newest" sort
  "description": "Black brushed-fleece pullover hoodie…"   // also sent to the AI so it dresses the right garment
}
```

Put photos in `public/products/`. `cutout` is only used by the no-key quick preview: a transparent PNG of the
garment, the same size as `public/mannequin.png` (848×1264) and positioned where it sits on the mannequin. Without a
cut-out the preview places the product photo in its slot instead. With an API key you don't need cut-outs at all.

**Making a cut-out for a new product:**

1. In Google Flow (or any image editor that keeps the framing), open `public/mannequin.png`, add the product photo as an
   ingredient and ask it to dress the mannequin in it, changing nothing else.
2. Save the result and run `npm run make:cutout -- path/to/dressed.jpg <product-id>`.

The script lines the dressed photo up with the bare mannequin, keeps only the pixels that changed (the garment) and
writes `public/cutouts/<product-id>.png`.

**Colours.** Each entry in `colors` has its own photo and cut-out. The ones in the repo were recoloured from the original
photo by `scripts/recolor.py`. To add one, add an entry with a `tint` (the fabric colour) and run
`pip install opencv-python numpy` once, then `python scripts/recolor.py hoodie`. If you have real photos of the colour,
put them in `public/`, point `image` and `cutout` at them and leave out `tint`. In the cart and orders a colour is part of
the product id: `hoodie~navy`.

The last step is `python scripts/fit-hems.py`: it cleans the edges and makes tops cover the waistband. It must run only
once on fresh cut-outs, and `recolor.py` needs them fresh too; the notes at the top of the script show how to redo both.

**Sizes.** `sizeGuides` says which body each size is made for: the largest chest or waist (`upTo`, cm) and the tallest
wearer (`height`, cm). The numbers in the repo are **general starter values, so replace them with your supplier's size chart**. A
piece that is cut differently can have its own `sizeGuide`. The shopper's chest and waist are estimated from height and
weight in `lib/size.ts`; the measurements stay in their browser. Shoes and hats get no recommendation.

Fonts are set in `app/layout.tsx` (Bricolage Grotesque + Inter via `next/font`).

---

## 3. How the AI fitting room works

```
ProductCard ── tryOn() ──▶ FittingRoomProvider  (outfit = { top, outer, bottom, shoes, hat })
                                │
                                ▼
                       useOutfitImage(outfit) ── POST /api/try-on { outfit }
                                │                        │
                 cache hit? ◀───┘                        ▼
                                              lib/server/try-on.ts
                                              memory cache → disk cache → in-flight de-dup
                                              → Gemini: mannequin + product photos + layering prompt
```

- **Outfit rules** live in `lib/outfit.ts`: one item per slot, and a jacket (`outer`) and a top replace each other, so
  nothing is worn over anything else. Draw order: bottom → shoes → top or jacket → hat.
- **Model**: `gemini-2.5-flash-image` by default (set `GEMINI_IMAGE_MODEL` to change). The request sends the mannequin
  plus each product photo and a prompt listing every slot, so each outfit image is generated from scratch.
- **Caching**: each look gets a key from its slots (the order you built it in doesn't matter), and the same look is
  never generated twice. It is cached in the browser tab, in server memory, and on disk (`.cache/try-on`, or the temp
  folder on Vercel). Two identical requests at the same time share one generation. Tapping several pieces quickly is
  debounced, so only the final look is generated.
- **Cost guard**: new looks are rate-limited per visitor (`TRYON_RATE_LIMIT_PER_HOUR`, default 40) and for the whole
  site (`TRYON_GLOBAL_LIMIT_PER_HOUR`, default 300), so the API bill has a ceiling. Cached looks are free. Visitors are told
  apart by Vercel's own IP header; behind your own proxy set `TRYON_TRUSTED_PROXY_HOPS` (usually `1`), otherwise all
  visitors share one bucket, because a browser can fake `X-Forwarded-For`.
- **Images sent to the model** are read from `/public` on disk (bundled with the route), never fetched from a URL built
  from the request. If your host doesn't bundle them, set `TRYON_ASSET_BASE_URL` to your site's https address.
- **Fallback**: with no key, or if a generation fails, the stage shows the cut-out preview and a short notice.
- The key is read only on the server (`process.env.GEMINI_API_KEY`). It is never sent to the browser or committed
  (`.env*` is git-ignored).

To use a different provider (OpenAI image edits, fal.ai, Replicate…), replace the `generate()` function in
`lib/server/try-on.ts`. It receives the mannequin and product images as base64 and must return one image.

**Persistent cache in production:** on serverless hosts the disk cache only lasts as long as one instance. To keep every
look forever, swap `readDisk`/`writeDisk` in `lib/server/try-on.ts` for object storage (Vercel Blob, S3, R2). The
cache key is already stable.

---

## 4. Payments

Checkout posts to `app/api/checkout/route.ts`. It validates the cart and recalculates totals from `store.json` (prices
sent by the browser are never trusted), then confirms the order **without charging**. To go live, create a payment
session there and return its URL. The checkout page already redirects when the response contains `redirectUrl`:

```ts
// npm install stripe   ·   STRIPE_SECRET_KEY in .env.local
const session = await stripe.checkout.sessions.create({
  mode: "payment",
  customer_email: email,
  line_items: totals.items.map(({ line, product }) => ({
    quantity: line.qty,
    price_data: { currency: "usd", unit_amount: Math.round(product.price * 100), product_data: { name: `${product.name} (${product.color}, ${line.size})` } },
  })),
  success_url: `${req.nextUrl.origin}/checkout?success=1`,
  cancel_url: `${req.nextUrl.origin}/checkout`,
});
return NextResponse.json({ redirectUrl: session.url });
```

---

## 5. Deploy

### Vercel (recommended)

1. Push the project to a GitHub repository.
2. On https://vercel.com, click **Add New → Project**, import the repository and keep the detected Next.js settings.
3. Under **Settings → Environment Variables**, add `GEMINI_API_KEY` (and any optional variables from `.env.example`).
4. Click **Deploy**. Every push to the main branch redeploys.

The try-on route allows up to 120 s (`maxDuration`). On the Hobby plan Vercel caps functions at 60 s, which is
usually enough for one image. Lower `maxDuration` in `app/api/try-on/route.ts` if your plan needs it.

### Any Node.js server or VPS

```bash
npm ci
npm run build
GEMINI_API_KEY=... TRYON_TRUSTED_PROXY_HOPS=1 npm start   # port 3000; put Nginx/Caddy in front for HTTPS
```

Keep the `.cache/try-on` folder between deploys to keep generated looks.

---

## Project structure

```
data/store.json                 ← brand, categories, products (edit this)
app/
  layout.tsx                    brand colours + fonts, providers, page shell
  page.tsx                      home: hero + new arrivals
  shop/page.tsx                 shop (?view=new | sale, ?category=, ?q=, ?wishlist=1)
  checkout/page.tsx             checkout
  api/try-on/route.ts           AI outfit generation endpoint
  api/checkout/route.ts         order endpoint (payment placeholder)
components/
  Header, Hero, Footer, ProductCard, CartDrawer, Stars, icons, AppShell
  ColorSwatches, SizeFinder
  shop/ShopView, shop/Filters
  fitting-room/FittingRoom, MannequinStage, useOutfitImage, MobileTryOnButton
  checkout/CheckoutForm
  providers/Cart, Wishlist, FittingRoom, Size
lib/
  store.ts                      typed access to store.json, price formatting
  outfit.ts                     slots, draw order, outfit cache key
  variants.ts                   colour variants ("hoodie~navy")
  size.ts                       size recommendation from height and weight
  pricing.ts                    totals (shared by browser and server)
  fly.ts                        fly-to-mannequin animation
  server/try-on.ts              Gemini call, caching, rate limit
public/
  mannequin.png  products/  cutouts/  brand/
scripts/
  make-cutout.mjs               turns a dressed-mannequin photo into a cut-out
  recolor.py                    makes the other colours of a product
  fit-hems.py                   makes tops and trousers sit together on the mannequin
```

## About the sample images

The product photos, the mannequin and the dressed-mannequin shots behind the cut-outs were generated in Google Flow
(Nano Banana). Every cut-out was cut from an edit of the same mannequin photo, so the pieces stack on it in the quick
preview. Replace any of them with your own photography whenever you like.
