"""Makes the colour variants listed in data/store.json from each product's original photo and cut-out.

    pip install opencv-python numpy
    python scripts/recolor.py [product-id ...]

For every entry in a product's "colors" that has a "tint", this writes the entry's "image" and "cutout" files.
Only the fabric is recoloured: light, shadow and texture stay, and prints, labels, trims and drawstrings keep their
own colour. A variant with real photography needs no "tint": leave it out and this script skips it.
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"

# Which pixels are the fabric to recolour.
#   violet: only the violet parts (varsity body, sneaker stripes, the knit of the beanie). `hue` is how violet a pixel
#           must be for its brightness (from, to).
#   plain:  the whole garment, minus anything far from the fabric's own colour. `light` / `chroma` say how much
#           lighter (L) or how much more colourful a pixel must be to count as a print, drawstring or embroidery.
RULES = {
    "logo-tee": {"mode": "plain", "light": 200, "chroma": 40},
    "dad-cap": {"mode": "plain", "light": 200, "chroma": 40, "violet_print": True},
    "crewneck": {"mode": "plain", "light": 200, "chroma": 40},
    "graphic-tee": {"mode": "plain", "light": 32, "chroma": 12},
    "hoodie": {"mode": "plain", "light": 45, "chroma": 30},
    "joggers": {"mode": "plain", "light": 55, "chroma": 30},
    "varsity-jacket": {"mode": "violet", "hue": (0.16, 0.32)},
    "white-sneakers": {"mode": "violet", "hue": (0.05, 0.12)},
    "beanie": {"mode": "violet", "hue": (0.05, 0.12), "whole": True},
}
DEFAULT_RULE = {"mode": "plain", "light": 45, "chroma": 30}

# Rough outlines (px in the 1024 photo) for dark garments that blend into the dark background.
OUTLINES = {
    "hoodie": [
        [(384, 104), (440, 90), (512, 86), (590, 92), (640, 108), (652, 160), (674, 200), (735, 232), (768, 262), (800, 340),
         (825, 480), (842, 600), (848, 680), (855, 780), (853, 845), (845, 850), (844, 910), (776, 910), (772, 845), (758, 790),
         (735, 690), (706, 575), (714, 690), (718, 800), (712, 870), (512, 888), (312, 870), (306, 800), (308, 690), (320, 575),
         (290, 690), (266, 790), (252, 845), (248, 910), (180, 910), (176, 850), (167, 840), (168, 770), (178, 640), (190, 540),
         (200, 440), (225, 330), (256, 262), (300, 230), (350, 200), (372, 150)],
    ],
    "graphic-tee": [
        [(420, 96), (512, 108), (606, 96), (634, 114), (735, 160), (796, 200), (840, 280), (912, 432), (880, 470), (780, 504),
         (732, 440), (718, 560), (727, 690), (735, 800), (742, 915), (512, 920), (278, 915), (285, 800), (293, 690), (302, 560),
         (296, 440), (252, 504), (165, 470), (111, 432), (170, 300), (226, 200), (290, 160), (396, 112)],
    ],
}

# Outlines on the mannequin (px in the 848x1264 frame) where the garment is as pale as the figure or casts shade on it.
WORN_OUTLINES = {
    "crewneck": [
        (384, 237), (390, 246), (401, 255), (413, 260), (430, 262), (447, 260), (460, 254), (468, 246), (473,
        237), (477, 235), (485, 242), (505, 251), (530, 264), (555, 280), (568, 293), (576, 312), (584, 341),
        (592, 370), (599, 403), (603, 437), (607, 470), (607, 495), (607, 528), (605, 570), (602, 616), (597,
        624), (592, 649), (556, 647), (556, 620), (551, 610), (552, 591), (553, 578), (550, 549), (542, 524),
        (538, 503), (543, 485), (532, 458), (533, 487), (538, 528), (540, 553), (539, 591), (534, 603), (536,
        630), (530, 640), (488, 645), (430, 648), (376, 646), (328, 641), (321, 632), (322, 599), (317, 587),
        (316, 553), (319, 528), (322, 491), (323, 453), (312, 475), (316, 495), (311, 520), (308, 553), (301,
        578), (305, 603), (299, 618), (300, 646), (264, 652), (259, 620), (252, 614), (251, 578), (249, 537),
        (247, 495), (248, 462), (251, 403), (258, 370), (268, 332), (277, 303), (284, 289), (309, 270), (342,
        255), (368, 243), (377, 236),
    ],
    "logo-tee": [
        (379, 237), (382, 245), (390, 255), (401, 262), (418, 267), (432, 267), (447, 263), (461, 255), (468,
        246), (472, 241), (480, 243), (501, 253), (536, 265), (559, 278), (572, 295), (582, 316), (590, 341),
        (599, 370), (605, 395), (611, 415), (607, 422), (572, 433), (539, 439), (533, 430), (531, 424), (529,
        453), (531, 495), (534, 545), (536, 595), (538, 637), (538, 672), (480, 672), (430, 669), (376, 672),
        (318, 673), (318, 628), (319, 578), (320, 528), (321, 478), (323, 424), (319, 439), (292, 435), (242,
        423), (246, 408), (255, 374), (263, 341), (276, 308), (286, 289), (309, 272), (342, 257), (372, 243),
    ],
    "graphic-tee": [
        (378, 240), (384, 251), (395, 262), (409, 267), (428, 268), (447, 266), (463, 258), (472, 247), (475,
        240), (485, 244), (513, 258), (547, 272), (562, 279), (574, 297), (582, 328), (592, 362), (601, 385),
        (607, 403), (597, 408), (540, 421), (535, 419), (529, 408), (532, 453), (533, 512), (535, 578), (536,
        637), (537, 664), (534, 666), (430, 661), (320, 662), (319, 653), (321, 595), (322, 512), (324, 453),
        (325, 407), (321, 418), (280, 410), (249, 403), (253, 387), (261, 353), (272, 320), (280, 297), (292,
        279), (330, 262), (368, 245),
    ],
    "dad-cap": [
        (419.5, 59.1), (422.7, 57.7), (426.6, 59.1), (437.5, 60.0), (450.0, 63.4), (462.5, 70.5), (471.1, 80.6),
        (475.8, 93.1), (478.9, 107.2), (480.0, 124.4), (481.6, 130.6), (479.7, 133.8), (477.3, 140.0), (473.4,
        145.9), (468.8, 144.4), (464.1, 143.4), (456.2, 148.6), (443.8, 150.2), (425.0, 149.4), (410.9, 147.8),
        (401.6, 141.6), (387.5, 145.0), (379.7, 145.9), (375.0, 143.1), (372.7, 135.3), (370.0, 132.2), (369.5,
        121.2), (371.1, 107.2), (374.2, 94.7), (379.7, 82.2), (387.5, 71.2), (396.9, 65.8), (409.4, 61.1),
    ],
}


def smooth(x, lo, hi):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def to_lab(bgr):
    return cv2.cvtColor(bgr.astype(np.float32) / 255, cv2.COLOR_BGR2LAB)


def to_bgr(lab):
    return np.clip(cv2.cvtColor(lab.astype(np.float32), cv2.COLOR_LAB2BGR) * 255, 0, 255)


def tidy(fg, hole):
    """Drops specks and closes the holes prints leave in a binary mask."""
    fg = fg.astype(np.uint8)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(fg)
    if n > 1:
        areas = stats[:, cv2.CC_STAT_AREA].copy()
        areas[0] = 0
        fg = (areas >= areas.max() * 0.2)[labels].astype(np.uint8)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(1 - fg)
    for i in range(1, n):
        if stats[i, cv2.CC_STAT_AREA] < fg.size * hole:
            fg[labels == i] = 1
    return fg


def photo_mask(bgr, outline=None):
    """Soft mask of the garment in a product photo (one item on a dark studio background)."""
    h, w = bgr.shape[:2]
    scale = 512 / max(h, w)
    small = cv2.resize(bgr, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    # Lift the shadows so black fabric separates from the near-black background.
    lifted = (255 * np.clip(small / 255.0 * 1.6, 0, 1) ** 0.45).astype(np.uint8)
    models = np.zeros((1, 65)), np.zeros((1, 65))
    if outline:
        rough = np.zeros(small.shape[:2], np.uint8)
        cv2.fillPoly(rough, [np.int32(np.array(p) * w / 1024 * scale) for p in outline], 1)
        band = np.ones((9, 9), np.uint8)
        sure, maybe = cv2.erode(rough, band), cv2.dilate(rough, band)
        mask = np.where(sure, cv2.GC_FGD, np.where(rough, cv2.GC_PR_FGD, np.where(maybe, cv2.GC_PR_BGD, cv2.GC_BGD))).astype(np.uint8)
        cv2.grabCut(lifted, mask, None, *models, 3, cv2.GC_INIT_WITH_MASK)
    else:
        mask = np.zeros(small.shape[:2], np.uint8)
        m = 10
        cv2.grabCut(lifted, mask, (m, m, small.shape[1] - 2 * m, small.shape[0] - 2 * m), *models, 8, cv2.GC_INIT_WITH_RECT)
    fg = tidy((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 0.01)
    soft = cv2.resize(fg.astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
    return np.clip(cv2.GaussianBlur(soft, (0, 0), 1.6), 0, 1)


def worn_mask(worn, alpha, outline=None):
    """Soft mask of the garment on the mannequin (a pale figure on a light background)."""
    if outline:
        k = 8  # draw large, then shrink, for a smooth edge
        big = np.zeros((worn.shape[0] * k, worn.shape[1] * k), np.uint8)
        cv2.fillPoly(big, [np.int32(np.array(outline) * k)], 255)
        fg = cv2.resize(big, (worn.shape[1], worn.shape[0]), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
        return cv2.GaussianBlur(fg, (0, 0), 0.8)
    near = cv2.dilate((alpha > 8).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    fg = ((cv2.GaussianBlur(to_lab(worn), (0, 0), 1.5)[..., 0] < 66) & near).astype(np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    return cv2.GaussianBlur(tidy(fg, 0.02).astype(np.float32), (0, 0), 1)


def violetness(lab, blur=1.2):
    soft = cv2.GaussianBlur(lab, (0, 0), blur)
    return (soft[..., 1] - soft[..., 2]) / np.sqrt(2) / (soft[..., 0] + 8)


def fabric_weight(lab, inside, rule):
    """0-1 per pixel: how much of it is fabric to recolour."""
    if rule["mode"] == "violet":
        return smooth(violetness(lab), *rule["hue"]) * inside
    L, a, b = lab[..., 0], lab[..., 1], lab[..., 2]
    mid = np.median(lab[inside > 0.95], axis=0)
    chroma = np.hypot(a - mid[1], b - mid[2])
    keep = np.maximum(smooth(L - mid[0], rule["light"] * 0.7, rule["light"]), smooth(chroma, rule["chroma"] * 0.6, rule["chroma"]))
    if rule.get("violet_print"):
        keep = np.maximum(keep, smooth(violetness(lab, 0.5), 0.03, 0.12))
    return inside * (1 - keep)


def recolor(bgr, inside, rule, tint):
    lab = to_lab(bgr)
    weight = fabric_weight(lab, inside, rule)
    target = to_lab(np.array([[[int(tint[i:i + 2], 16) for i in (5, 3, 1)]]], np.uint8))[0, 0]
    ref = np.percentile(lab[..., 0][weight > 0.9], 65)
    # Scale lightness and colour together: folds, seams and dark prints stay in proportion to the new colour.
    # Highlights are held back, so rim light on a dark original does not turn into white patches.
    ratio = lab[..., 0] / ref
    ratio = np.where(ratio > 1, 1 + 0.35 * np.tanh((ratio - 1) * 1.2), ratio)
    L = np.clip(target[0] * ratio, 0, 96)
    fade = np.clip(ratio, 0, 1)
    out = to_bgr(np.dstack([L, target[1] * fade, target[2] * fade]))
    w = weight[..., None]
    return bgr * (1 - w) + out * w


def write(public_path, image, options):
    out = PUBLIC / public_path.lstrip("/")
    out.parent.mkdir(parents=True, exist_ok=True)
    if not cv2.imwrite(str(out), image, options):
        raise SystemExit(f"Could not write {out}")


def main():
    only = set(sys.argv[1:])
    mannequin = cv2.imread(str(PUBLIC / "mannequin.png")).astype(np.float64)
    store = json.loads((ROOT / "data/store.json").read_text(encoding="utf-8"))
    for product in store["products"]:
        if only and product["id"] not in only:
            continue
        variants = [c for c in product.get("colors", []) if c.get("tint")]
        if not variants:
            continue
        rule = RULES.get(product["id"], DEFAULT_RULE)
        photo = cv2.imread(str(PUBLIC / product["image"].lstrip("/")))
        inside = photo_mask(photo, OUTLINES.get(product["id"])) if rule["mode"] == "plain" or rule.get("whole") else np.ones(photo.shape[:2], np.float32)
        cut = cv2.imread(str(PUBLIC / product["cutout"].lstrip("/")), cv2.IMREAD_UNCHANGED) if product.get("cutout") else None
        if cut is not None:
            # Recolour what the shopper sees (cut-out on the mannequin): some fabric is stored as see-through shade.
            alpha = cut[..., 3:] / 255.0
            worn = mannequin * (1 - alpha) + cut[..., :3] * alpha
            fabric = alpha[..., 0].astype(np.float32) if rule["mode"] == "violet" else worn_mask(worn, cut[..., 3], WORN_OUTLINES.get(product["id"]))
        for color in variants:
            write(color["image"], recolor(photo, inside, rule, color["tint"]).round().astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 88])
            if cut is not None and color.get("cutout"):
                if rule["mode"] == "violet":
                    rgba = np.dstack([recolor(cut[..., :3], fabric, rule, color["tint"]), cut[..., 3]])
                else:
                    # Garment from the recoloured view; outside it, keep only the dark shade the garment casts.
                    darker = 1 - worn.sum(axis=2) / np.maximum(mannequin.sum(axis=2), 1)
                    shade = np.clip(darker, 0, 0.6) * 255 * (cut[..., 3] > 0) * (1 - fabric)
                    a = fabric * 255 + shade
                    share = np.divide(fabric * 255, a, out=np.zeros_like(fabric, dtype=np.float64), where=a > 0)[..., None]
                    rgba = np.dstack([recolor(worn, fabric, rule, color["tint"]) * share, a])
                write(color["cutout"], np.clip(rgba.round(), 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])
            print(f"{product['id']}: {color['name']}")


if __name__ == "__main__":
    main()
