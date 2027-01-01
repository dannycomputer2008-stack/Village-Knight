#!/usr/bin/env python3
"""
Village Knight - Zone 1 (Village) v1.2 Automated Slicing & Unified Palette Script.
Extracts:
  - 8 idle sprites  (4 heroes 3/4 front-facing + 4 mobs/boss)
  - 8 atk  sprites  (4 heroes atk + 4 mobs/boss atk)
  - 4 front-facing chibi portraits (96x96)
  - 1 aligned 9:16 village background (540x960)
  - 1 unified 40-color warm-dark medieval palette swatch + manifest.json

Key v1.2 invariant:
  Each unit's `atk` frame is downsampled using its paired `idle` frame's
  scale ratio so body/head size stays locked when toggling idle <-> atk
  (e.g., Ogre King's raised club extends upward without shrinking his body).
"""

from __future__ import annotations

import argparse
import json
from collections import deque
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
from PIL import Image
from scipy import ndimage

HERO_SPECS = [
    ("hero_aria", 72, "hero", "healer"),
    ("hero_knight", 74, "hero", "tank"),
    ("hero_sylva", 72, "hero", "ranger"),
    ("hero_bram", 78, "hero", "mage"),
]

MOB_SPECS = [
    ("mob_cow", 64, "mob", "medium"),
    ("mob_scarecrow", 74, "mob", "medium"),
    ("mob_rooster", 56, "mob", "small"),
    ("boss_ogre_king", 136, "boss", "boss"),
]

PORTRAIT_NAMES = ["aria", "knight", "sylva", "bram"]

BAYER_4X4 = (
    np.array(
        [
            [0, 8, 2, 10],
            [12, 4, 14, 6],
            [3, 11, 1, 9],
            [15, 7, 13, 5],
        ],
        dtype=np.float32,
    )
    / 16.0
    - 0.5
)


def estimate_bg_color(arr: np.ndarray) -> np.ndarray:
    strip = np.concatenate(
        [
            arr[:8, :, :].reshape(-1, 3),
            arr[-8:, :, :].reshape(-1, 3),
            arr[:, :8, :].reshape(-1, 3),
            arr[:, -8:, :].reshape(-1, 3),
        ],
        axis=0,
    )
    return np.median(strip, axis=0).astype(np.float32)


def remove_gray_background(rgb: np.ndarray, tol: float = 28.0) -> np.ndarray:
    """Border floodfill + enclosed flat-gray cleanup + 1-2px halo defringe."""
    h, w, _ = rgb.shape
    arr = rgb.astype(np.float32)
    bg_color = estimate_bg_color(arr)

    diff = np.linalg.norm(arr - bg_color[None, None, :], axis=2)
    sat = arr.max(axis=2) - arr.min(axis=2)

    bg_cand = (diff < tol) & (sat < 22.0)

    bg_mask = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if bg_cand[0, x]:
            bg_mask[0, x] = True
            q.append((0, x))
        if bg_cand[h - 1, x]:
            bg_mask[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(1, h - 1):
        if bg_cand[y, 0]:
            bg_mask[y, 0] = True
            q.append((y, 0))
        if bg_cand[y, w - 1]:
            bg_mask[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not bg_mask[ny, nx] and bg_cand[ny, nx]:
                bg_mask[ny, nx] = True
                q.append((ny, nx))

    # Enclosed flat gray holes (inside bow, between legs, etc.)
    tight_bg = (diff < 14.0) & (sat < 10.0) & (~bg_mask)
    labeled, n_comp = ndimage.label(tight_bg)
    if n_comp > 0:
        sizes = ndimage.sum(tight_bg, labeled, index=range(1, n_comp + 1))
        for idx, sz in enumerate(sizes, start=1):
            if sz >= 16:
                comp = labeled == idx
                if arr[comp].std(axis=0).mean() < 5.0:
                    bg_mask |= comp

    # Tiny isolated noise speckles
    fg_mask = ~bg_mask
    fg_lbl, fg_n = ndimage.label(fg_mask)
    if fg_n > 0:
        fg_sizes = ndimage.sum(fg_mask, fg_lbl, index=range(1, fg_n + 1))
        for idx, sz in enumerate(fg_sizes, start=1):
            if sz < 22:
                bg_mask[fg_lbl == idx] = True

    alpha = np.where(bg_mask, 0, 255).astype(np.uint8)

    fg = alpha > 0
    eroded = ndimage.binary_erosion(fg, iterations=2)
    edge_ring = fg & (~eroded)
    clean_rgb = arr.copy()
    for y, x in np.argwhere(edge_ring):
        d = diff[y, x]
        s = sat[y, x]
        if d < 36.0 and s < 26.0:
            alpha[y, x] = 0
            continue
        if d < 58.0 and s < 32.0:
            lum = 0.299 * clean_rgb[y, x, 0] + 0.587 * clean_rgb[y, x, 1] + 0.114 * clean_rgb[y, x, 2]
            if lum > 95:
                clean_rgb[y, x] = clean_rgb[y, x] * 0.65

    return np.dstack([np.clip(clean_rgb, 0, 255).astype(np.uint8), alpha])


def split_sheet_into_four_cc(rgba: np.ndarray, expected: int = 4, attach_dist: float = 36.0) -> List[np.ndarray]:
    """2D 8-connected component splitting so weapons, arcs & sparkles stay attached."""
    alpha = rgba[:, :, 3] > 0
    struct = np.ones((3, 3), dtype=int)
    labeled, n_comp = ndimage.label(alpha, structure=struct)
    if n_comp < expected:
        raise RuntimeError(f"Expected >= {expected} connected components, got {n_comp}")

    sizes = ndimage.sum(alpha, labeled, index=range(1, n_comp + 1))
    order = np.argsort(sizes)[::-1]
    main_ids = [int(i + 1) for i in order[:expected]]

    centroids_x = []
    for cid in main_ids:
        _, xs = np.where(labeled == cid)
        centroids_x.append(float(xs.mean()))
    sorted_ids = [cid for _, cid in sorted(zip(centroids_x, main_ids), key=lambda p: p[0])]
    masks = [labeled == cid for cid in sorted_ids]

    if n_comp > expected:
        dist_maps = [ndimage.distance_transform_edt(~m) for m in masks]
        for cid in range(1, n_comp + 1):
            if cid in sorted_ids:
                continue
            comp = labeled == cid
            ys, xs = np.where(comp)
            cy, cx = int(round(ys.mean())), int(round(xs.mean()))
            dists = [dm[cy, cx] for dm in dist_maps]
            best_idx = int(np.argmin(dists))
            if dists[best_idx] < attach_dist:
                masks[best_idx] |= comp

    crops: List[np.ndarray] = []
    for m in masks:
        isolated = rgba.copy()
        isolated[~m, 3] = 0
        crops.append(crop_tight_rgba(isolated))
    return crops


def crop_tight_rgba(rgba: np.ndarray) -> np.ndarray:
    ys, xs = np.where(rgba[:, :, 3] > 128)
    if len(ys) == 0:
        return rgba
    return rgba[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1].copy()


def build_unified_palette(
    bg_img: Image.Image,
    hero_crops: List[np.ndarray],
    mob_crops: List[np.ndarray],
    total_colors: int = 40,
) -> np.ndarray:
    bg_small = np.array(bg_img.resize((120, 213), Image.Resampling.BILINEAR), dtype=np.uint8)
    bg_pts = bg_small.reshape(-1, 3)

    def sample_opaque(crops: List[np.ndarray], target_n: int) -> np.ndarray:
        pts = [c[c[:, :, 3] > 128][:, :3] for c in crops]
        all_rgb = np.concatenate(pts, axis=0)
        rng = np.random.default_rng(42)
        idx = rng.choice(len(all_rgb), size=min(target_n, len(all_rgb)), replace=False)
        return all_rgb[idx]

    hero_pts = sample_opaque(hero_crops, 24000)
    mob_pts = sample_opaque(mob_crops, 12000)

    all_pts = np.concatenate([bg_pts, hero_pts, mob_pts], axis=0)
    side = int(np.ceil(np.sqrt(len(all_pts))))
    pad = side * side - len(all_pts)
    if pad > 0:
        all_pts = np.concatenate([all_pts, bg_pts[:pad]], axis=0)
    mosaic = Image.fromarray(all_pts.reshape(side, side, 3), mode="RGB")

    # Reserve 5 anchor colors so outlines, torch glow, skin/ivory, ogre green & arcane blue stay crisp
    anchors = np.array(
        [
            [24, 19, 28],     # warm-dark ink outline
            [250, 202, 92],   # warm torch / gold highlight
            [244, 232, 210],  # ivory / robe / cow white
            [112, 168, 76],   # ogre king mossy green
            [92, 186, 248],   # arcane orb / mana cyan-blue
        ],
        dtype=np.uint8,
    )
    q_count = total_colors - len(anchors)
    q_img = mosaic.quantize(colors=q_count, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    raw_pal = np.array(q_img.getpalette()[: q_count * 3], dtype=np.uint8).reshape(q_count, 3)
    return np.vstack([anchors, raw_pal])


def quantize_nearest(rgb: np.ndarray, palette: np.ndarray) -> np.ndarray:
    weights = np.array([0.299, 0.587, 0.114], dtype=np.float32)
    h, w, _ = rgb.shape
    flat = rgb.reshape(-1, 3).astype(np.float32)
    pal = palette.astype(np.float32)
    out = np.empty((len(flat), 3), dtype=np.uint8)
    chunk = 8192
    for i in range(0, len(flat), chunk):
        f = flat[i : i + chunk]
        d = ((f[:, None, :] - pal[None, :, :]) ** 2 * weights[None, None, :]).sum(axis=2)
        out[i : i + chunk] = palette[np.argmin(d, axis=1)]
    return out.reshape(h, w, 3)


def quantize_ordered_dither(rgb: np.ndarray, palette: np.ndarray, strength: float = 10.0) -> np.ndarray:
    h, w, _ = rgb.shape
    bayer = np.tile(BAYER_4X4, (h // 4 + 1, w // 4 + 1))[:h, :w, None]
    return quantize_nearest(np.clip(rgb.astype(np.float32) + bayer * strength, 0, 255), palette)


def save_palette_swatch(palette: np.ndarray, out_path: Path) -> None:
    cols = 8
    rows = int(np.ceil(len(palette) / cols))
    cell = 24
    img = Image.new("RGB", (cols * cell, rows * cell), (24, 19, 28))
    arr = np.array(img)
    for i, color in enumerate(palette):
        r, c = divmod(i, cols)
        arr[r * cell : (r + 1) * cell, c * cell : (c + 1) * cell] = color
    Image.fromarray(arr).save(out_path)


def extract_sprite_at_scale(
    crop_rgba: np.ndarray,
    scale: float,
    palette: np.ndarray,
) -> Tuple[Image.Image, Dict[str, int]]:
    ch, cw, _ = crop_rgba.shape
    target_w = max(1, int(round(cw * scale)))
    target_h = max(1, int(round(ch * scale)))

    rgb = crop_rgba[:, :, :3].astype(np.float32)
    a = crop_rgba[:, :, 3:4].astype(np.float32) / 255.0
    premul = np.clip(rgb * a, 0, 255).astype(np.uint8)
    rgb_im = Image.fromarray(premul, mode="RGB").resize((target_w, target_h), Image.Resampling.LANCZOS)
    a_im = Image.fromarray(crop_rgba[:, :, 3], mode="L").resize((target_w, target_h), Image.Resampling.LANCZOS)

    a_arr = np.array(a_im, dtype=np.float32) / 255.0
    rgb_arr = np.array(rgb_im, dtype=np.float32)
    unpremul = np.clip(rgb_arr / np.maximum(a_arr[:, :, None], 1e-3), 0, 255)

    alpha_bin = np.where(a_arr >= 0.45, 255, 0).astype(np.uint8)
    quant_rgb = quantize_nearest(unpremul, palette)

    tight = crop_tight_rgba(np.dstack([quant_rgb, alpha_bin]))
    th, tw, _ = tight.shape

    # Compute foot anchor from the bottom-20% opaque pixels centroid so wide capes/swings
    # don't shift the character's planted feet horizontally between idle and atk!
    foot_band = tight[max(0, th - max(6, int(th * 0.22))) :, :, 3] > 128
    _, fxs = np.where(foot_band)
    anchor_x = int(round(fxs.mean())) if len(fxs) > 0 else int(tw // 2)

    meta = {
        "width": int(tw),
        "height": int(th),
        "anchor_x": anchor_x,
        "anchor_y": int(th - 1),
        "foot_offset_y": 0,
    }
    return Image.fromarray(tight, mode="RGBA"), meta


def extract_front_portrait(crop_rgba: np.ndarray, palette: np.ndarray, size: int = 96) -> Image.Image:
    """Crisp front-facing portrait centered on a warm-dark medieval frame."""
    h, w, _ = crop_rgba.shape
    side = int(max(w, h) * 1.06)
    canvas_rgba = np.zeros((side, side, 4), dtype=np.uint8)
    ox = (side - w) // 2
    oy = max(0, side - h - int(side * 0.02))
    canvas_rgba[oy : oy + h, ox : ox + w] = crop_rgba

    # Composite onto dark warm-medieval frame bg (#221a28)
    bg_col = np.array([34, 26, 40], dtype=np.float32)
    a = canvas_rgba[:, :, 3:4].astype(np.float32) / 255.0
    comp = canvas_rgba[:, :, :3].astype(np.float32) * a + bg_col[None, None, :] * (1.0 - a)
    im = Image.fromarray(np.clip(comp, 0, 255).astype(np.uint8), mode="RGB")
    resized = im.resize((size, size), Image.Resampling.LANCZOS)
    # Keep portraits slightly richer (45% quantized + 55% smooth original) for crisp eyes & faces
    q = quantize_nearest(np.array(resized), palette).astype(np.float32)
    blended = np.clip(q * 0.45 + np.array(resized, dtype=np.float32) * 0.55, 0, 255).astype(np.uint8)
    return Image.fromarray(blended, mode="RGB")


def main() -> None:
    parser = argparse.ArgumentParser(description="Slice & quantize Village Knight Zone 1 v1.2 assets.")
    parser.add_argument("--heroes-idle", required=True)
    parser.add_argument("--heroes-atk", required=True)
    parser.add_argument("--mobs-idle", required=True)
    parser.add_argument("--mobs-atk", required=True)
    parser.add_argument("--portraits", required=True)
    parser.add_argument("--bg", required=True)
    parser.add_argument("--out", default="assets")
    parser.add_argument("--colors", type=int, default=40)
    parser.add_argument("--bg-width", type=int, default=540)
    parser.add_argument("--portrait-size", type=int, default=96)
    args = parser.parse_args()

    out_dir = Path(args.out)
    sprites_dir = out_dir / "sprites"
    portraits_dir = out_dir / "portraits"
    sprites_dir.mkdir(parents=True, exist_ok=True)
    portraits_dir.mkdir(parents=True, exist_ok=True)

    # Remove stale v1.0 single-frame sprites if present
    for old_f in sprites_dir.glob("*.png"):
        old_f.unlink()
    for old_p in portraits_dir.glob("*.png"):
        old_p.unlink()

    bg_im = Image.open(args.bg).convert("RGB")
    h_idle_crops = split_sheet_into_four_cc(remove_gray_background(np.array(Image.open(args.heroes_idle).convert("RGB"))), 4, attach_dist=38.0)
    h_atk_crops = split_sheet_into_four_cc(remove_gray_background(np.array(Image.open(args.heroes_atk).convert("RGB"))), 4, attach_dist=42.0)
    m_idle_crops = split_sheet_into_four_cc(remove_gray_background(np.array(Image.open(args.mobs_idle).convert("RGB"))), 4, attach_dist=36.0)
    m_atk_crops = split_sheet_into_four_cc(remove_gray_background(np.array(Image.open(args.mobs_atk).convert("RGB"))), 4, attach_dist=42.0)
    p_crops = split_sheet_into_four_cc(remove_gray_background(np.array(Image.open(args.portraits).convert("RGB"))), 4, attach_dist=32.0)

    palette = build_unified_palette(bg_im, h_idle_crops + h_atk_crops, m_idle_crops + m_atk_crops, total_colors=args.colors)
    save_palette_swatch(palette, out_dir / "palette.png")

    manifest: Dict[str, object] = {
        "version": "1.2",
        "zone": "village",
        "palette_colors": int(len(palette)),
        "palette_hex": [f"#{r:02x}{g:02x}{b:02x}" for r, g, b in palette],
        "background": {},
        "sprites": {},
        "portraits": {},
    }

    bg_w = args.bg_width
    bg_h = int(round(bg_w * 16 / 9))
    bg_arr = np.array(bg_im.resize((bg_w, bg_h), Image.Resampling.LANCZOS), dtype=np.float32)
    bg_quant = quantize_ordered_dither(bg_arr, palette, strength=10.0).astype(np.float32)
    bg_aligned = np.clip(bg_quant * 0.70 + bg_arr * 0.30, 0, 255).astype(np.uint8)
    Image.fromarray(bg_aligned, mode="RGB").save(out_dir / "bg_village.png", optimize=True)
    manifest["background"] = {
        "file": "assets/bg_village.png",
        "width": bg_w,
        "height": bg_h,
        "aspect": "9:16",
        "alignment": "70% unified 40-color ordered-dither palette + 30% original tone",
    }

    # Export hero idle + atk using locked idle scale so body size stays consistent
    for (unit_key, target_h, role, subtype), idle_c, atk_c in zip(HERO_SPECS, h_idle_crops, h_atk_crops):
        scale = target_h / float(idle_c.shape[0])
        for pose, crop in (("idle", idle_c), ("atk", atk_c)):
            fname = f"{unit_key}_{pose}.png"
            im, meta = extract_sprite_at_scale(crop, scale, palette)
            im.save(sprites_dir / fname, optimize=True)
            meta.update({"file": f"assets/sprites/{fname}", "role": role, "subtype": subtype, "pose": pose, "unit": unit_key})
            manifest["sprites"][f"{unit_key}_{pose}"] = meta

    # Export mob/boss idle + atk using locked idle scale
    for (unit_key, target_h, role, subtype), idle_c, atk_c in zip(MOB_SPECS, m_idle_crops, m_atk_crops):
        scale = target_h / float(idle_c.shape[0])
        for pose, crop in (("idle", idle_c), ("atk", atk_c)):
            fname = f"{unit_key}_{pose}.png"
            im, meta = extract_sprite_at_scale(crop, scale, palette)
            im.save(sprites_dir / fname, optimize=True)
            meta.update({"file": f"assets/sprites/{fname}", "role": role, "subtype": subtype, "pose": pose, "unit": unit_key})
            manifest["sprites"][f"{unit_key}_{pose}"] = meta

    # Export crisp front-facing chibi portraits (96x96)
    for name, crop in zip(PORTRAIT_NAMES, p_crops):
        fname = f"portrait_{name}.png"
        p_im = extract_front_portrait(crop, palette, size=args.portrait_size)
        p_im.save(portraits_dir / fname, optimize=True)
        manifest["portraits"][f"hero_{name}"] = {
            "file": f"assets/portraits/{fname}",
            "width": args.portrait_size,
            "height": args.portrait_size,
            "source": "front_facing_chibi_portrait_sheet",
        }

    (out_dir / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Done! v1.2 exported {len(manifest['sprites'])} sprites (8 idle + 8 atk), {len(manifest['portraits'])} portraits ({args.portrait_size}x{args.portrait_size}), palette {len(palette)} colors.")


if __name__ == "__main__":
    main()
