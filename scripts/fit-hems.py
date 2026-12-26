"""Makes tops and trousers sit together properly on the mannequin.

    pip install opencv-python numpy
    python scripts/fit-hems.py

Each cut-out is taken from its own photo, so on their own they
leave bits of backdrop under the hem and trousers that stick out beside it. For every top, jacket and pair of trousers in
data/store.json (all colours) this:
  1. cuts the garment along its real edge and takes the backdrop's light fringe out of that edge,
  2. eases the hem out just enough to cover the waistband (the print in the middle does not move),
  3. adds the soft shadow the hem casts on what is below it.
Run it ONCE, as the last step, on cut-outs fresh from make-cutout.mjs and recolor.py: it rewrites the files in place, and a
second run would widen the hems again. To redo everything, start from the untouched cut-outs in git:

    git checkout 6281730 -- public/cutouts
    python scripts/recolor.py
    python scripts/fit-hems.py
"""
import json
from pathlib import Path

import cv2
import numpy as np

from recolor import PUBLIC, ROOT, WORN_OUTLINES

W, H, CX = 848, 1264, 428
STUDIO = cv2.imread(str(PUBLIC / "mannequin.png"))[:, :, :3].astype(np.float32)

# Lost part of one shoulder in the original cut-out: its heather weave is copied from the other shoulder.
COPY_SHOULDER = {"crewneck"}


def read(src):
    img = cv2.imread(str(PUBLIC / src.lstrip("/")), cv2.IMREAD_UNCHANGED).astype(np.float32)
    return img[..., :3], img[..., 3] / 255


def write(src, bgr, a):
    out = np.dstack([bgr, a * 255]).round().clip(0, 255).astype(np.uint8)
    cv2.imwrite(str(PUBLIC / src.lstrip("/")), out, [cv2.IMWRITE_WEBP_QUALITY, 90] if src.endswith(".webp") else [cv2.IMWRITE_PNG_COMPRESSION, 9])


def disc(n):
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))


def shape(product):
    """Binary mask of the garment itself, from the original colour (every colour has the same cut)."""
    bgr, a = read(product["cutout"])
    if product["id"] in WORN_OUTLINES:
        big = np.zeros((H * 4, W * 4), np.uint8)
        cv2.fillPoly(big, [np.int32(np.array(WORN_OUTLINES[product["id"]]) * 4)], 255)
        m = (cv2.resize(big, (W, H), interpolation=cv2.INTER_AREA) > 127).astype(np.uint8)
        # The outline can run a few px inside the mannequin's shoulder: cover the sliver of shoulder left outside it.
        ys, xs = np.mgrid[:H, :W]
        shoulder = (STUDIO.mean(2) > 226) & (abs(xs - CX) > 75) & (ys > 235) & (ys < 385)
        m |= cv2.dilate(m, disc(21)) & shoulder.astype(np.uint8)
        return (cv2.GaussianBlur(m.astype(np.float32), (0, 0), 2) > 0.5).astype(np.uint8)
    # What is left of the backdrop and the mannequin is light and has no colour of its own.
    lab = cv2.cvtColor(bgr / 255, cv2.COLOR_BGR2LAB)
    pale = (lab[..., 0] > 48) & (np.hypot(lab[..., 1], lab[..., 2]) < 5)
    ys, xs = np.mgrid[:H, :W]
    if product["layer"] == "bottom":
        pale &= (abs(xs - CX) < 25) & (ys > 700)  # only the gap between the legs: the fabric's own highlights are pale too
    elif product["layer"] == "outer":
        pale &= (abs(xs - CX) < 135) & (ys > 480)  # the sleeves are pale too: only beside the body and under the hem
    else:
        pale &= ~((abs(xs - CX) < 60) & (ys > 257) & (ys < 480))  # drawstrings
    m = cv2.morphologyEx(((a > 0.5) & ~pale).astype(np.uint8), cv2.MORPH_OPEN, disc(5))
    if product["layer"] == "outer":
        # Scraps of shade hanging under the hem are narrow; the hem itself is not.
        under = (abs(xs - CX) < 125) & (ys > 615)
        m |= ((abs(xs - CX) < 28) & (ys < 622) & (a > 0.5)).astype(np.uint8)  # the lowest snap
        m = np.where(under, cv2.morphologyEx(m, cv2.MORPH_OPEN, disc(15)), m).astype(np.uint8)
    n, parts, st, _ = cv2.connectedComponentsWithStats(m)
    m = np.isin(parts, [i for i in range(1, n) if st[i, 4] > 400]).astype(np.uint8)
    # Drawstrings, snaps and prints are holes in the fabric: fill them, but not the gaps beside the arms.
    n, parts, st, _ = cv2.connectedComponentsWithStats(1 - m)
    for i in range(1, n):
        x, y, w, h, area = st[i]
        inside = CX - 85 < x and x + w < CX + 85 and product["layer"] != "bottom"
        if area < 6000 and (inside or area < 60) and a[parts == i].mean() > 0.6:
            m[parts == i] = 1
    return (cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.5) > 0.5).astype(np.uint8)


def spread(bgr, good):
    """Fills everything that is not `good` with the nearest good colours."""
    out, known = np.where(good[..., None], bgr, 0).astype(np.float32), good.astype(np.float32)
    for s in (1.5, 4, 10, 25):
        w = cv2.GaussianBlur(good.astype(np.float32), (0, 0), s)
        c = cv2.GaussianBlur(np.where(good[..., None], bgr, 0).astype(np.float32), (0, 0), s) / np.maximum(w, 1e-6)[..., None]
        take = (known == 0) & (w > 0.02)
        out[take], known[take] = c[take], 1
    return out


def cut(bgr, a, m, copy_shoulder=False):
    """Applies the shape, fills fabric the old cut-out lost, and pulls edge colour from inside the garment."""
    bgr = bgr * a[..., None] + STUDIO * (1 - a[..., None])
    good = (cv2.erode(m, disc(5)) > 0) & (a > 0.4)
    soft = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.0)
    bgr, alpha = spread(bgr, good), np.clip((soft - 0.35) / 0.5, 0, 1)
    if not copy_shoulder:
        return bgr, alpha
    ys = np.arange(H)[:, None]
    lost = ((m > 0) & (a < 0.97) & (ys < 325)).astype(np.uint8)
    lost = cv2.morphologyEx(lost, cv2.MORPH_OPEN, disc(7))
    twin = np.clip(2 * CX - np.arange(W), 0, W - 1)
    lost &= (lost[:, twin] == 0).astype(np.uint8)
    blend = cv2.GaussianBlur(cv2.dilate(lost, disc(9)).astype(np.float32), (0, 0), 3)[..., None]
    return bgr * (1 - blend) + bgr[:, twin] * blend, alpha


def span(m):
    """Left and right edge of the body of the garment on each row (0 where there is none or the sleeves touch it)."""
    left, right = np.zeros(H), np.zeros(H)
    for y in range(H):
        row = m[y]
        if not row[CX]:
            continue
        l = CX
        while l > 0 and row[l - 1]:
            l -= 1
        r = CX
        while r < W - 1 and row[r + 1]:
            r += 1
        left[y], right[y] = l, r
    # A slanted hem leaves rows with only one side of the cloth: carry the edges down.
    last = np.nonzero(left)[0].max()
    left[last : last + 14], right[last : last + 14] = left[last], right[last]
    return left, right


def widen(img, left, right, need_l, need_r):
    """Stretches the outer part of the body sideways by need_l / need_r px per row. `img` is premultiplied BGRA."""
    out = img.copy()
    xs = np.arange(W, dtype=np.float32)
    for y in np.nonzero((need_l > 0.2) | (need_r > 0.2))[0]:
        l, r, dl, dr = left[y] - 2, right[y] + 2, need_l[y], need_r[y]
        src = xs.copy()
        a, b = xs < CX, xs >= CX
        src[a] = xs[a] + dl * np.clip((CX - xs[a]) / (CX - l + dl), 0, 1) ** 3
        src[b] = xs[b] - dr * np.clip((xs[b] - CX) / (r + dr - CX), 0, 1) ** 3
        body = img[y].copy()
        body[: int(l)] = 0
        body[int(r) + 1 :] = 0
        moved = np.stack([np.interp(src, xs, body[:, c]) for c in range(4)], 1)
        rest = img[y] - body
        out[y] = moved + rest * (1 - moved[:, 3:] / 255)
    return out


def main():
    products = json.loads((ROOT / "data/store.json").read_text(encoding="utf-8"))["products"]
    colours = lambda p: [p["cutout"]] + [c["cutout"] for c in p.get("colors", []) if c.get("cutout")]
    legs = np.zeros((H, W), np.uint8)
    for p in (p for p in products if p["layer"] == "bottom" and p.get("cutout")):
        m = shape(p)
        legs |= m
        for src in colours(p):
            write(src, *cut(*read(src), m))
        print(p["id"], "cleaned")
    waist_l, waist_r = span(legs)

    for p in (p for p in products if p["layer"] in ("top", "outer") and p.get("cutout")):
        m = shape(p)
        left, right = span(m)
        # The hem: lowest row of the body in each column.
        cols = np.arange(int(left[600]) + 4, int(right[600]) - 3)
        hem = np.array([np.nonzero(m[560:720, x])[0].max() + 560 for x in cols])
        low = int(hem.max())
        # How far the trousers stick out beside the body, measured above the rounded corners of the hem.
        def reach(gap):
            rows = [y for y in range(low - 60, low - 11) if left[y] > waist_l[y] - 40 and right[y] < waist_r[y] + 40]
            need = np.clip(max((gap[y] for y in rows), default=0) + 2, 0, 14)
            return need * np.clip((np.arange(H) - (low - 110)) / 70, 0, 1) ** 2 * (left > 0)

        need_l, need_r = reach(left - waist_l), reach(waist_r - right)
        # Shadow under the hem, inside the new width.
        k = np.interp(np.arange(W), cols, hem, left=0, right=0)
        depth = np.arange(H)[:, None] - k[None, :]
        shade = np.where((depth > -3) & (k > 0), 0.5 * np.exp(-np.maximum(depth, 0) / 6.0), 0).astype(np.float32)
        shade = cv2.GaussianBlur(shade, (0, 0), 2.0)
        for src in colours(p):
            bgr, a = cut(*read(src), m, p["id"] in COPY_SHOULDER)
            img = widen(np.dstack([bgr * a[..., None], a * 255]).astype(np.float32), left, right, need_l, need_r)
            alpha = img[..., 3] / 255
            total = alpha + shade * (1 - alpha)
            write(src, img[..., :3] / np.maximum(total, 1e-3)[..., None], total)
        print(f"{p['id']}: hem at {low}, eased out {need_l.max():.0f} / {need_r.max():.0f} px")


if __name__ == "__main__":
    main()
