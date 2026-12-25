import "server-only";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { getProduct } from "@/lib/store";
import { SLOT_LABEL, SLOT_ORDER, outfitKey } from "@/lib/outfit";
import type { Outfit, Product, Slot } from "@/lib/types";

/* ───────────── Configuration (all from environment variables) ───────────── */

export const config = {
  apiKey: process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "",
  model: process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image",
  mannequin: process.env.TRYON_MANNEQUIN || "/mannequin.png",
  cacheDir:
    process.env.TRYON_CACHE_DIR ||
    (process.env.VERCEL ? path.join(os.tmpdir(), "vanta-try-on") : path.join(/*turbopackIgnore: true*/ process.cwd(), ".cache", "try-on")),
  /** New (uncached) generations allowed per visitor per hour. Cached looks are always free. */
  rateLimitPerHour: Number(process.env.TRYON_RATE_LIMIT_PER_HOUR || 40),
  /** New generations allowed per hour for the whole site, whoever asks: the hard cost ceiling. */
  globalLimitPerHour: Number(process.env.TRYON_GLOBAL_LIMIT_PER_HOUR || 300),
  /**
   * Optional canonical site URL (https://your-shop.com) to fetch /public images from when they are not on disk.
   * Never derived from the request, so a forged Host header can't point the server at another site.
   */
  assetBaseUrl: process.env.TRYON_ASSET_BASE_URL || "",
  /**
   * Self-hosting behind a reverse proxy (Nginx, Caddy…): how many proxies append to X-Forwarded-For. 0 (default) means
   * the header is not trusted at all, since a browser can send it itself.
   */
  trustedProxyHops: Math.max(0, Math.floor(Number(process.env.TRYON_TRUSTED_PROXY_HOPS || 0))),
};

export const isEnabled = () => config.apiKey.length > 0;

/** Bump when the prompt changes so old cached images are not reused. */
const PROMPT_VERSION = "v3";

/* ───────────── Validation ───────────── */

export function parseOutfit(input: unknown): Outfit | null {
  if (!input || typeof input !== "object") return null;
  const outfit: Outfit = {};
  for (const [slot, id] of Object.entries(input as Record<string, unknown>)) {
    if (!SLOT_ORDER.includes(slot as Slot) || typeof id !== "string") return null;
    const product = getProduct(id);
    if (!product || product.layer !== slot) return null;
    outfit[slot as Slot] = id;
  }
  return Object.keys(outfit).length ? outfit : null;
}

export const cacheKeyFor = (outfit: Outfit) =>
  createHash("sha256").update(`${PROMPT_VERSION}|${config.model}|${config.mannequin}|${outfitKey(outfit)}`).digest("hex").slice(0, 32);

/* ───────────── Cache: memory → disk → in-flight de-duplication ───────────── */

interface CachedImage {
  mime: string;
  data: string; // base64
}

const memory = new Map<string, CachedImage>();
const MEMORY_LIMIT = 150;
const inflight = new Map<string, Promise<CachedImage>>();

function remember(key: string, img: CachedImage) {
  memory.delete(key);
  memory.set(key, img);
  if (memory.size > MEMORY_LIMIT) memory.delete(memory.keys().next().value!);
}

async function readDisk(key: string): Promise<CachedImage | null> {
  for (const [ext, mime] of [["png", "image/png"], ["jpg", "image/jpeg"], ["webp", "image/webp"]] as const) {
    try {
      const buf = await fs.readFile(path.join(/*turbopackIgnore: true*/ config.cacheDir, `${key}.${ext}`));
      return { mime, data: buf.toString("base64") };
    } catch {
      /* not cached in this format */
    }
  }
  return null;
}

async function writeDisk(key: string, img: CachedImage) {
  const ext = img.mime.includes("jpeg") ? "jpg" : img.mime.includes("webp") ? "webp" : "png";
  try {
    await fs.mkdir(config.cacheDir, { recursive: true });
    await fs.writeFile(path.join(/*turbopackIgnore: true*/ config.cacheDir, `${key}.${ext}`), Buffer.from(img.data, "base64"));
  } catch (err) {
    console.warn("[try-on] could not write cache:", (err as Error).message);
  }
}

export async function getCached(key: string) {
  const hit = memory.get(key);
  if (hit) return hit;
  const disk = await readDisk(key);
  if (disk) remember(key, disk);
  return disk;
}

/** Returns the dressed mannequin for this outfit, generating it at most once. */
export async function getOrGenerate(outfit: Outfit): Promise<{ image: CachedImage; cached: boolean }> {
  const key = cacheKeyFor(outfit);
  const cached = await getCached(key);
  if (cached) return { image: cached, cached: true };

  let job = inflight.get(key);
  if (!job) {
    job = generate(outfit)
      .then(async (img) => {
        remember(key, img);
        await writeDisk(key, img);
        return img;
      })
      .finally(() => inflight.delete(key));
    inflight.set(key, job);
  }
  return { image: await job, cached: false };
}

/* ───────────── Rate limits (in memory): per visitor + one global ceiling ───────────── */

/**
 * The visitor's IP, read only from headers a proxy we trust has set:
 * - on Vercel, Vercel's own x-vercel-forwarded-for (Vercel overwrites whatever the browser sent);
 * - behind your own proxy, the X-Forwarded-For entry it added, counted from the right by TRYON_TRUSTED_PROXY_HOPS.
 * Otherwise there is no trustworthy IP, so every visitor shares one bucket. The global hourly limit is the real cost
 * guard either way.
 */
export function clientId(headers: Headers) {
  if (process.env.VERCEL) {
    const ip = headers.get("x-vercel-forwarded-for")?.split(",")[0].trim();
    if (ip) return ip;
  }
  if (config.trustedProxyHops > 0) {
    const chain = (headers.get("x-forwarded-for") || "").split(",").map((s) => s.trim()).filter(Boolean);
    const ip = chain[chain.length - config.trustedProxyHops];
    if (ip) return ip;
  }
  return "shared";
}

const HOUR = 3_600_000;
const hits = new Map<string, number[]>();
let globalHits: number[] = [];
let lastSweep = 0;

export function rateLimited(visitor: string) {
  const now = Date.now();
  if (now - lastSweep > 10 * 60_000) {
    // Drop visitors with no recent requests so the map can't grow without bound.
    for (const [id, times] of hits) if (!times.some((t) => now - t < HOUR)) hits.delete(id);
    lastSweep = now;
  }
  globalHits = globalHits.filter((t) => now - t < HOUR);
  const recent = (hits.get(visitor) || []).filter((t) => now - t < HOUR);
  if (globalHits.length >= config.globalLimitPerHour || recent.length >= config.rateLimitPerHour) {
    hits.set(visitor, recent);
    return true;
  }
  recent.push(now);
  globalHits.push(now);
  hits.set(visitor, recent);
  return false;
}

/* ───────────── Image loading ───────────── */

const MIME: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" };

/**
 * Loads an image named in store.json or the env: a /public path from disk (next.config.ts bundles them with this
 * route), else from TRYON_ASSET_BASE_URL; or an absolute https URL. Never from a URL built from the request.
 */
async function loadImage(src: string): Promise<CachedImage> {
  let url: URL;
  if (src.startsWith("/")) {
    if (src.includes("..")) throw new Error(`Refusing to load ${src}`);
    try {
      const buf = await fs.readFile(path.join(process.cwd(), "public", src));
      return { mime: MIME[path.extname(src).toLowerCase()] || "image/png", data: buf.toString("base64") };
    } catch {
      if (!config.assetBaseUrl) throw new Error(`Image ${src} is not on disk (set TRYON_ASSET_BASE_URL to fetch it)`);
      url = new URL(src, config.assetBaseUrl);
    }
  } else {
    url = new URL(src);
  }
  if (url.protocol !== "https:") throw new Error(`Refusing to load ${src} (https only)`);
  const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`Could not load image ${src} (${res.status})`);
  const mime = res.headers.get("content-type")?.split(";")[0] || "image/png";
  return { mime, data: Buffer.from(await res.arrayBuffer()).toString("base64") };
}

/* ───────────── Prompt + model call ───────────── */

function buildPrompt(pieces: { slot: Slot; product: Product }[]) {
  const has = (s: Slot) => pieces.some((p) => p.slot === s);
  const lines = pieces.map(({ slot, product }, i) => {
    const note =
      slot === "outer"
        ? " — worn OPEN over the top layer, so the top is visible underneath down the front"
        : slot === "top" && has("outer")
          ? " — worn underneath the outer layer"
          : "";
    // The description is written for the original colour.
    const recolored = product.variant ? `, in ${product.color}: take the colour from the photo, not from the description` : "";
    return `- Image ${i + 2} = ${SLOT_LABEL[slot].toLowerCase()}: ${product.name}${product.description ? ` (${product.description})` : ""}${recolored}${note}`;
  });

  const bare = [
    !has("top") && !has("outer") && "the torso stays bare mannequin",
    !has("bottom") && "the legs stay bare mannequin",
    !has("shoes") && "the feet stay bare",
    !has("hat") && "the head stays bare",
  ].filter(Boolean);

  return [
    "Virtual fitting room for an online clothing store.",
    "Image 1 is a full-body, faceless store mannequin standing on a light studio background.",
    "Dress this exact mannequin in the following products, matching each product photo faithfully (colour, fabric, graphics, logos, trims):",
    ...lines,
    "",
    "Rules:",
    "- Keep the same mannequin, pose, framing, camera angle, lighting and light studio background as Image 1. Show the full body from head to feet, centred, portrait 2:3.",
    "- Garments fit naturally with realistic folds and shadows. Layer them correctly: bottoms under tops, outer layer over the top, hat on the head, shoes on the feet.",
    "- Do not add any clothing, accessories, text, props or people that are not listed. Do not show the product photos' backgrounds.",
    bare.length ? `- Nothing else is worn: ${bare.join("; ")}.` : "",
    "- Output one photorealistic e-commerce image.",
  ]
    .filter(Boolean)
    .join("\n");
}

async function generate(outfit: Outfit): Promise<CachedImage> {
  const pieces = SLOT_ORDER.filter((s) => outfit[s]).map((slot) => ({ slot, product: getProduct(outfit[slot]!)! }));
  const [mannequin, ...photos] = await Promise.all([
    loadImage(config.mannequin),
    ...pieces.map((p) => loadImage(p.product.image)),
  ]);

  const body = {
    contents: [
      {
        role: "user",
        parts: [
          { text: buildPrompt(pieces) },
          { inlineData: { mimeType: mannequin.mime, data: mannequin.data } },
          ...photos.map((img) => ({ inlineData: { mimeType: img.mime, data: img.data } })),
        ],
      },
    ],
    generationConfig: {
      responseModalities: ["TEXT", "IMAGE"],
      imageConfig: { aspectRatio: "2:3" },
    },
  };

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": config.apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(110_000),
    },
  );

  const json = (await res.json().catch(() => ({}))) as GeminiResponse;
  if (!res.ok) throw new Error(json.error?.message || `Image model returned ${res.status}`);

  const parts = json.candidates?.[0]?.content?.parts ?? [];
  const image = parts.map((p) => p.inlineData || p.inline_data).find((d) => d?.data);
  if (!image) {
    const text = parts.map((p) => p.text).filter(Boolean).join(" ");
    const reason = json.candidates?.[0]?.finishReason || json.promptFeedback?.blockReason;
    throw new Error(`The image model returned no image${reason ? ` (${reason})` : ""}${text ? `: ${text.slice(0, 200)}` : ""}`);
  }
  return { mime: image.mimeType || image.mime_type || "image/png", data: image.data! };
}

interface GeminiInline {
  mimeType?: string;
  mime_type?: string;
  data?: string;
}
interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string; inlineData?: GeminiInline; inline_data?: GeminiInline }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  error?: { message?: string };
}
