#!/usr/bin/env python3
"""Village Knight v4.14 — True 2-segment articulated Knight walk cycle baker.
- Preserves upper body, helmet, shield, sword, red cape, and arm swing identical to v4.13.
- Cleanly removes the two static old knee-guards frozen below the armor skirt hem (y >= 59).
- Draws two independent articulated legs (Thigh + Moving Knee-Guard Plate + Shin + Pointed Steel Boot):
    * Stepping leg: clearly bent knee (thigh lifted forward, shin tucked back), boot lifted off ground.
    * Supporting leg: straight knee, pointed steel boot flat on baseline y=76.
    * Knee-guard plate moves, bends, and rotates WITH each leg's actual knee joint!
- Strict 24-color hard-pixel quantization (zero dither, binary alpha).
- Outputs assets/sprites/hero_knight_walk1..4.png + v415_knight_walk_skirt_check.png.
"""
import json
import math
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

BASE = "/working_dir/c_cf9ae8f4c7d260ac/village_slice"
OUT_DIR = "/working_dir/c_cf9ae8f4c7d260ac/artifacts/file_generation/ttl=63d/output"

with open(os.path.join(BASE, "assets/manifest.json"), "r", encoding="utf-8") as f:
    manifest = json.load(f)


def quantize_hard_pixel(rgba_arr, colors=24):
    """Opaque-only FASTOCTREE quantization, zero dither, strictly binary alpha."""
    im = Image.fromarray(rgba_arr, "RGBA")
    arr = np.array(im)
    mask = arr[:, :, 3] > 127
    if not np.any(mask):
        return arr
    rgb = Image.fromarray(arr[:, :, :3], "RGB")
    pal = rgb.quantize(colors=colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    qrgb = np.array(pal.convert("RGB"))
    out = np.zeros_like(arr)
    out[mask, :3] = qrgb[mask]
    out[mask, 3] = 255
    return out


def shade(col, brightness):
    r, g, b = col
    return (
        int(np.clip(round(r * brightness), 0, 255)),
        int(np.clip(round(g * brightness), 0, 255)),
        int(np.clip(round(b * brightness), 0, 255)),
        255,
    )


OUTLINE = (24, 19, 28, 255)
STEEL_DARK = (68, 66, 72)
STEEL_MID = (98, 98, 102)
STEEL_LIGHT = (142, 142, 144)
LEATHER = (92, 60, 42)


def solve_knee_2d(hip, ankle, l1, l2):
    """2-bone IK solving a human knee bending FORWARD (+x direction)."""
    hx, hy = hip
    ax, ay = ankle
    dx, dy = ax - hx, ay - hy
    dist = math.hypot(dx, dy)
    max_reach = l1 + l2 - 0.15
    min_reach = abs(l1 - l2) + 0.15
    d = max(min_reach, min(max_reach, dist))
    base_ang = math.atan2(dy, dx)
    # Cosine rule for hip angle offset
    cos_a = (l1 * l1 + d * d - l2 * l2) / (2.0 * l1 * d)
    cos_a = max(-1.0, min(1.0, cos_a))
    off_ang = math.acos(cos_a)
    # Two candidate knees: choose the one pointing FORWARD (higher x)
    k1 = (hx + math.cos(base_ang - off_ang) * l1, hy + math.sin(base_ang - off_ang) * l1)
    k2 = (hx + math.cos(base_ang + off_ang) * l1, hy + math.sin(base_ang + off_ang) * l1)
    return k1 if k1[0] >= k2[0] else k2


def draw_thick_segment(layer, p0, p1, radius, col_dark, col_mid, col_light):
    """Rasterize a crisp steel armored bone segment with shading along its normal."""
    x0, y0 = p0
    x1, y1 = p1
    dx, dy = x1 - x0, y1 - y0
    seg_len = max(1e-5, math.hypot(dx, dy))
    nx, ny = -dy / seg_len, dx / seg_len  # normal pointing roughly +x (front)
    if nx < 0:
        nx, ny = -nx, -ny
    H, W = layer.shape[:2]
    xmin = max(0, int(math.floor(min(x0, x1) - radius - 1)))
    xmax = min(W - 1, int(math.ceil(max(x0, x1) + radius + 1)))
    ymin = max(0, int(math.floor(min(y0, y1) - radius - 1)))
    ymax = min(H - 1, int(math.ceil(max(y0, y1) + radius + 1)))
    for y in range(ymin, ymax + 1):
        for x in range(xmin, xmax + 1):
            t = ((x - x0) * dx + (y - y0) * dy) / (seg_len * seg_len)
            t = max(0.0, min(1.0, t))
            px = x0 + t * dx
            py = y0 + t * dy
            d = math.hypot(x - px, y - py)
            if d <= radius:
                # Side along front-facing normal for crisp cylindrical steel shading
                side = (x - px) * nx + (y - py) * ny
                if side > radius * 0.35:
                    layer[y, x] = col_light
                elif side > -radius * 0.25:
                    layer[y, x] = col_mid
                else:
                    layer[y, x] = col_dark


def make_knee_plate(brightness=1.0):
    """Crisp domed steel knee-guard (poleyn) 6x6 sprite."""
    grid = [
        ".MLL..",
        "DMMLL.",
        "DMMLM.",
        "DDMMD.",
        ".DDDD.",
    ]
    cmap = {
        ".": (0, 0, 0, 0),
        "D": shade(STEEL_DARK, brightness),
        "M": shade(STEEL_MID, brightness),
        "L": shade(STEEL_LIGHT, brightness),
    }
    arr = np.zeros((len(grid), len(grid[0]), 4), dtype=np.uint8)
    for y, row in enumerate(grid):
        for x, ch in enumerate(row):
            arr[y, x] = cmap[ch]
    return arr


def make_pointed_boot(brightness=1.0):
    """v4.4-style pointed steel-grey armored boot (12x6, flat sole at bottom)."""
    grid = [
        ".BBBBB......",
        ".DMMLM......",
        "DMMLLMM.....",
        "DMMLLMMMM...",
        "DDMMMMMMMLD.",
        ".DDDDDDDDDD.",
    ]
    cmap = {
        ".": (0, 0, 0, 0),
        "B": shade(LEATHER, brightness),
        "D": shade(STEEL_DARK, brightness),
        "M": shade(STEEL_MID, brightness),
        "L": shade(STEEL_LIGHT, brightness),
    }
    arr = np.zeros((len(grid), len(grid[0]), 4), dtype=np.uint8)
    for y, row in enumerate(grid):
        for x, ch in enumerate(row):
            arr[y, x] = cmap[ch]
    return arr


def stamp_centered(layer, src, cx, cy, rot_deg=0.0):
    """Stamp sprite rotated by NEAREST around its center onto layer."""
    im = Image.fromarray(src, "RGBA")
    if abs(rot_deg) > 1.5:
        im = im.rotate(rot_deg, resample=Image.NEAREST, expand=True)
    arr = np.array(im)
    sh, sw = arr.shape[:2]
    H, W = layer.shape[:2]
    px = int(round(cx - sw / 2.0))
    py = int(round(cy - sh / 2.0))
    for y in range(sh):
        yy = py + y
        if 0 <= yy < H:
            for x in range(sw):
                xx = px + x
                if 0 <= xx < W and arr[y, x, 3] > 128:
                    layer[yy, xx] = arr[y, x]


def draw_articulated_leg(canvas, hip, foot_target, boot_deg, brightness):
    """Draw a complete 2-segment articulated leg with 1px dark outline and moving knee-guard."""
    H, W = canvas.shape[:2]
    layer = np.zeros((H, W, 4), dtype=np.uint8)

    # Ankle sits 4px above the bottom flat sole of the pointed boot
    ankle = (foot_target[0] - 1.0, foot_target[1] - 3.5)
    L1, L2 = 7.4, 7.6
    knee = solve_knee_2d(hip, ankle, L1, L2)

    col_d = shade(STEEL_DARK, brightness)
    col_m = shade(STEEL_MID, brightness)
    col_l = shade(STEEL_LIGHT, brightness)

    # 1. Thigh (hip -> knee)
    draw_thick_segment(layer, hip, knee, 2.7, col_d, col_m, col_l)
    # 2. Shin (knee -> ankle)
    draw_thick_segment(layer, knee, ankle, 2.35, col_d, col_m, col_l)
    # 3. Pointed steel boot at ankle/foot
    boot = make_pointed_boot(brightness)
    boot_cy = foot_target[1] - 2.4
    boot_cx = foot_target[0] + 1.6
    stamp_centered(layer, boot, boot_cx, boot_cy, rot_deg=boot_deg)

    # 4. Moving knee-guard plate (poleyn) centered RIGHT ON the live knee joint, rotating with joint!
    thigh_ang = math.degrees(math.atan2(knee[1] - hip[1], knee[0] - hip[0])) - 90.0
    shin_ang = math.degrees(math.atan2(ankle[1] - knee[1], ankle[0] - knee[0])) - 90.0
    knee_rot = -(thigh_ang + shin_ang) * 0.45
    knee_plate = make_knee_plate(min(1.08, brightness * 1.06))
    stamp_centered(layer, knee_plate, knee[0] + 0.6, knee[1], rot_deg=knee_rot)

    # Crisp 1px dark outline around the whole articulated leg
    alpha = layer[:, :, 3] > 128
    dil = ndimage.binary_dilation(alpha, structure=np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]]))
    ring = dil & (~alpha)
    layer[ring] = OUTLINE

    # Composite onto canvas
    mask = layer[:, :, 3] > 128
    canvas[mask] = layer[mask]

    # Measure knee bend angle (180° = fully straight, < 150° = clearly bent)
    v1 = (hip[0] - knee[0], hip[1] - knee[1])
    v2 = (ankle[0] - knee[0], ankle[1] - knee[1])
    dot = v1[0] * v2[0] + v1[1] * v2[1]
    n1, n2 = max(1e-5, math.hypot(*v1)), max(1e-5, math.hypot(*v2))
    bend_deg = math.degrees(math.acos(max(-1.0, min(1.0, dot / (n1 * n2)))))

    # Measure actual bottom foot pixel X center
    ys, xs = np.where(alpha)
    max_y = int(ys.max())
    bot_xs = xs[ys >= max_y - 2]
    foot_cx = float(bot_xs.mean()) if len(bot_xs) else foot_target[0]
    return knee, knee_rot, bend_deg, foot_cx, max_y


# --- Load Knight idle sprite & erase ONLY the two old static leg/knee-guard blocks below skirt hem ---
src_path = os.path.join(BASE, "assets/sprites/hero_knight_idle.png")
src_rgba = np.array(Image.open(src_path).convert("RGBA"))
sh, sw = src_rgba.shape[:2]

upper = src_rgba.copy()
# Erase ONLY old static thigh/knee-guard pixels below armor skirt hem (y >= 59):
#   preserve red cape (x <= 22) and red-cross shield (x >= 53, tip ends at y=62).
for y in range(59, sh):
    for x in range(23, 53):
        # Preserve dark red cape lining tucked right behind between the thighs (y <= 63, x=34..39)
        if y <= 62 and 34 <= x <= 39:
            r, g, b, a = upper[y, x]
            if r > g + 25 and r > b + 25:
                continue
        upper[y, x] = (0, 0, 0, 0)
# Trim stray old leg tips extending below row 63 outside cape/shield
for y in range(63, sh):
    for x in range(20, 56):
        upper[y, x] = (0, 0, 0, 0)

u_meta = manifest["sprites"]["hero_knight_idle"]
upper_hip_x = u_meta["anchor_x"]

CW, CH = 84, 80
HIP_X = 42
GROUND_Y = 76
UPPER_OFFSET_Y = -10  # matches v4.13 upper body placement

# Gait specs preserving exact big stride (+10.7 / -12.1px) and +-1px torso bounce!
# Each frame: (body_dy, body_rot, far_dx, far_lift, far_boot_deg, near_dx, near_lift, near_boot_deg, label)
frames_spec = [
    (+1,  0.0, -12.1, 1, -24, +10.7, 0,   0, "F1: Contact A (Near FWD / Far Push)"),
    (-1,  1.0,  +1.0, 4.5, -30,  -0.5, 0,   0, "F2: Passing A (Far Knee Bent / Lifted)"),
    (+1, -1.0, +10.7, 0,   0, -12.1, 1, -24, "F3: Contact B (Far FWD / Near Push)"),
    (-1,  1.0,  -0.5, 0,   0,  +1.0, 4.5, -30, "F4: Passing B (Near Knee Bent / Lifted)"),
]

results = []
baked_images = []
for idx, (b_dy, b_rot, f_dx, f_lift, f_boot, n_dx, n_lift, n_boot, label) in enumerate(frames_spec):
    canvas = np.zeros((CH, CW, 4), dtype=np.uint8)

    # Hip anchors tucked cleanly under armor skirt hem
    far_hip = (HIP_X + 3.5, GROUND_Y - 18.0 + b_dy)
    near_hip = (HIP_X - 3.5, GROUND_Y - 18.0 + b_dy)

    # v4.15 Layer Order: draw BOTH legs FIRST so upper thighs tuck cleanly INSIDE the armor skirt/tasset!
    # 1. Far leg (subtle 0.84 steel-grey depth, no muddy cast)
    f_foot_target = (HIP_X + f_dx, GROUND_Y - f_lift)
    f_knee, f_krot, f_bend, f_foot_cx, f_bot_y = draw_articulated_leg(
        canvas, far_hip, f_foot_target, f_boot, brightness=0.84
    )

    # 2. Near leg (1.00 unified steel-grey matching chestplate/helmet)
    n_foot_target = (HIP_X + n_dx, GROUND_Y - n_lift)
    n_knee, n_krot, n_bend, n_foot_cx, n_bot_y = draw_articulated_leg(
        canvas, near_hip, n_foot_target, n_boot, brightness=1.00
    )

    # 3. Upper body + armor skirt/tasset stamped ON TOP of BOTH legs!
    up_im = Image.fromarray(upper, "RGBA")
    if b_rot != 0:
        up_im = up_im.rotate(b_rot, resample=Image.NEAREST, expand=False)
    up_arr = np.array(up_im)
    up_h, up_w = up_arr.shape[:2]
    ux = int(round(HIP_X - upper_hip_x))
    uy = int(round((GROUND_Y - 15 + b_dy) - 59))
    for y in range(up_h):
        yy = uy + y
        if 0 <= yy < CH:
            for x in range(up_w):
                xx = ux + x
                if 0 <= xx < CW and up_arr[y, x, 3] > 128:
                    canvas[yy, xx] = up_arr[y, x]

    # Hard-pixel 24-color quantization, zero dither, strictly binary alpha
    canvas_q = quantize_hard_pixel(canvas, colors=24)

    key = f"hero_knight_walk{idx + 1}"
    out_path = os.path.join(BASE, f"assets/sprites/{key}.png")
    Image.fromarray(canvas_q, "RGBA").save(out_path, "PNG")
    baked_images.append(Image.fromarray(canvas_q, "RGBA"))

    near_off = round(n_foot_cx - HIP_X, 1)
    far_off = round(f_foot_cx - HIP_X, 1)
    info = {
        "key": key,
        "label": label,
        "width": CW,
        "height": CH,
        "anchor_x": HIP_X,
        "anchor_y": GROUND_Y,
        "foot_offset_y": 0,
        "near_foot_dx": near_off,
        "far_foot_dx": far_off,
        "body_dy": b_dy,
        "near_lift": n_lift,
        "far_lift": f_lift,
        "near_knee": (round(n_knee[0], 1), round(n_knee[1], 1)),
        "far_knee": (round(f_knee[0], 1), round(f_knee[1], 1)),
        "near_hip": near_hip,
        "far_hip": far_hip,
        "near_ankle": (round(n_foot_target[0] - 1.0, 1), round(n_foot_target[1] - 3.5, 1)),
        "far_ankle": (round(f_foot_target[0] - 1.0, 1), round(f_foot_target[1] - 3.5, 1)),
        "near_bend_deg": round(n_bend, 1),
        "far_bend_deg": round(f_bend, 1),
        "near_knee_rot": round(n_krot, 1),
        "far_knee_rot": round(f_krot, 1),
        "unique_colors": int(len(np.unique(canvas_q[canvas_q[:, :, 3] > 128, :3].reshape(-1, 3), axis=0))),
    }
    results.append(info)
    print(
        f"{key} | near_dx={near_off:+.1f}px (knee {info['near_knee']}, bend={info['near_bend_deg']}°) "
        f"| far_dx={far_off:+.1f}px (knee {info['far_knee']}, bend={info['far_bend_deg']}°) "
        f"| body_dy={b_dy:+d}px | colors={info['unique_colors']}"
    )

# Update manifest.json
manifest["version"] = "4.15"
for r in results:
    k = r["key"]
    manifest["sprites"][k] = {
        "width": r["width"],
        "height": r["height"],
        "anchor_x": r["anchor_x"],
        "anchor_y": r["anchor_y"],
        "foot_offset_y": r["foot_offset_y"],
        "file": f"assets/sprites/{k}.png",
        "role": "hero",
        "subtype": "tank",
        "pose": k.replace("hero_knight_", ""),
        "unit": "hero_knight",
        "leg_offsets_vs_hip": {
            "hip_x": HIP_X,
            "near_foot_dx_px": r["near_foot_dx"],
            "far_foot_dx_px": r["far_foot_dx"],
            "body_dy_px": r["body_dy"],
            "near_lift_px": r["near_lift"],
            "far_lift_px": r["far_lift"],
            "near_knee_xy": list(r["near_knee"]),
            "far_knee_xy": list(r["far_knee"]),
            "near_knee_bend_deg": r["near_bend_deg"],
            "far_knee_bend_deg": r["far_bend_deg"],
        },
    }

with open(os.path.join(BASE, "assets/manifest.json"), "w", encoding="utf-8") as f:
    json.dump(manifest, f, indent=2, ensure_ascii=False)

# --- Build v415_knight_walk_skirt_check.png (4x enlarged + articulated joint overlay) ---
SCALE = 4
PAD = 24
CELL_W = CW * SCALE
CELL_H = CH * SCALE
HEADER_H = 62
FOOTER_H = 112
IMG_W = CELL_W * 4 + PAD * 5
IMG_H = HEADER_H + CELL_H + FOOTER_H

check = Image.new("RGB", (IMG_W, IMG_H), (26, 22, 30))
cd = ImageDraw.Draw(check)


def get_font(sz, bold=True):
    for p in (
        [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        ]
        if bold
        else [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        ]
    ):
        if os.path.exists(p):
            return ImageFont.truetype(p, sz)
    return ImageFont.load_default()


cd.text(
    (IMG_W // 2, 22),
    "Knight Walk Cycle v4.15 — Skirt-Occluded Upper Thighs & Unified Steel-Grey (4x Magnified)",
    font=get_font(17),
    fill=(250, 212, 118),
    anchor="mm",
)
cd.text(
    (IMG_W // 2, 45),
    "CYAN = Near leg knee-guard & joint   |   AMBER = Far leg knee-guard & joint   |   BLUE line = ground y=76   |   Upper body/cape/shield unchanged",
    font=get_font(11, False),
    fill=(215, 208, 198),
    anchor="mm",
)

for i, (im, r) in enumerate(zip(baked_images, results)):
    x0 = PAD + i * (CELL_W + PAD)
    y0 = HEADER_H
    cd.rectangle([x0, y0, x0 + CELL_W, y0 + CELL_H], fill=(56, 52, 62), outline=(146, 126, 94), width=2)
    gy = y0 + GROUND_Y * SCALE
    cd.line([(x0 + 4, gy), (x0 + CELL_W - 4, gy)], fill=(110, 198, 255), width=2)
    hx = x0 + HIP_X * SCALE
    cd.line([(hx, y0 + 4), (hx, y0 + CELL_H - 4)], fill=(255, 86, 86, 180), width=1)

    big = im.resize((CELL_W, CELL_H), Image.NEAREST)
    check.paste(big, (x0, y0), big)

    # Overlay miniature articulated bone & knee-guard callouts in the zoomed bottom corner
    for label_prefix, hip, knee, ankle, col in [
        ("F", r["far_hip"], r["far_knee"], r["far_ankle"], (255, 190, 64)),
        ("N", r["near_hip"], r["near_knee"], r["near_ankle"], (72, 240, 255)),
    ]:
        px_h = (x0 + hip[0] * SCALE, y0 + hip[1] * SCALE)
        px_k = (x0 + knee[0] * SCALE, y0 + knee[1] * SCALE)
        px_a = (x0 + ankle[0] * SCALE, y0 + ankle[1] * SCALE)
        cd.line([px_h, px_k, px_a], fill=col, width=2)
        d = 6
        cd.polygon(
            [(px_k[0], px_k[1] - d), (px_k[0] + d, px_k[1]), (px_k[0], px_k[1] + d), (px_k[0] - d, px_k[1])],
            fill=col,
            outline=(18, 16, 22),
        )

    cd.text((x0 + CELL_W // 2, y0 + CELL_H + 16), f"walk{i + 1} — {r['label'].split('(')[0].strip()}", font=get_font(12), fill=(250, 232, 194), anchor="mm")
    cd.text((x0 + CELL_W // 2, y0 + CELL_H + 36), f"Near: dx={r['near_foot_dx']:+.1f}px | knee={r['near_knee']} | {r['near_bend_deg']}°", font=get_font(10, False), fill=(96, 240, 255), anchor="mm")
    cd.text((x0 + CELL_W // 2, y0 + CELL_H + 54), f"Far:  dx={r['far_foot_dx']:+.1f}px | knee={r['far_knee']} | {r['far_bend_deg']}°", font=get_font(10, False), fill=(255, 200, 90), anchor="mm")
    cd.text((x0 + CELL_W // 2, y0 + CELL_H + 72), f"body_dy: {r['body_dy']:+d}px | lift N/F: {r['near_lift']}/{r['far_lift']}px", font=get_font(10, False), fill=(180, 214, 255), anchor="mm")
    cd.text((x0 + CELL_W // 2, y0 + CELL_H + 90), f"colors: {r['unique_colors']} (hard pixel, 0 dither)", font=get_font(10, False), fill=(175, 235, 175), anchor="mm")

os.makedirs(OUT_DIR, exist_ok=True)
check_path = os.path.join(OUT_DIR, "v415_knight_walk_skirt_check.png")
check.save(check_path, "PNG")
print("Saved knee check image:", check_path, os.path.getsize(check_path), "bytes")
