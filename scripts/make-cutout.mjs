/**
 * Builds a fitting-room cut-out from a photo of the store mannequin wearing one product.
 *
 *   node scripts/make-cutout.mjs <dressed-photo> <product-id>
 *
 * The dressed photo must be an edit of public/mannequin.png (same pose and framing, e.g. made in
 * Google Flow by asking it to dress the mannequin in the product photo). The script lines the two
 * images up, keeps only the pixels that changed (the garment), cleans up the mask and writes
 * public/cutouts/<product-id>.png at the mannequin's size, ready to stack in the quick preview.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const [dressedPath, id] = process.argv.slice(2);
if (!dressedPath || !id) {
  console.error("Usage: node scripts/make-cutout.mjs <dressed-photo> <product-id>");
  process.exit(1);
}

const root = path.resolve(import.meta.dirname, "..");
const store = JSON.parse(fs.readFileSync(path.join(root, "data/store.json"), "utf8"));
const product = store.products.find((p) => p.id === id);
if (!product) throw new Error(`Unknown product id "${id}"`);
const slot = product.layer;

const basePath = path.join(root, "public/mannequin.png");
const meta = await sharp(basePath).metadata();
const W = meta.width, H = meta.height;
const raw = (img) => img.removeAlpha().raw().toBuffer();
const base = await raw(sharp(basePath));
const dressed = await raw(sharp(dressedPath).resize(W, H, { fit: "fill" }));

/* ── Rows of the body each slot may occupy (fractions of the figure's height) ── */
const BANDS = { hat: [-0.04, 0.2], top: [0.1, 0.66], outer: [0.1, 0.7], bottom: [0.38, 0.97], shoes: [0.82, 1.04] };

// Figure bounds: pixels that differ clearly from the background colour in the corner.
const bg = [base[0], base[1], base[2]];
let top = H, bottom = 0;
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x += 2) {
    const i = (y * W + x) * 3;
    if (Math.abs(base[i] - bg[0]) + Math.abs(base[i + 1] - bg[1]) + Math.abs(base[i + 2] - bg[2]) > 40) {
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
const fig = bottom - top;
const [b0, b1] = BANDS[slot];
const y0 = Math.max(0, Math.round(top + b0 * fig)), y1 = Math.min(H, Math.round(top + b1 * fig));

/* ── Align: find the small shift that best matches the rows outside the slot's band ── */
function sad(dx, dy) {
  let s = 0, n = 0;
  for (let y = 8; y < H - 8; y += 3) {
    if (y >= y0 - 10 && y <= y1 + 10) continue;
    for (let x = 8; x < W - 8; x += 3) {
      const i = (y * W + x) * 3, j = ((y + dy) * W + (x + dx)) * 3;
      s += Math.abs(base[i] - dressed[j]) + Math.abs(base[i + 1] - dressed[j + 1]) + Math.abs(base[i + 2] - dressed[j + 2]);
      n++;
    }
  }
  return n ? s / n : 0;
}
let best = { dx: 0, dy: 0, s: sad(0, 0) };
for (let dy = -6; dy <= 6; dy++)
  for (let dx = -6; dx <= 6; dx++) {
    const s = sad(dx, dy);
    if (s < best.s) best = { dx, dy, s };
  }
const px = (x, y) => {
  const xx = Math.min(W - 1, Math.max(0, x + best.dx)), yy = Math.min(H - 1, Math.max(0, y + best.dy));
  return (yy * W + xx) * 3;
};

const blur = async (buf, sigma) =>
  sharp(buf, { raw: { width: W, height: H, channels: 1 } }).blur(sigma).extractChannel(0).raw().toBuffer();
const cut = (buf, level) => buf.map((v) => (v >= level ? 255 : 0));

/* ── Difference mask ──
 * Untouched areas of a good edit differ by only ~1 level, so a low threshold on a smoothed difference map finds even
 * off-white fabric on the white mannequin. The warmth term (red minus blue) catches cream and ecru tones. */
const THRESH = 9;
const diff = Buffer.alloc(W * H);
for (let y = y0; y < y1; y++)
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 3, j = px(x, y);
    const d = Math.max(
      Math.abs(base[i] - dressed[j]),
      Math.abs(base[i + 1] - dressed[j + 1]),
      Math.abs(base[i + 2] - dressed[j + 2]),
      1.5 * Math.abs(base[i] - base[i + 2] - (dressed[j] - dressed[j + 2])),
    );
    diff[y * W + x] = Math.min(255, Math.round(d));
  }
let mask = cut(await blur(diff, 1.5), THRESH);

mask = cut(await blur(mask, 2), 128); // drop speckles
mask = cut(await blur(mask, 5), 40); //  close gaps (dilate)
mask = cut(await blur(mask, 5), 215); // …and shrink back (erode)

// Keep large regions, fill small holes.
function regions(buf, value) {
  const seen = new Uint8Array(W * H), out = [];
  const stack = [];
  for (let s = 0; s < W * H; s++) {
    if (seen[s] || buf[s] !== value) continue;
    const px = [];
    let edge = false;
    stack.push(s);
    seen[s] = 1;
    while (stack.length) {
      const p = stack.pop();
      px.push(p);
      const x = p % W, y = (p - x) / W;
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) edge = true;
      for (const q of [p - 1, p + 1, p - W, p + W]) {
        if (q < 0 || q >= W * H || seen[q] || buf[q] !== value) continue;
        if ((q === p - 1 && x === 0) || (q === p + 1 && x === W - 1)) continue;
        seen[q] = 1;
        stack.push(q);
      }
    }
    out.push({ px, edge });
  }
  return out;
}
const MIN_PART = Math.round(W * H * 0.0015);
for (const r of regions(mask, 255)) if (r.px.length < MIN_PART) for (const p of r.px) mask[p] = 0;
const MAX_HOLE = Math.round(W * H * 0.004);
for (const r of regions(mask, 0)) if (!r.edge && r.px.length < MAX_HOLE) for (const p of r.px) mask[p] = 255;

const alpha = await blur(mask, 1.1);

/* ── Fabric vs. spill ──
 * The edit also re-shades some bare mannequin next to the garment (under a hem, along an arm). Those pixels are the
 * mannequin a little darker: same colour ratios as the bare mannequin, 80–103 % of its brightness. Fabric is every
 * changed pixel that is not like that, plus neutral patches it fully encloses (grey heather, white print). What is
 * left is spill: it becomes a transparent dark shade, so it still reads as the garment's shadow on the body and also
 * looks right on top of another garment. Shoes are kept whole (white leather on a white foot looks like spill). */
const ratio = (o) => {
  const i = o * 3, j = px(o % W, Math.floor(o / W));
  const kr = dressed[j] / Math.max(1, base[i]), kg = dressed[j + 1] / Math.max(1, base[i + 1]), kb = dressed[j + 2] / Math.max(1, base[i + 2]);
  return { k: (kr + kg + kb) / 3, spread: Math.max(kr, kg, kb) - Math.min(kr, kg, kb), light: base[i] + base[i + 1] + base[i + 2] > 450 };
};
const mannequinLike = (o) => {
  const { k, spread, light } = ratio(o);
  return light && spread < 0.04 && k >= 0.8 && k <= 1.03;
};

let fabric = Buffer.alloc(W * H);
for (let o = 0; o < W * H; o++) fabric[o] = mask[o] && (slot === "shoes" || !mannequinLike(o)) ? 255 : 0;
fabric = cut(await blur(fabric, 1.5), 128);
fabric = cut(await blur(fabric, 4), 50);
fabric = cut(await blur(fabric, 4), 205);
for (const r of regions(fabric, 0))
  if (!r.edge && r.px.length < W * H * 0.2) for (const p of r.px) if (mask[p]) fabric[p] = 255;
for (const r of regions(fabric, 255)) if (r.px.length < MIN_PART) for (const p of r.px) fabric[p] = 0;
const solid = await blur(fabric, 1.5); // soft edge between fabric and shade

/* ── Write RGBA cut-out ── */
const rgba = Buffer.alloc(W * H * 4);
for (let o = 0; o < W * H; o++) {
  const j = px(o % W, Math.floor(o / W));
  const a = alpha[o], f = solid[o] / 255;
  const shadeAlpha = a * Math.max(0, Math.min(1, 1 - ratio(o).k));
  const outA = f * a + (1 - f) * shadeAlpha;
  const c = outA > 0 ? (f * a) / outA : 0; // share of the colour that comes from fabric
  rgba[o * 4] = Math.round(dressed[j] * c);
  rgba[o * 4 + 1] = Math.round(dressed[j + 1] * c);
  rgba[o * 4 + 2] = Math.round(dressed[j + 2] * c);
  rgba[o * 4 + 3] = Math.round(outA);
}
const out = path.join(root, "public/cutouts", `${id}.png`);
await sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(out);
console.log(`${id}: ${slot}, shift ${best.dx},${best.dy}, rows ${y0}-${y1} → ${path.relative(root, out)}`);

/* ── Outer layers: a cover mask for the piece underneath ──
 * A closed jacket hides the top except below its hem. The fitting room masks the top with this image while the
 * jacket is worn, so a sleeve that drapes a little wider than the jacket never pokes out at the shoulder. */
if (slot === "outer") {
  let cover = Buffer.alloc(W * H);
  for (let o = 0; o < W * H; o++) cover[o] = fabric[o];
  // Hem: the bottom edge of the jacket's body (the middle third of the figure), so the top shows below it.
  const bottoms = [];
  for (let x = Math.round(W / 3); x < Math.round((2 * W) / 3); x++) {
    for (let y = H - 1; y >= 0; y--) if (cover[y * W + x]) { bottoms.push(y); break; }
  }
  bottoms.sort((a, b) => a - b);
  const hem = bottoms.length ? bottoms[Math.floor(bottoms.length * 0.25)] - 6 : H;
  for (let y = hem; y < H; y++) cover.fill(255, y * W, (y + 1) * W);
  cover = await blur(cover, 1.2);
  const rgbaCover = Buffer.alloc(W * H * 4, 255);
  for (let o = 0; o < W * H; o++) rgbaCover[o * 4 + 3] = cover[o];
  const coverOut = path.join(root, "public/cutouts", `${id}-cover.png`);
  await sharp(rgbaCover, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(coverOut);
  console.log(`  cover mask (hem at row ${hem}) → ${path.relative(root, coverOut)}  — set "coverMask" on the product in store.json`);
}
