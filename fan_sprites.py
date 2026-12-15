"""Generate 180 real-art modded fighter portraits (45 base + 135 modded forms) + mod-roster.json.

Transforms the game's REAL hand-drawn 40x56 pixel portraits and full Construct 2 spritesheets
using 5-zone Hair / Dominant Gi / Secondary Trim / Skin (or translucent Aura Skin Tint) / Glowing
Iris remapping (matching pixel-fx.js identically!), crisp sel-out dark ink outlines, 4-stop anime
cel-shaded S-curve contrast ramps, specular hair-top sheen, roaring multi-octave ki aura flames,
2-layer silhouette glow, tilted golden angel halos, branching jagged lightning arcs, and 4-point
star sparkles — preserving 100% of the original artist's linework & anatomy."""
from __future__ import annotations

import json
import math
import re
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw

from mod_data import PALETTE_MODES, build_roster_dict

# Exact personagem_select_sprite-sheet0.png cell geometry (1024x1024 atlas).
CELL_W = 40
CELL_H = 56
STEP_X = 42
STEP_Y = 58
COLS = 24
BASE_FIGHTER_COUNT = 45

FIRST_MOD_FRAME = 46


def portrait_cell_pos(frame_id: int) -> tuple[int, int]:
    """Return (x, y) top-left coordinate of a 40x56 frame inside personagem_select_sprite-sheet0.png."""
    return ((frame_id % COLS) * STEP_X + 1, (frame_id // COLS) * STEP_Y + 1)


def crop_select_tile(atlas: Image.Image, fighter_id: int) -> Image.Image:
    """Crop one 40x56 real hand-drawn portrait cell from personagem_select_sprite-sheet0.png."""
    x, y = portrait_cell_pos(fighter_id)
    return atlas.crop((x, y, x + CELL_W, y + CELL_H)).convert('RGBA')


def _lerp_rgb(a, b, t: float):
    t = 0.0 if t < 0.0 else (1.0 if t > 1.0 else t)
    return (
        int(round(a[0] + (b[0] - a[0]) * t)),
        int(round(a[1] + (b[1] - a[1]) * t)),
        int(round(a[2] + (b[2] - a[2]) * t)),
    )


def _cel_curve(t: float) -> float:
    """Crisp anime cel-shaded smoothstep S-curve so hair spikes and cloth folds pop."""
    t = 0.0 if t < 0.0 else (1.0 if t > 1.0 else t)
    return t * t * (3.0 - 2.0 * t)


def _sample_ramp(stops, lum_byte: int):
    """Sample a 3-stop or 4-stop RGB ramp with crisp cel-shaded contrast."""
    n = len(stops)
    v = max(0.0, min(1.0, lum_byte / 255.0))
    if n >= 4:
        # 4-stop DBZ anime ramp: deep_shadow -> mid_shadow -> vibrant_base -> peak_lit
        if v < 0.28:
            return _lerp_rgb(stops[0], stops[1], _cel_curve(v / 0.28))
        if v < 0.62:
            return _lerp_rgb(stops[1], stops[2], _cel_curve((v - 0.28) / 0.34))
        return _lerp_rgb(stops[2], stops[3], _cel_curve((v - 0.62) / 0.38))
    dark, mid, lit = stops[0], stops[1], stops[2]
    if v < 0.52:
        return _lerp_rgb(dark, mid, _cel_curve(v / 0.52))
    return _lerp_rgb(mid, lit, _cel_curve((v - 0.52) / 0.48))


def _is_ink_outline(r: int, g: int, b: int, lum_byte: int, mx: int, mn: int) -> bool:
    """Detect dark anime ink linework while preserving dark navy cloth & black hair shading."""
    return lum_byte <= 24 or (mx <= 34 and (mx - mn) <= 12)


def _is_skin_rgb(r: int, g: int, b: int) -> bool:
    mx = max(r, g, b)
    mn = min(r, g, b)
    if mx < 100 or g < 68 or mx - mn < 20:
        return False
    if r <= g or g <= b:
        return False
    return b >= 58 and 24 <= (r - b) <= 128 and 8 <= (r - g) <= 92 and (g - b) <= 78


def _is_hair_pixel(r: int, g: int, b: int, lum_byte: int, mx: int, mn: int, base_hair: str, y_frac: float, is_portrait: bool = False) -> bool:
    if not base_hair or base_hair in ('bald', 'horn'):
        return False
    # On bust portraits, keep hair detection above the collar/chest so matching blue/gold gis never turn into hair!
    if is_portrait and y_frac > 0.64:
        return False
    sat = (mx - mn) / mx if mx > 0 else 0.0
    if base_hair == 'gold':
        return r >= 130 and g >= 100 and b <= g * 0.80 and (r - b) >= 38 and sat >= 0.30
    if base_hair == 'blue':
        return b >= 105 and b >= r + 18 and g >= r + 6 and sat >= 0.26
    if base_hair == 'pink':
        return r >= 118 and b >= 84 and g <= min(r, b) * 0.88 and sat >= 0.24
    if base_hair == 'green':
        return g >= 104 and g >= r + 10 and g >= b + 12 and sat >= 0.26
    if base_hair == 'purple':
        return r >= 68 and b >= 95 and g <= min(r, b) * 0.84 and sat >= 0.26
    if base_hair == 'red':
        return r >= 118 and (r - g) >= 35 and (r - b) >= 32 and sat >= 0.30
    if base_hair in ('silver', 'white'):
        return sat <= 0.26 and 108 <= lum_byte < 232
    if base_hair == 'black':
        # Tight gate prevents dark boots, muscle creases & warm shadows from turning neon.
        return y_frac <= (0.54 if is_portrait else 1.0) and 22 < lum_byte <= 84 and sat <= 0.36 and r <= g + 16
    return False


def _hue_bucket(r: int, g: int, b: int, mx: int, mn: int) -> str:
    """Classify a chromatic cloth pixel into a coarse hue family for dominant-gi vs trim detection."""
    sat = (mx - mn) / mx if mx > 0 else 0.0
    if sat < 0.30 or mx < 45:
        return 'neutral'
    if (r - b) > 36 and r >= g - 12 and r > 86:
        return 'warm'
    if (b - r) >= 20 and b > 48 and g <= b + 18:
        return 'cool'
    if r > 96 and b > 86 and g < min(r, b) * 0.85:
        return 'magenta'
    if g > r + 18 and g > b + 12 and g > 84:
        return 'green'
    return 'neutral'


def _is_trim_pixel(r: int, g: int, b: int, mx: int, mn: int, base_hair: str, gi_bucket: str | None = None) -> bool:
    sat = (mx - mn) / mx if mx > 0 else 0.0
    if sat < 0.34:
        return False
    hb = _hue_bucket(r, g, b, mx, mn)
    if gi_bucket:
        if hb == 'neutral':
            return False
        return hb != gi_bucket
    # Fallback when no dominant gi bucket was computed
    if base_hair not in ('gold', 'red') and hb == 'warm':
        return True
    if base_hair != 'blue' and hb == 'cool':
        return True
    if base_hair not in ('pink', 'purple') and hb == 'magenta':
        return True
    return False


def _detect_gi_bucket_portrait(sp, w: int, h: int, base_hair: str, keep_skin: bool) -> str | None:
    """Find the fighter's dominant outfit hue bucket so outer gi and inner sash/shirt never collapse."""
    counts: dict[str, int] = {'warm': 0, 'cool': 0, 'magenta': 0, 'green': 0}
    for y in range(h):
        y_frac = y / max(1, h)
        for x in range(w):
            r, g, b, a = sp[x, y]
            if a < 16:
                continue
            mx = max(r, g, b)
            mn = min(r, g, b)
            lum = (r * 77 + g * 150 + b * 29) >> 8
            if _is_ink_outline(r, g, b, lum, mx, mn):
                continue
            if lum >= 232 and (mx - mn) <= 30:
                continue
            if keep_skin and _is_skin_rgb(r, g, b):
                continue
            if _is_hair_pixel(r, g, b, lum, mx, mn, base_hair, y_frac, is_portrait=True):
                continue
            hb = _hue_bucket(r, g, b, mx, mn)
            if hb in counts:
                counts[hb] += 1
    best_key, best_val = max(counts.items(), key=lambda kv: kv[1])
    total_chrom = sum(counts.values())
    if best_val >= 8 and total_chrom >= 16:
        return best_key
    return None


def _apply_skin_tint(rgb: tuple[int, int, int], skin_tint) -> tuple[int, int, int]:
    if not skin_tint or len(skin_tint) < 4:
        return rgb
    tr, tg, tb, amt = skin_tint[0], skin_tint[1], skin_tint[2], float(skin_tint[3])
    return _lerp_rgb(rgb, (tr, tg, tb), amt)


def _hair_luminance_boost(lum_byte: int, base_hair: str) -> int:
    if base_hair == 'black':
        return min(255, int(lum_byte * 2.15 + 62))
    if base_hair in ('silver', 'white'):
        return min(255, int((lum_byte - 90) * 1.45 + 75))
    return min(255, int(lum_byte * 1.12 + 12))


def remap_portrait_pixels(tile: Image.Image, mode_name: str, base_hair: str = 'black') -> Image.Image:
    """5-zone material remapper (HAIR / GI / TRIM / SKIN or TINT / EYE-GLOW / SEL-OUT INK)."""
    pal = PALETTE_MODES[mode_name]
    gi_stops = pal.get('gi') or [pal['dark'], pal['mid'], pal['lit']]
    hair_stops = pal.get('hair') or [pal['dark'], pal['lit'], pal.get('rim', pal['lit'])]
    trim_stops = pal.get('trim_ramp') or [pal['dark'], pal['trim'], pal['lit']]
    hair_glow = tuple(pal.get('hair_glow') or pal['rim'])
    eye_glow = tuple(pal.get('eye_glow') or pal['rim'])
    outline = tuple(pal['outline'])
    keep_skin = bool(pal.get('keep_skin', True))
    skin_tint = pal.get('skin_tint')
    split_r = pal.get('split_right')
    split_r_hair = (split_r.get('hair') if isinstance(split_r, dict) else None) or (
        [pal['dark'], split_r['mid'], split_r['lit']] if split_r else None
    )

    w, h = tile.size
    src = tile.convert('RGBA')
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    sp = src.load()
    op = out.load()

    gi_bucket = _detect_gi_bucket_portrait(sp, w, h, base_hair, keep_skin)

    # First pass: locate sclera pixels so dark pupils adjacent to eye-whites glow cleanly.
    sclera_mask = [[False] * w for _ in range(h)]
    skin_mask = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            r, g, b, a = sp[x, y]
            if a < 16:
                continue
            mx = max(r, g, b)
            mn = min(r, g, b)
            lum = (r * 77 + g * 150 + b * 29) >> 8
            if lum >= 224 and (mx - mn) <= 34:
                sclera_mask[y][x] = True
            elif _is_skin_rgb(r, g, b):
                skin_mask[y][x] = True

    def _is_eye_iris(x: int, y: int, lum: int) -> bool:
        y_frac = y / max(1, h)
        x_frac = x / max(1, w)
        if not (0.30 <= y_frac <= 0.58 and 0.22 <= x_frac <= 0.78):
            return False
        if lum > 125:
            return False
        # Require true iris position INSIDE the eye aperture (never outer black eyeliner touching skin!).
        # Count surrounding sclera vs skin; an inner pupil sits next to >=2 sclera pixels (or between left/right sclera)
        # and is NOT directly flanked on left or right by pure skin.
        sclera_cnt = 0
        skin_card = 0
        for dy in (-1, 0, 1):
            ny = y + dy
            if 0 <= ny < h:
                for dx in (-1, 0, 1):
                    nx = x + dx
                    if 0 <= nx < w and (dx != 0 or dy != 0):
                        if sclera_mask[ny][nx]:
                            sclera_cnt += 1
        for dx, dy in ((-1, 0), (1, 0)):
            nx = x + dx
            if 0 <= nx < w:
                if skin_mask[y][nx]:
                    skin_card += 1
                elif sp[nx, y][3] < 120:
                    return False
        return sclera_cnt >= 2 and skin_card == 0

    for y in range(h):
        y_frac = y / max(1, h)
        # Organic spike-following split curve for fusion forms (hair only — never slices torso!).
        split_cx = w * 0.5 + math.sin(y * 0.28) * 1.9 - (y - 14) * 0.08
        for x in range(w):
            r, g, b, a = sp[x, y]
            if a < 16:
                op[x, y] = (0, 0, 0, 0)
                continue
            mx = max(r, g, b)
            mn = min(r, g, b)
            lum_byte = (r * 77 + g * 150 + b * 29) >> 8

            # 1) Preserve bright sclera / teeth / specular flashes
            if lum_byte >= 232 and (mx - mn) <= 30:
                op[x, y] = (r, g, b, a)
                continue
            # 2) Glowing anime iris accent (inside sclera aperture only; supports heterochromia split_right!)
            if _is_eye_iris(x, y, lum_byte):
                eg = tuple(split_r['eye_glow']) if (split_r and split_r.get('eye_glow') and x >= split_cx) else eye_glow
                op[x, y] = (*_lerp_rgb(eg, (255, 255, 255), 0.16), a)
                continue
            # 3) Crisp sel-out dark ink outlines (keeps linework razor-sharp!)
            if _is_ink_outline(r, g, b, lum_byte, mx, mn):
                op[x, y] = (*outline, a)
                continue
            # 4) Natural warm peach skin preserved (with optional translucent aura blush for Kaioken/Orange/Gold!)
            if keep_skin and _is_skin_rgb(r, g, b):
                op[x, y] = (*_apply_skin_tint((r, g, b), skin_tint), a)
                continue

            if _is_hair_pixel(r, g, b, lum_byte, mx, mn, base_hair, y_frac, is_portrait=True):
                h_lum = _hair_luminance_boost(lum_byte, base_hair)
                rgb = _sample_ramp(hair_stops, h_lum)
                if split_r_hair:
                    dx = x - split_cx
                    if dx >= 1.2:
                        rgb = _sample_ramp(split_r_hair, h_lum)
                    elif dx > -1.2:
                        blend = (dx + 1.2) / 2.4
                        rgb = _lerp_rgb(rgb, _sample_ramp(split_r_hair, h_lum), blend)
                # Specular hair-strand crown highlight along top edge of real hair spikes
                if y > 0 and sp[x, y - 1][3] < 120:
                    rgb = _lerp_rgb(rgb, hair_glow, 0.48)
                elif y > 1 and sp[x, y - 2][3] < 100 and h_lum >= 150:
                    rgb = _lerp_rgb(rgb, (255, 255, 255), 0.25)
            elif _is_trim_pixel(r, g, b, mx, mn, base_hair, gi_bucket=gi_bucket):
                rgb = _sample_ramp(trim_stops, lum_byte)
            else:
                rgb = _sample_ramp(gi_stops, lum_byte)

            op[x, y] = (max(0, min(255, rgb[0])), max(0, min(255, rgb[1])), max(0, min(255, rgb[2])), a)
    return out


def _draw_segment(op, w: int, h: int, x0: float, y0: float, x1: float, y1: float, rgb, alpha: int, glow_rgb=None, glow_alpha: int = 0):
    """Draw a crisp 1px pixel segment with optional soft 1px aura glow halo."""
    steps = max(1, int(max(abs(x1 - x0), abs(y1 - y0)) * 1.4))
    for s in range(steps + 1):
        t = s / steps
        px = int(round(x0 + (x1 - x0) * t))
        py = int(round(y0 + (y1 - y0) * t))
        if glow_rgb is not None and glow_alpha > 0:
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                gx, gy = px + dx, py + dy
                if 0 <= gx < w and 0 <= gy < h:
                    cr, cg, cb, ca = op[gx, gy]
                    if ca < 250 or cr + cg + cb < sum(glow_rgb):
                        op[gx, gy] = (*_lerp_rgb((cr, cg, cb), glow_rgb, glow_alpha / 255.0), max(ca, 238))
        if 0 <= px < w and 0 <= py < h:
            cr, cg, cb, ca = op[px, py]
            op[px, py] = (*_lerp_rgb((cr, cg, cb), rgb, alpha / 255.0), max(ca, 248))


def _apply_rim_and_aura(
    portrait: Image.Image,
    mode_name: str,
    aura1,
    aura2,
    fx: str,
    form_idx: int,
    seed: int = 1,
) -> Image.Image:
    """Layered DBZ pixel-art portrait compositor: radial ki core, roaring sinusoidal flame aura,
    2-ring silhouette glow, dual-edge inner rim light, curved golden halo, branching jagged
    lightning bolts, diamond ki embers, and star sparkles."""
    pal = PALETTE_MODES[mode_name]
    rim_rgb = tuple(pal['rim'])
    hair_glow = tuple(pal.get('hair_glow') or rim_rgb)
    c1 = tuple(aura1)
    c2 = tuple(aura2)
    w, h = portrait.size

    # 1) Build silhouette glow rings & dual-edge inner rim light
    r, g, b, alpha = portrait.split()
    opaque = alpha.point([255 if v >= 160 else 0 for v in range(256)])
    n = ImageChops.offset(opaque, 0, -1); n.paste(0, (0, h - 1, w, h))
    s = ImageChops.offset(opaque, 0, 1);  s.paste(0, (0, 0, w, 1))
    e = ImageChops.offset(opaque, 1, 0);  e.paste(0, (0, 0, 1, h))
    w_sh = ImageChops.offset(opaque, -1, 0); w_sh.paste(0, (w - 1, 0, w, h))
    ring1 = ImageChops.subtract(
        ImageChops.lighter(ImageChops.lighter(n, s), ImageChops.lighter(e, w_sh)),
        opaque,
    )
    n2 = ImageChops.offset(ring1, 0, -1); n2.paste(0, (0, h - 1, w, h))
    s2 = ImageChops.offset(ring1, 0, 1);  s2.paste(0, (0, 0, w, 1))
    e2 = ImageChops.offset(ring1, 1, 0);  e2.paste(0, (0, 0, 1, h))
    w2 = ImageChops.offset(ring1, -1, 0); w2.paste(0, (w - 1, 0, w, h))
    ring2 = ImageChops.subtract(
        ImageChops.lighter(ImageChops.lighter(n2, s2), ImageChops.lighter(e2, w2)),
        ImageChops.lighter(opaque, ring1),
    )

    # Top-left + top edge strong aura rim; right edge softer secondary bounce rim
    top_left_edge = ImageChops.lighter(
        ImageChops.subtract(opaque, ImageChops.offset(opaque, 1, 0)),
        ImageChops.subtract(opaque, ImageChops.offset(opaque, 0, 1)),
    )
    right_edge = ImageChops.subtract(opaque, ImageChops.offset(opaque, -1, 0))
    rgb = Image.merge('RGB', (r, g, b))
    rgb = Image.composite(Image.blend(rgb, Image.new('RGB', (w, h), c2), 0.28), rgb, right_edge)
    rgb = Image.composite(Image.blend(rgb, Image.new('RGB', (w, h), hair_glow), 0.44), rgb, top_left_edge)
    fg = rgb.convert('RGBA')
    fg.putalpha(alpha)

    # 2) Rich radial ki power core backdrop + roaring multi-octave sinusoidal flame tongues
    out = Image.new('RGBA', (w, h), (0, 0, 0, 255))
    bp = out.load()
    phase = (seed * 1.73 + form_idx * 2.19) % (math.pi * 2.0)
    cx = w * 0.5
    cy = h * 0.58
    dark_base = _lerp_rgb((7, 7, 15), c2, 0.16)
    for yy in range(h):
        ny = (yy - cy) / (h * 0.62)
        up_bias = max(0.0, 1.0 - yy / max(1, h - 1))
        for xx in range(w):
            nx = (xx - cx) / (w * 0.56)
            dist = math.sqrt(nx * nx + ny * ny)
            radial = max(0.0, 1.0 - dist)
            # Base deep vignette + radiant aura core right behind hair/shoulders
            col = _lerp_rgb(dark_base, _lerp_rgb(c2, (16, 16, 28), 0.28), (radial ** 1.45) * 0.92)
            # Roaring layered flame tongues rising from bottom behind the fighter
            ang_wobble = math.sin(xx * 0.52 + phase + yy * 0.14) * 0.55 + math.sin(xx * 1.15 - yy * 0.24 + phase * 1.7) * 0.45
            flame_env = math.sin(xx * 0.28 + phase * 0.6) * 0.25 + (1.0 - abs(nx) * 0.72)
            flame_field = (flame_env + ang_wobble * 0.42) * (0.35 + (1.0 - up_bias) * 0.95)
            if flame_field > 0.72:
                col = _lerp_rgb(col, c1, min(0.78, (flame_field - 0.72) * 1.15))
            elif flame_field > 0.42:
                col = _lerp_rgb(col, c2, min(0.58, (flame_field - 0.42) * 1.25))
            # Hot inner core flare at very base behind torso/neck
            if radial > 0.58:
                col = _lerp_rgb(col, _lerp_rgb(c1, (255, 255, 255), 0.42), (radial - 0.58) * 0.85)
            # Subtle bottom vignette keeps portrait grounded inside select slot
            edge_v = max(abs(xx - cx) / (w * 0.5), abs(yy - h * 0.5) / (h * 0.5))
            if edge_v > 0.86:
                col = _lerp_rgb(col, (6, 6, 14), min(0.55, (edge_v - 0.86) * 3.8))
            bp[xx, yy] = (*col, 245)

    # 3) Back FX layer (sharp electric lightning behind shoulders / curved halo behind crown)
    if fx == 'lightning':
        bolts = [
            [(1 + (seed % 3), 5), (5, 11), (2, 16), (6, 24), (3, 33)],
            [(w - 2 - (seed % 2), 7), (w - 6, 15), (w - 3, 21), (w - 7, 30), (w - 4, 41)],
            [(4, h - 18), (7, h - 11), (3, h - 4)],
            [(w - 5, h - 20), (w - 8, h - 12), (w - 4, h - 5)],
        ]
        for pts in bolts:
            for i in range(len(pts) - 1):
                _draw_segment(bp, w, h, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1],
                              (255, 255, 255), 210, glow_rgb=c1, glow_alpha=110)
    elif fx == 'halo':
        # Authentic curved tilted golden angel halo ellipse floating cleanly above head
        hx, hy, rx, ry = w * 0.5, 3.2, 9.6, 2.5
        segs = 32
        for i in range(segs):
            a0 = (i / segs) * math.pi * 2.0
            a1 = ((i + 1) / segs) * math.pi * 2.0
            x0, y0 = hx + math.cos(a0) * rx, hy + math.sin(a0) * ry
            x1, y1 = hx + math.cos(a1) * rx, hy + math.sin(a1) * ry
            is_front = math.sin(a0) > 0
            halo_col = (255, 252, 206) if is_front else (255, 208, 58)
            _draw_segment(bp, w, h, x0, y0, x1, y1, halo_col, 242, glow_rgb=(255, 186, 36), glow_alpha=115)

    # 4) 2-ring blazing silhouette aura hugging real spiky hair + character body
    aura_outer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    aura_outer.paste((*c2, 165), mask=ring2)
    aura_inner = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    aura_inner.paste((*_lerp_rgb(c1, (255, 255, 255), 0.25), 235), mask=ring1)
    out = Image.alpha_composite(out, aura_outer)
    out = Image.alpha_composite(out, aura_inner)
    out = Image.alpha_composite(out, fg)

    # 5) Foreground sparks & tiny embers (never covering the face!)
    op = out.load()
    star_spots = [
        (3, 8, c1),
        (w - 4, 10, c2),
        (4, 39, c1),
        (w - 5, 36, c1),
    ]
    if fx == 'sparks':
        star_spots.extend([(6, 22, (255, 255, 255)), (w - 6, 24, c2), (3, 49, c2), (w - 4, 50, (255, 255, 255))])
    for sx, sy, scol in star_spots:
        sx = (sx + ((seed + sx) % 3) - 1)
        sx = max(1, min(w - 2, sx))
        sy = max(1, min(h - 2, sy))
        if alpha.getpixel((sx, sy)) > 120:
            continue
        op[sx, sy] = (255, 255, 255, 248)
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            nx, ny = sx + dx, sy + dy
            if 0 <= nx < w and 0 <= ny < h and alpha.getpixel((nx, ny)) < 120:
                cr, cg, cb, ca = op[nx, ny]
                op[nx, ny] = (*_lerp_rgb((cr, cg, cb), scol, 0.80), max(ca, 232))

    # Crisp 1px subtle tinted inner border (clean card polish — zero clunky L-brackets!)
    edge_hi = _lerp_rgb(c1, (255, 255, 255), 0.18)
    edge_lo = _lerp_rgb(c2, (16, 16, 28), 0.35)
    for xx in range(w):
        op[xx, 0] = (*_lerp_rgb(op[xx, 0][:3], edge_hi, 0.55), 255)
        op[xx, h - 1] = (*_lerp_rgb(op[xx, h - 1][:3], edge_lo, 0.65), 255)
    for yy in range(h):
        op[0, yy] = (*_lerp_rgb(op[0, yy][:3], edge_lo, 0.45), 255)
        op[w - 1, yy] = (*_lerp_rgb(op[w - 1, yy][:3], edge_lo, 0.45), 255)
    return out


def _load_t240_rects(root: Path) -> dict[int, tuple[str, int, int, int, int]]:
    data_path = root / 'data.js'
    if not data_path.is_file():
        return {}
    try:
        doc = json.loads(data_path.read_text(encoding='utf-8-sig'))
        types_arr = doc['project'][3]
        t240 = next((t for t in types_arr if isinstance(t, list) and t and t[0] == 't240'), None)
        if not t240 or len(t240) < 8 or not isinstance(t240[7], list) or not t240[7]:
            return {}
        frames = t240[7][0][7]
        rects: dict[int, tuple[str, int, int, int, int]] = {}
        for idx, fr in enumerate(frames):
            if isinstance(fr, list) and len(fr) >= 6 and isinstance(fr[0], str):
                rects[idx] = (fr[0], int(fr[2]), int(fr[3]), int(fr[4]), int(fr[5]))
        return rects
    except Exception:
        return {}


def _crop_exact_tile(root: Path, atlas_cache: dict[str, Image.Image], rects: dict[int, tuple[str, int, int, int, int]], fighter_id: int) -> Image.Image:
    if fighter_id in rects:
        rel, x, y, w, h = rects[fighter_id]
        if rel not in atlas_cache:
            fp = root / rel
            if fp.is_file():
                with Image.open(fp) as im:
                    atlas_cache[rel] = im.convert('RGBA')
        if rel in atlas_cache and w > 0 and h > 0:
            tile = atlas_cache[rel].crop((x, y, x + w, y + h)).convert('RGBA')
            if tile.size != (CELL_W, CELL_H):
                tile = tile.resize((CELL_W, CELL_H), Image.NEAREST)
            return tile
    default_rel = 'images/personagem_select_sprite-sheet0.png'
    return crop_select_tile(atlas_cache[default_rel], fighter_id)


def build_form_portrait_from_tile(base: Image.Image, form: dict, base_hair: str = 'black') -> Image.Image:
    remapped = remap_portrait_pixels(base, form['paletteMode'], base_hair=base_hair)
    seed = int(form.get('fighterId', 1)) * 7 + int(form.get('formIdx', 1)) * 13
    return _apply_rim_and_aura(
        remapped, form['paletteMode'], form['aura1'], form['aura2'], form['fx'], form['formIdx'], seed=seed
    )


def build_form_portrait(atlas: Image.Image, fighter_id: int, form: dict, base_hair: str = 'black') -> Image.Image:
    return build_form_portrait_from_tile(crop_select_tile(atlas, fighter_id), form, base_hair=base_hair)


def _build_ramp_lut_np(np_mod, stops):
    v = np_mod.arange(256, dtype=np_mod.float32) / 255.0
    lut = np_mod.empty((256, 3), dtype=np_mod.uint8)

    def _seg(mask, s0, s1, lo, span):
        t = np_mod.clip((v[mask] - lo) / span, 0.0, 1.0)
        t = (t * t * (3.0 - 2.0 * t))[:, None]
        a = np_mod.array(s0, dtype=np_mod.float32)
        b = np_mod.array(s1, dtype=np_mod.float32)
        lut[mask] = np_mod.clip(np_mod.rint(a + (b - a) * t), 0, 255).astype(np_mod.uint8)

    if len(stops) >= 4:
        m0 = v < 0.28
        m1 = (v >= 0.28) & (v < 0.62)
        m2 = v >= 0.62
        _seg(m0, stops[0], stops[1], 0.0, 0.28)
        _seg(m1, stops[1], stops[2], 0.28, 0.34)
        _seg(m2, stops[2], stops[3], 0.62, 0.38)
    else:
        lo = v < 0.52
        _seg(lo, stops[0], stops[1], 0.0, 0.52)
        _seg(~lo, stops[1], stops[2], 0.52, 0.48)
    return lut


def _collect_sheet_frame_rects(root: Path) -> dict[str, list[tuple[int, int, int, int]]]:
    """Read per-sheet sprite frame rectangles from data.js so split-hair fusion palettes
    (like GOGITO Fusion on Gogeta Blue) split EVERY animation frame cleanly around its own head."""
    data_path = root / 'data.js'
    if not data_path.is_file():
        return {}
    rects_by_sheet: dict[str, set[tuple[int, int, int, int]]] = {}
    try:
        doc = json.loads(data_path.read_text(encoding='utf-8-sig'))
        types_arr = doc['project'][3]
        for t in types_arr:
            if not isinstance(t, list) or len(t) < 8 or not isinstance(t[7], list):
                continue
            for anim in t[7]:
                if not isinstance(anim, list) or len(anim) < 8 or not isinstance(anim[7], list):
                    continue
                for fr in anim[7]:
                    if not isinstance(fr, list) or len(fr) < 6 or not isinstance(fr[0], str):
                        continue
                    rel = fr[0]
                    if '_jogador-' not in rel and '_inimigo-' not in rel:
                        continue
                    fx, fy, fw, fh = int(fr[2]), int(fr[3]), int(fr[4]), int(fr[5])
                    if fw > 0 and fh > 0:
                        rects_by_sheet.setdefault(rel, set()).add((fx, fy, fw, fh))
    except Exception:
        return {}
    return {k: sorted(v) for k, v in rects_by_sheet.items()}


def remap_sheet_image(
    sheet: Image.Image,
    mode_name: str,
    base_hair: str = 'black',
    frame_rects: list[tuple[int, int, int, int]] | None = None,
) -> Image.Image:
    """Directly bake 5-zone Hair / Dominant Gi / Secondary Trim / Skin (or Tint) / Sel-Out ink +
    optional wavy split-hair fusion coloring (GOGITO cyan+gold) + crisp 2-layer inner aura rim glow
    into a full Construct 2 fighter spritesheet (identical dimensions, preserving 100% of original
    UVs, hitboxes & linework, zero cross-frame bleeding)."""
    pal = PALETTE_MODES[mode_name]
    gi_stops = pal.get('gi') or [pal['dark'], pal['mid'], pal['lit']]
    hair_stops = pal.get('hair') or [pal['dark'], pal['lit'], pal.get('rim', pal['lit'])]
    trim_stops = pal.get('trim_ramp') or [pal['dark'], pal['trim'], pal['lit']]
    outline = pal['outline']
    rim = pal['rim']
    hair_glow = pal.get('hair_glow') or rim
    keep_skin = bool(pal.get('keep_skin', True))
    skin_tint = pal.get('skin_tint')
    split_r = pal.get('split_right')
    split_r_hair = (split_r.get('hair') if isinstance(split_r, dict) else None) or (
        [pal['dark'], split_r['mid'], split_r['lit']] if split_r else None
    )
    split_r_rim = (split_r.get('rim') if isinstance(split_r, dict) else None) or rim

    rgba = sheet.convert('RGBA')
    try:
        import numpy as np
    except ImportError:
        w, h = rgba.size
        out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        sp = rgba.load()
        op = out.load()
        gi_bucket = _detect_gi_bucket_portrait(sp, w, h, base_hair, keep_skin)
        # Precompute frame rect lookup for split-hair fusion palettes (e.g. GOGITO cyan+gold)
        use_rects = list(frame_rects) if (split_r_hair and frame_rects) else ([(0, 0, w, h)] if split_r_hair else [])
        rect_cx: dict[tuple[int, int, int, int], float] = {}
        for rect in use_rects:
            fx, fy, fw, fh = rect
            if fw <= 0 or fh <= 0:
                continue
            x0, y0 = max(0, int(fx)), max(0, int(fy))
            x1, y1 = min(w, int(fx + fw)), min(h, int(fy + fh))
            head_y1 = min(y1, y0 + max(6, int((y1 - y0) * 0.62)))
            xs = []
            for yy in range(y0, head_y1):
                for xx in range(x0, x1):
                    rr, gg, bb, aa = sp[xx, yy]
                    if aa < 16:
                        continue
                    mx0, mn0 = max(rr, gg, bb), min(rr, gg, bb)
                    lum0 = (rr * 77 + gg * 150 + bb * 29) >> 8
                    if (lum0 >= 232 and (mx0 - mn0) <= 30) or _is_ink_outline(rr, gg, bb, lum0, mx0, mn0):
                        continue
                    if keep_skin and _is_skin_rgb(rr, gg, bb):
                        continue
                    if _is_hair_pixel(rr, gg, bb, lum0, mx0, mn0, base_hair, (yy - y0) / max(1, y1 - y0), False):
                        xs.append(xx)
            rect_cx[rect] = (sorted(xs)[len(xs) // 2] if len(xs) >= 4 else (x0 + x1) * 0.5)

        def _find_split_cx(px: int, py: int) -> float | None:
            for rect in use_rects:
                fx, fy, fw, fh = rect
                if fx <= px < fx + fw and fy <= py < fy + fh:
                    return rect_cx[rect] + math.sin((py - fy) * 0.25) * 1.6 - ((py - fy) - fh * 0.22) * 0.06
            return None

        for y in range(h):
            for x in range(w):
                r, g, b, a = sp[x, y]
                if a < 16:
                    continue
                mx = max(r, g, b)
                mn = min(r, g, b)
                lum = (r * 77 + g * 150 + b * 29) >> 8
                if lum >= 232 and (mx - mn) <= 30:
                    op[x, y] = (r, g, b, a)
                elif _is_ink_outline(r, g, b, lum, mx, mn):
                    op[x, y] = (*outline, a)
                elif keep_skin and _is_skin_rgb(r, g, b):
                    op[x, y] = (*_apply_skin_tint((r, g, b), skin_tint), a)
                elif _is_hair_pixel(r, g, b, lum, mx, mn, base_hair, 0.25):
                    h_lum = _hair_luminance_boost(lum, base_hair)
                    rgb = _sample_ramp(hair_stops, h_lum)
                    if split_r_hair:
                        scx = _find_split_cx(x, y)
                        if scx is not None:
                            dx = x - scx
                            if dx >= 1.1:
                                rgb = _sample_ramp(split_r_hair, h_lum)
                            elif dx > -1.1:
                                rgb = _lerp_rgb(rgb, _sample_ramp(split_r_hair, h_lum), (dx + 1.1) / 2.2)
                    op[x, y] = (*rgb, a)
                elif _is_trim_pixel(r, g, b, mx, mn, base_hair, gi_bucket=gi_bucket):
                    op[x, y] = (*_sample_ramp(trim_stops, lum), a)
                else:
                    op[x, y] = (*_sample_ramp(gi_stops, lum), a)
        return out

    arr = np.array(rgba, dtype=np.uint8, copy=True)
    r = arr[..., 0].astype(np.int16)
    g = arr[..., 1].astype(np.int16)
    b = arr[..., 2].astype(np.int16)
    a = arr[..., 3]
    vis = a >= 16
    mx = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)
    lum = ((r * 77 + g * 150 + b * 29) >> 8).astype(np.uint8)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(1, mx), 0.0)

    is_eye = vis & (lum >= 232) & ((mx - mn) <= 30)
    is_ol = vis & (~is_eye) & ((lum <= 24) | ((mx <= 34) & ((mx - mn) <= 12)))
    if keep_skin:
        is_skin = (
            vis & (~is_ol) & (~is_eye)
            & (b >= 58) & (g >= 68) & (r > g) & (g > b)
            & (mx >= 100) & ((mx - mn) >= 20)
            & ((r - b) >= 24) & ((r - b) <= 128)
            & ((r - g) >= 8) & ((r - g) <= 92)
            & ((g - b) <= 78)
        )
    else:
        is_skin = np.zeros_like(vis)

    remap_mask = vis & (~is_ol) & (~is_eye) & (~is_skin)

    # Tighter 4-zone Hair mask matching pixel-fx.js
    if not base_hair or base_hair in ('bald', 'horn'):
        is_hair = np.zeros_like(vis)
    elif base_hair == 'gold':
        is_hair = remap_mask & (r >= 130) & (g >= 100) & (b <= g * 0.80) & ((r - b) >= 38) & (sat >= 0.30)
    elif base_hair == 'blue':
        is_hair = remap_mask & (b >= 105) & (b >= r + 18) & (g >= r + 6) & (sat >= 0.26)
    elif base_hair == 'pink':
        is_hair = remap_mask & (r >= 118) & (b >= 84) & (g <= np.minimum(r, b) * 0.88) & (sat >= 0.24)
    elif base_hair == 'green':
        is_hair = remap_mask & (g >= 104) & (g >= r + 10) & (g >= b + 12) & (sat >= 0.26)
    elif base_hair == 'purple':
        is_hair = remap_mask & (r >= 68) & (b >= 95) & (g <= np.minimum(r, b) * 0.84) & (sat >= 0.26)
    elif base_hair == 'red':
        is_hair = remap_mask & (r >= 118) & ((r - g) >= 35) & ((r - b) >= 32) & (sat >= 0.30)
    elif base_hair in ('silver', 'white'):
        is_hair = remap_mask & (sat <= 0.26) & (lum >= 108) & (lum < 232)
    elif base_hair == 'black':
        is_hair = remap_mask & (lum > 22) & (lum <= 84) & (sat <= 0.36) & (r <= g + 16)
    else:
        is_hair = np.zeros_like(vis)

    # Smart body-dominant hue detection so outer gi and secondary sash/undershirt NEVER collapse!
    body_chrom = remap_mask & (~is_hair) & (sat >= 0.30) & (mx >= 45)
    b_warm = body_chrom & ((r - b) > 36) & (r >= g - 12) & (r > 86)
    b_cool = body_chrom & ((b - r) >= 20) & (b > 48) & (g <= b + 18)
    b_mag = body_chrom & (~b_warm) & (~b_cool) & (r > 96) & (b > 86) & (g < np.minimum(r, b) * 0.85)
    b_grn = body_chrom & (~b_warm) & (~b_cool) & (~b_mag) & (g > r + 18) & (g > b + 12) & (g > 84)
    bucket_counts = {
        'warm': int(np.count_nonzero(b_warm)),
        'cool': int(np.count_nonzero(b_cool)),
        'magenta': int(np.count_nonzero(b_mag)),
        'green': int(np.count_nonzero(b_grn)),
    }
    best_bucket, best_cnt = max(bucket_counts.items(), key=lambda kv: kv[1])
    total_cnt = sum(bucket_counts.values())
    if best_cnt >= 24 and total_cnt >= 48:
        bucket_masks = {'warm': b_warm, 'cool': b_cool, 'magenta': b_mag, 'green': b_grn}
        is_trim = (b_warm | b_cool | b_mag | b_grn) & (~bucket_masks[best_bucket]) & (sat >= 0.34)
    else:
        trim_base = remap_mask & (~is_hair) & (sat >= 0.36)
        is_trim = np.zeros_like(vis)
        if base_hair not in ('gold', 'red'):
            is_trim |= trim_base & ((r - b) > 38) & (r > 90)
        if base_hair != 'blue':
            is_trim |= trim_base & ((b - r) > 42) & (b > 95)
        if base_hair not in ('pink', 'purple'):
            is_trim |= trim_base & (r > 110) & (b > 90) & (g < 85)

    is_gi = remap_mask & (~is_hair) & (~is_trim)

    gi_lut = _build_ramp_lut_np(np, gi_stops)
    hair_lut = _build_ramp_lut_np(np, hair_stops)
    trim_lut = _build_ramp_lut_np(np, trim_stops)

    out = arr.copy()
    if skin_tint and len(skin_tint) >= 4 and np.any(is_skin):
        amt = float(skin_tint[3])
        tc = np.array(skin_tint[:3], dtype=np.float32)
        sr = out[is_skin, :3].astype(np.float32)
        out[is_skin, :3] = np.clip(np.rint(sr * (1.0 - amt) + tc * amt), 0, 255).astype(np.uint8)
    if np.any(is_ol):
        out[is_ol, :3] = np.array(outline, dtype=np.uint8)
    if np.any(is_gi):
        out[is_gi, :3] = gi_lut[lum[is_gi]]
    if np.any(is_trim):
        out[is_trim, :3] = trim_lut[lum[is_trim]]
    hair_right_mask = np.zeros_like(vis)
    if np.any(is_hair):
        if base_hair == 'black':
            h_lum_full = np.minimum(255, np.rint(lum.astype(np.float32) * 2.15 + 62)).astype(np.uint8)
        elif base_hair in ('silver', 'white'):
            h_lum_full = np.clip(np.rint((lum.astype(np.float32) - 90) * 1.45 + 75), 0, 255).astype(np.uint8)
        else:
            h_lum_full = np.minimum(255, np.rint(lum.astype(np.float32) * 1.12 + 12)).astype(np.uint8)
        out[is_hair, :3] = hair_lut[h_lum_full[is_hair]]

        # Bake wavy half-cyan / half-gold split hair onto every individual animation frame!
        if split_r_hair is not None:
            right_lut = _build_ramp_lut_np(np, split_r_hair)
            H_sh, W_sh = a.shape
            use_rects = list(frame_rects) if frame_rects else [(0, 0, W_sh, H_sh)]
            split_done = np.zeros_like(vis)
            for fx, fy, fw, fh in use_rects:
                if fw <= 0 or fh <= 0 or fw > 640 or fh > 640:
                    continue
                x0 = max(0, int(fx))
                y0 = max(0, int(fy))
                x1 = min(W_sh, int(fx + fw))
                y1 = min(H_sh, int(fy + fh))
                if x1 - x0 < 8 or y1 - y0 < 8:
                    continue
                sub_hair = is_hair[y0:y1, x0:x1] & (~split_done[y0:y1, x0:x1])
                if not np.any(sub_hair):
                    continue
                # Find hair horizontal centroid in the upper body/head band so off-center stances split cleanly!
                head_h = max(6, int((y1 - y0) * 0.62))
                head_hair = sub_hair[:head_h, :]
                _, h_xs = np.nonzero(head_hair) if np.any(head_hair) else np.nonzero(sub_hair)
                cx_local = float(np.median(h_xs)) if h_xs.size >= 4 else (x1 - x0) * 0.5
                yy, xx = np.nonzero(sub_hair)
                split_line = cx_local + np.sin(yy * 0.25) * 1.6 - (yy - (y1 - y0) * 0.22) * 0.06
                dx = xx - split_line
                right_sel = dx >= 1.1
                blend_sel = (dx > -1.1) & (dx < 1.1)
                if np.any(right_sel):
                    ry = y0 + yy[right_sel]
                    rx = x0 + xx[right_sel]
                    out[ry, rx, :3] = right_lut[h_lum_full[ry, rx]]
                    hair_right_mask[ry, rx] = True
                if np.any(blend_sel):
                    by = y0 + yy[blend_sel]
                    bx = x0 + xx[blend_sel]
                    t = ((dx[blend_sel] + 1.1) / 2.2)[:, None]
                    left_rgb = out[by, bx, :3].astype(np.float32)
                    right_rgb = right_lut[h_lum_full[by, bx]].astype(np.float32)
                    out[by, bx, :3] = np.clip(np.rint(left_rgb * (1.0 - t) + right_rgb * t), 0, 255).astype(np.uint8)
                split_done[y0:y1, x0:x1] |= sub_hair

    # Crisp 2-layer inner aura rim light + top hair specular sheen (stays 100% inside alpha bounds!)
    opaque = a >= 180
    edge_tl = np.zeros_like(opaque)
    edge_tl[:, 1:] |= opaque[:, 1:] & (a[:, :-1] < 110)
    edge_tl[1:, :] |= opaque[1:, :] & (a[:-1, :] < 110)
    edge_r = np.zeros_like(opaque)
    edge_r[:, :-1] |= opaque[:, :-1] & (a[:, 1:] < 110)
    rim_gi = edge_tl & (is_gi | is_trim)
    rim_hair_l = edge_tl & is_hair & (~hair_right_mask)
    rim_hair_r = (edge_tl | edge_r) & hair_right_mask
    rim_back = edge_r & (~edge_tl) & (is_gi | is_trim | (is_hair & (~hair_right_mask)))
    if np.any(rim_gi):
        rc = np.array(rim, dtype=np.int16)
        out[rim_gi, :3] = ((out[rim_gi, :3].astype(np.int16) * 144 + rc * 112) >> 8).astype(np.uint8)
    if np.any(rim_hair_l):
        hc = np.array(hair_glow, dtype=np.int16)
        out[rim_hair_l, :3] = ((out[rim_hair_l, :3].astype(np.int16) * 124 + hc * 132) >> 8).astype(np.uint8)
    if np.any(rim_hair_r):
        rc_r = np.array(split_r_rim, dtype=np.int16)
        out[rim_hair_r, :3] = ((out[rim_hair_r, :3].astype(np.int16) * 128 + rc_r * 128) >> 8).astype(np.uint8)
    if np.any(rim_back):
        rc = np.array(rim, dtype=np.int16)
        out[rim_back, :3] = ((out[rim_back, :3].astype(np.int16) * 196 + rc * 60) >> 8).astype(np.uint8)

    return Image.fromarray(out, mode='RGBA')


MAX_ALT_SHEETS_MB = 320.0
MAX_CUTSCENE_BAKE_MB = 140.0
SPOTLIGHT_CUTSCENE_FORMS = ('f2-m1', 'f3-m2', 'f45-m1', 'f2-m2', 'f3-m1', 'f3-m3', 'f1-m1', 'f15-m1', 'f35-m1')


def _find_c2_type(types_arr: list, tname: str):
    for t in types_arr:
        if isinstance(t, list) and t and t[0] == tname:
            return t
    return None


def _trim_alpha(im: Image.Image) -> Image.Image:
    bbox = im.getbbox()
    if not bbox:
        return im
    return im.crop(bbox)


def _tint_edge_aura(im: Image.Image, rgb: tuple[int, int, int]) -> Image.Image:
    """Add a crisp 1px outer pixel-art ki rim matching the fighter's fusion aura."""
    rgba = im.convert('RGBA')
    w, h = rgba.size
    out = Image.new('RGBA', (w + 2, h + 2), (0, 0, 0, 0))
    px = rgba.load()
    opx = out.load()
    ar, ag, ab = rgb
    for y in range(h):
        for x in range(w):
            if px[x, y][3] >= 120:
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = x + 1 + dx, y + 1 + dy
                    if 0 <= nx < w + 2 and 0 <= ny < h + 2 and opx[nx, ny][3] == 0:
                        opx[nx, ny] = (ar, ag, ab, 195)
    out.alpha_composite(rgba, (1, 1))
    return out


def _pick_source_sprites(
    root: Path,
    types_arr: list,
    tname: str,
    patterns: tuple[str, ...],
    expected_prefix: str,
    scale_map: dict[str, int] | None,
    max_count: int = 3,
    flip_x: bool = False,
) -> tuple[list[Image.Image], list[str]]:
    t = _find_c2_type(types_arr, tname)
    if not t or len(t) < 8 or not isinstance(t[7], list):
        return [], []
    anims = {a[0]: a for a in t[7] if isinstance(a, list) and a and isinstance(a[0], str)}
    sheet_cache: dict[str, Image.Image] = {}
    sprites: list[Image.Image] = []
    sources: list[str] = []
    seen_rects: set[tuple[str, int, int, int, int]] = set()

    for pat in patterns:
        rx = re.compile(pat, re.I)
        for aname, anim in anims.items():
            if not rx.search(aname) or re.match(r'^Intro_Pt\d+$', aname, re.I):
                continue
            frames = anim[7] if len(anim) > 7 and isinstance(anim[7], list) else []
            for fr in frames:
                if not isinstance(fr, list) or len(fr) < 6 or not isinstance(fr[0], str):
                    continue
                rel = fr[0]
                if expected_prefix and ('/' + expected_prefix.lower()) not in rel.lower():
                    continue
                fpath = root / rel
                if not fpath.is_file():
                    continue
                fw, fh = int(fr[4]), int(fr[5])
                if not (20 <= fw <= 180 and 26 <= fh <= 200):
                    continue
                fx, fy = int(fr[2]), int(fr[3])
                rkey = (rel, fx, fy, fw, fh)
                if rkey in seen_rects:
                    continue
                sc = float((scale_map or {}).get(rel, 1.0) or 1.0)
                if rel not in sheet_cache:
                    with Image.open(fpath) as im:
                        sheet_cache[rel] = im.convert('RGBA')
                src = sheet_cache[rel]
                sx, sy = int(round(fx * sc)), int(round(fy * sc))
                sw, sh = max(1, int(round(fw * sc))), max(1, int(round(fh * sc)))
                sx2, sy2 = min(src.width, sx + sw), min(src.height, sy + sh)
                if sx2 <= sx or sy2 <= sy:
                    continue
                crop = _trim_alpha(src.crop((sx, sy, sx2, sy2)))
                if crop.width < 12 or crop.height < 18:
                    continue
                if flip_x:
                    crop = crop.transpose(Image.FLIP_LEFT_RIGHT)
                sprites.append(crop)
                sources.append(f'{aname}:{rel}')
                seen_rects.add(rkey)
                if len(sprites) >= max_count:
                    return sprites, sources
    return sprites, sources


def _fit_sprite(im: Image.Image, max_w: int, max_h: int) -> Image.Image:
    if im.width <= 0 or im.height <= 0 or max_w <= 0 or max_h <= 0:
        return im
    scale = min(max_w / im.width, max_h / im.height)
    nw = max(1, int(round(im.width * scale)))
    nh = max(1, int(round(im.height * scale)))
    if nw == im.width and nh == im.height:
        return im
    return im.resize((nw, nh), Image.NEAREST)


def _draw_fusion_burst(canvas: Image.Image, t: float) -> None:
    """Crisp pixel-art cyan/gold/white fusion core drawn directly into a native C2 Intro frame."""
    w, h = canvas.size
    cx, cy = w * 0.5, h * 0.54
    d = ImageDraw.Draw(canvas, 'RGBA')
    max_r = max(8.0, min(w, h) * (0.34 + 0.36 * t))
    outer_r = int(round(max_r))
    mid_r = max(4, int(round(max_r * 0.68)))
    core_r = max(2, int(round(max_r * 0.36)))
    d.ellipse((cx - outer_r, cy - outer_r, cx + outer_r, cy + outer_r), fill=(72, 224, 255, int(135 + 80 * t)))
    d.ellipse((cx - mid_r, cy - mid_r, cx + mid_r, cy + mid_r), fill=(255, 220, 74, int(185 + 55 * t)))
    d.ellipse((cx - core_r, cy - core_r, cx + core_r, cy + core_r), fill=(255, 255, 255, 245))
    for i in range(8):
        ang = i * (math.pi / 4.0) + t * 0.6
        rx = cx + math.cos(ang) * max_r * 1.15
        ry = cy + math.sin(ang) * max_r * 1.05
        col = (104, 245, 255, 220) if i % 2 == 0 else (255, 222, 84, 220)
        d.line((cx, cy, rx, ry), fill=col, width=max(1, min(w, h) // 28))


def _render_gogito_intro_frame(
    fw: int,
    fh: int,
    progress: float,
    gogeta_im: Image.Image,
    vegito_im: Image.Image,
    gogito_im: Image.Image,
) -> Image.Image:
    """Compose one real native spritesheet frame of Gogeta Blue + Vegito Blue fusing into GOGITO.
    Zero Goku, zero Vegeta, zero overlays — baked directly into the PNG frame cell!"""
    canvas = Image.new('RGBA', (fw, fh), (0, 0, 0, 0))
    if fw < 8 or fh < 8:
        return canvas

    # Climax burst -> GOGITO reveal!
    if progress >= 0.88:
        gf = _fit_sprite(gogito_im, max(6, fw - 2), max(6, fh - 2))
        ox = (fw - gf.width) // 2
        oy = fh - gf.height
        canvas.alpha_composite(gf, (max(0, ox), max(0, oy)))
        if progress < 0.94:
            flash = Image.new('RGBA', (fw, fh), (0, 0, 0, 0))
            _draw_fusion_burst(flash, 0.35)
            flash.putalpha(flash.getchannel('A').point(lambda a: int(a * 0.45)))
            canvas.alpha_composite(flash, (0, 0))
        return canvas

    if progress >= 0.74:
        t = (progress - 0.74) / 0.14
        _draw_fusion_burst(canvas, t)
        return canvas

    # Two-fighter clash (Gogeta Blue left, Vegito Blue right mirrored) for wide frames,
    # or clean rapid fusion alternation for narrow single-body frame cells.
    if fw >= 46 and fh >= 36:
        max_fw = max(14, int(round(fw * 0.48)))
        max_fh = max(20, int(round(fh * 0.92)))
        g_fit = _fit_sprite(gogeta_im, max_fw, max_fh)
        v_fit = _fit_sprite(vegito_im, max_fw, max_fh)
        if progress < 0.44:
            gap_t = 0.0
        else:
            gap_t = min(1.0, (progress - 0.44) / 0.30)
        left_x = int(round(0 + (fw * 0.5 - g_fit.width * 0.65) * gap_t))
        right_x = int(round((fw - v_fit.width) - (fw * 0.5 - v_fit.width * 0.65) * gap_t))
        left_x = max(0, min(fw - g_fit.width, left_x))
        right_x = max(0, min(fw - v_fit.width, right_x))
        canvas.alpha_composite(g_fit, (left_x, max(0, fh - g_fit.height)))
        canvas.alpha_composite(v_fit, (right_x, max(0, fh - v_fit.height)))
        if gap_t > 0.15:
            d = ImageDraw.Draw(canvas, 'RGBA')
            cy = fh * 0.52
            r = max(2, int(round(min(fw, fh) * (0.08 + 0.16 * gap_t))))
            d.ellipse((fw * 0.5 - r, cy - r, fw * 0.5 + r, cy + r), fill=(255, 255, 255, int(150 + 95 * gap_t)))
            d.line((left_x + g_fit.width * 0.55, cy, fw * 0.5, cy), fill=(96, 244, 255, 220), width=max(1, fh // 34))
            d.line((fw * 0.5, cy, right_x + v_fit.width * 0.45, cy), fill=(255, 220, 74, 220), width=max(1, fh // 34))
    else:
        # Narrow single-fighter cell: crisp Gogeta Blue -> Vegito Blue -> energy clash!
        if progress < 0.34:
            sp = _fit_sprite(gogeta_im, max(6, fw - 2), max(6, fh - 2))
            canvas.alpha_composite(sp, ((fw - sp.width) // 2, max(0, fh - sp.height)))
        elif progress < 0.64:
            sp = _fit_sprite(vegito_im, max(6, fw - 2), max(6, fh - 2))
            canvas.alpha_composite(sp, ((fw - sp.width) // 2, max(0, fh - sp.height)))
        else:
            t = (progress - 0.64) / 0.10
            sp = _fit_sprite(gogito_im, max(6, fw - 2), max(6, fh - 2))
            canvas.alpha_composite(sp, ((fw - sp.width) // 2, max(0, fh - sp.height)))
            _draw_fusion_burst(canvas, min(1.0, t))
    return canvas


def _gogito_intro_sort_key(aname: str) -> tuple[int, str]:
    m = re.search(r'Pt(\d+)', aname, re.I)
    if m:
        return (int(m.group(1)), aname)
    return (999, aname)


def _fusion_stage_progress(aname: str, idx: int, flen: int, max_pt: int) -> float:
    """Map each exact Construct 2 Intro_PtN animation to its true fusion beat
    (0..0.38 stance, 0.38..0.72 rush/link, 0.72..0.88 nova flash, 0.88..1.0 GOGITO reveal)."""
    m = re.search(r'Pt(\d+)', aname, re.I)
    if not m:
        return 0.96
    pt = max(1, int(m.group(1)))
    t_local = idx / max(1, flen)
    norm = (pt - 1 + t_local) / max(1.0, float(max_pt))
    return min(1.0, max(0.0, norm))


def _bake_single_fusion_intro(
    root: Path,
    types_arr: list,
    target_dir: Path,
    target_tname: str,
    target_prefix: str,
    left_tname: str,
    left_prefix: str,
    left_aura: tuple[int, int, int],
    right_tname: str,
    right_prefix: str,
    right_aura: tuple[int, int, int],
    max_pt: int,
    scale_map: dict[str, int] | None = None,
) -> dict:
    """Physically replace a fighter's exclusive Intro_Pt1..Intro_PtN cells inside target_dir
    with real left + mirrored right fusion sprites grounded on each frame's real (hx, hy) anchor."""
    if not target_dir.is_dir():
        return {'patched_cells': 0, 'skipped_shared_cells': 0, 'sheets_touched': 0, 'reason': 'missing_dir'}
    t_obj = _find_c2_type(types_arr, target_tname)
    if not t_obj or len(t_obj) < 8 or not isinstance(t_obj[7], list):
        return {'patched_cells': 0, 'skipped_shared_cells': 0, 'sheets_touched': 0, 'reason': f'no_{target_tname}'}

    left_idle, l_src = _pick_source_sprites(
        root, types_arr, left_tname, (r'^Idle$', r'^Parado$', r'^Stand$', r'^Intro_Final$'),
        left_prefix, scale_map, max_count=3, flip_x=False,
    )
    left_dash, _ = _pick_source_sprites(
        root, types_arr, left_tname, (r'^Dash$', r'^Dash_Start$', r'^Dash_Front$', r'^Correndo$', r'^Special_'),
        left_prefix, scale_map, max_count=3, flip_x=False,
    )
    right_idle, r_src = _pick_source_sprites(
        root, types_arr, right_tname, (r'^Idle$', r'^Parado$', r'^Stand$', r'^Intro_Final$'),
        right_prefix, scale_map, max_count=3, flip_x=True,
    )
    right_dash, _ = _pick_source_sprites(
        root, types_arr, right_tname, (r'^Dash$', r'^Dash_Start$', r'^Dash_Front$', r'^Correndo$', r'^Special_'),
        right_prefix, scale_map, max_count=3, flip_x=True,
    )
    if not left_idle or not right_idle:
        return {
            'patched_cells': 0, 'skipped_shared_cells': 0, 'sheets_touched': 0,
            'reason': 'missing_source_sprites', 'left_found': len(left_idle), 'right_found': len(right_idle),
        }

    # Build split-hair GOGITO reveal sprite from the target fighter's own Idle/Parado!
    base_gogito_src = left_idle if left_tname == target_tname else right_idle
    gogito_climax = [
        _tint_edge_aura(
            remap_sheet_image(im, 'gogito-fusion', base_hair='blue', frame_rects=[(0, 0, im.width, im.height)]),
            (255, 232, 130),
        )
        for im in base_gogito_src
    ]
    left_pose = [_tint_edge_aura(im, left_aura) for im in left_idle]
    left_rush = [_tint_edge_aura(im, left_aura) for im in (left_dash or left_idle)]
    right_pose = [_tint_edge_aura(im, right_aura) for im in right_idle]
    right_rush = [_tint_edge_aura(im, right_aura) for im in (right_dash or right_idle)]

    intro_anims = []
    non_intro_rects: set[tuple[str, int, int, int, int]] = set()
    for anim in t_obj[7]:
        if not isinstance(anim, list) or len(anim) < 8 or not isinstance(anim[0], str) or not isinstance(anim[7], list):
            continue
        aname = anim[0]
        if re.match(r'^Intro_Pt\d+$', aname, re.I):
            intro_anims.append(anim)
        else:
            for fr in anim[7]:
                if isinstance(fr, list) and len(fr) >= 6 and isinstance(fr[0], str):
                    non_intro_rects.add((fr[0], int(fr[2]), int(fr[3]), int(fr[4]), int(fr[5])))

    intro_anims.sort(key=lambda a: _gogito_intro_sort_key(a[0]))
    if not intro_anims:
        return {'patched_cells': 0, 'skipped_shared_cells': 0, 'sheets_touched': 0, 'reason': 'no_intro_anims'}

    actual_max_pt = max(max_pt, max((_gogito_intro_sort_key(a[0])[0] for a in intro_anims if _gogito_intro_sort_key(a[0])[0] < 999), default=max_pt))
    patched_rects: dict[tuple[str, int, int, int, int], float] = {}
    skipped_shared = 0
    skipped_foreign = 0
    total = 0
    for anim in intro_anims:
        aname = anim[0]
        frames = anim[7]
        flen = max(1, len(frames) - 1)
        for idx, fr in enumerate(frames):
            if not isinstance(fr, list) or len(fr) < 6 or not isinstance(fr[0], str):
                continue
            rel = fr[0]
            fw, fh = int(fr[4]), int(fr[5])
            if fw < 8 or fh < 8 or ('/' + target_prefix.lower()) not in rel.lower():
                skipped_foreign += 1
                continue
            total += 1
            key = (rel, int(fr[2]), int(fr[3]), fw, fh)
            if key in non_intro_rects:
                skipped_shared += 1
                continue
            patched_rects[key] = _fusion_stage_progress(aname, idx, flen, actual_max_pt)

    sheets_opened: dict[Path, Image.Image] = {}
    patched_cells = 0
    for (rel, fx, fy, fw, fh), prog in patched_rects.items():
        target_path = target_dir / Path(rel).name
        if not target_path.is_file():
            continue
        if target_path not in sheets_opened:
            with Image.open(target_path) as sim:
                sheets_opened[target_path] = sim.convert('RGBA')
        sheet_im = sheets_opened[target_path]
        sc = float((scale_map or {}).get(rel, 1.0) or 1.0)
        sx, sy = int(round(fx * sc)), int(round(fy * sc))
        sw, sh = max(1, int(round(fw * sc))), max(1, int(round(fh * sc)))
        if sx >= sheet_im.width or sy >= sheet_im.height:
            continue
        cw, ch = min(sw, sheet_im.width - sx), min(sh, sheet_im.height - sy)
        if cw <= 0 or ch <= 0:
            continue

        l_list = left_rush if 0.40 <= prog < 0.76 else left_pose
        r_list = right_rush if 0.40 <= prog < 0.76 else right_pose
        l_im = l_list[int(prog * len(l_list)) % len(l_list)]
        r_im = r_list[int(prog * len(r_list)) % len(r_list)]
        f_im = gogito_climax[int(prog * len(gogito_climax)) % len(gogito_climax)]
        cell = _render_gogito_intro_frame(cw, ch, prog, l_im, r_im, f_im)
        sheet_im.paste((0, 0, 0, 0), (sx, sy, sx + cw, sy + ch))
        sheet_im.paste(cell, (sx, sy))
        patched_cells += 1

    for target_path, sheet_im in sheets_opened.items():
        sheet_im.save(target_path, format='PNG', compress_level=6)

    return {
        'patched_cells': patched_cells,
        'skipped_shared_cells': skipped_shared,
        'skipped_foreign_cells': skipped_foreign,
        'sheets_touched': len(sheets_opened),
        'intro_anims': [a[0] for a in intro_anims],
        'total_intro_frames': total,
        'left_sources': l_src,
        'right_sources': r_src,
    }


def _bake_gogito_intro_into_sheets(root: Path, p1_root: Path, scale_map: dict[str, int] | None = None) -> dict:
    """Backward-compatible wrapper: bakes native GOGITO intro into f2-m1 (Gogeta Blue t56)."""
    data_path = root / 'data.js'
    if not data_path.is_file():
        return {'patched_cells': 0, 'skipped_shared_cells': 0, 'sheets_touched': 0, 'reason': 'missing_inputs'}
    try:
        doc = json.loads(data_path.read_text(encoding='utf-8-sig'))
        types_arr = doc['project'][3]
    except Exception as exc:
        return {'patched_cells': 0, 'skipped_shared_cells': 0, 'sheets_touched': 0, 'reason': str(exc)}
    return _bake_single_fusion_intro(
        root, types_arr, p1_root / 'f2-m1', 't56', 'gogetassjblue_',
        't56', 'gogetassjblue_', (72, 240, 255),
        't57', 'vegettossjblue_', (255, 222, 68),
        max_pt=10, scale_map=scale_map,
    )


def _bake_vegito_gogito_intro_into_sheets(root: Path, p1_root: Path, scale_map: dict[str, int] | None = None) -> dict:
    """Bake native GOGITO Potara intro into f3-m2 (Vegito Blue t57)."""
    data_path = root / 'data.js'
    if not data_path.is_file():
        return {'patched_cells': 0, 'skipped_shared_cells': 0, 'sheets_touched': 0, 'reason': 'missing_inputs'}
    try:
        doc = json.loads(data_path.read_text(encoding='utf-8-sig'))
        types_arr = doc['project'][3]
    except Exception as exc:
        return {'patched_cells': 0, 'skipped_shared_cells': 0, 'sheets_touched': 0, 'reason': str(exc)}
    return _bake_single_fusion_intro(
        root, types_arr, p1_root / 'f3-m2', 't57', 'vegettossjblue_',
        't57', 'vegettossjblue_', (255, 222, 68),
        't56', 'gogetassjblue_', (72, 240, 255),
        max_pt=7, scale_map=scale_map,
    )


def _bake_spotlight_cutscenes(
    root: Path,
    p1_root: Path,
    roster: dict,
    scale_map: dict[str, int] | None = None,
) -> tuple[dict[str, dict[str, str]], dict]:
    """Pre-bake t267 (cutscenes_sprite) frames directly into images/ml3-p1/{form_id}/
    for signature spotlight forms so Ultimate & Intro cutscenes render natively with ZERO lag."""
    data_path = root / 'data.js'
    if not data_path.is_file():
        return {}, {'baked_sheets': 0, 'baked_mb': 0.0, 'forms': []}
    try:
        doc = json.loads(data_path.read_text(encoding='utf-8-sig'))
        types_arr = doc['project'][3]
    except Exception:
        return {}, {'baked_sheets': 0, 'baked_mb': 0.0, 'forms': []}

    t267 = _find_c2_type(types_arr, 't267')
    if not t267 or len(t267) < 8 or not isinstance(t267[7], list):
        return {}, {'baked_sheets': 0, 'baked_mb': 0.0, 'forms': []}

    form_lookup: dict[str, tuple[dict, dict]] = {}
    for fighter in roster['fighters']:
        for fm in fighter['forms']:
            form_lookup[fm['id']] = (fighter, fm)

    cut_map: dict[str, dict[str, str]] = {}
    budget_bytes = int(MAX_CUTSCENE_BAKE_MB * 1024 * 1024)
    used_bytes = 0
    baked_sheets = 0
    forms_done: list[str] = []
    sheet_cache: dict[str, Image.Image] = {}

    for form_id in SPOTLIGHT_CUTSCENE_FORMS:
        if used_bytes >= budget_bytes or form_id not in form_lookup:
            continue
        fighter, fm = form_lookup[form_id]
        prefixes = [p.lower() for p in fighter.get('cutscenePrefixes', []) if p]
        if not prefixes:
            continue
        rects_by_sheet: dict[str, set[tuple[int, int, int, int]]] = {}
        for anim in t267[7]:
            if not isinstance(anim, list) or len(anim) < 8 or not isinstance(anim[0], str) or not isinstance(anim[7], list):
                continue
            alow = anim[0].lower()
            if not any(alow.startswith(p) for p in prefixes):
                continue
            for fr in anim[7]:
                if isinstance(fr, list) and len(fr) >= 6 and isinstance(fr[0], str):
                    if not fr[0].lower().startswith('images/cutscenes_sprite-'):
                        continue
                    fx, fy, fw, fh = int(fr[2]), int(fr[3]), int(fr[4]), int(fr[5])
                    if fw > 0 and fh > 0:
                        rects_by_sheet.setdefault(fr[0], set()).add((fx, fy, fw, fh))
        if not rects_by_sheet:
            continue
        form_entries: dict[str, str] = {}
        base_hair = fighter.get('baseHair', 'black')
        out_dir = p1_root / form_id
        out_dir.mkdir(parents=True, exist_ok=True)
        for rel, raw_rects in sorted(rects_by_sheet.items()):
            if used_bytes >= budget_bytes:
                break
            src_path = root / rel
            if not src_path.is_file():
                continue
            if rel not in sheet_cache:
                with Image.open(src_path) as cim:
                    sheet_cache[rel] = cim.convert('RGBA')
            base_im = sheet_cache[rel]
            patched = base_im.copy()
            sc = float((scale_map or {}).get(rel, 1.0) or 1.0)
            for fx, fy, fw, fh in sorted(raw_rects):
                sx, sy = int(round(fx * sc)), int(round(fy * sc))
                sw, sh = max(1, int(round(fw * sc))), max(1, int(round(fh * sc)))
                sx2, sy2 = min(patched.width, sx + sw), min(patched.height, sy + sh)
                if sx2 <= sx or sy2 <= sy:
                    continue
                crop = patched.crop((sx, sy, sx2, sy2))
                remapped = remap_sheet_image(crop, fm['paletteMode'], base_hair=base_hair)
                patched.paste(remapped, (sx, sy))
            dst_path = out_dir / Path(rel).name
            patched.save(dst_path, format='PNG', compress_level=6)
            sz = dst_path.stat().st_size
            used_bytes += sz
            baked_sheets += 1
            form_entries[rel] = f'images/ml3-p1/{form_id}/{Path(rel).name}'
        if form_entries:
            cut_map[form_id] = form_entries
            forms_done.append(form_id)

    return cut_map, {
        'baked_sheets': baked_sheets,
        'baked_mb': round(used_bytes / (1024 * 1024), 2),
        'forms': forms_done,
    }


def _render_gogito_cutscene_frame(
    fw: int,
    fh: int,
    stage: str,
    progress: float,
    gogeta_im: Image.Image,
    vegito_im: Image.Image,
    gogito_im: Image.Image,
) -> Image.Image:
    """Render a full-frame widescreen pixel-art GOGITO fusion cutscene cell directly into
    images/ml3-p1/f2-m1/cutscenes_sprite-sheet*.png (replaces Goku/Vegeta anime intro cuts!)."""
    canvas = Image.new('RGBA', (fw, fh), (8, 12, 30, 255))
    if fw < 8 or fh < 8:
        return canvas
    d = ImageDraw.Draw(canvas, 'RGBA')
    cx, cy = fw * 0.5, fh * 0.5

    # Split cyan (left) -> gold (right) anime background gradient
    for x in range(fw):
        t = x / max(1, fw - 1)
        r = int(round(6 + 38 * t))
        g = int(round(28 - 4 * abs(t - 0.5) * 2))
        b = int(round(64 - 30 * t))
        d.line((x, 0, x, fh), fill=(r, g, b, 255))

    # Crisp diagonal speedlines
    step = max(3, fh // 7)
    for y in range(0, fh, step):
        shift = int(round((y * 3 + progress * 24) % max(4, fw // 3)))
        d.line((0, y, fw * 0.45, y + (shift % 3) - 1), fill=(72, 232, 255, 58), width=1)
        d.line((fw * 0.55, y, fw, y - (shift % 3) + 1), fill=(255, 214, 72, 58), width=1)

    low = stage.lower()
    if 'pt4' in low:
        _draw_fusion_burst(canvas, 0.72 + 0.25 * progress)
        return canvas

    if 'final' in low:
        # Dramatic split-hair GOGITO hero frame!
        glow_r = max(6, int(round(min(fw, fh) * 0.58)))
        d.ellipse((cx - glow_r, cy - glow_r, cx, cy + glow_r), fill=(72, 238, 255, 115))
        d.ellipse((cx, cy - glow_r, cx + glow_r, cy + glow_r), fill=(255, 216, 70, 115))
        gf = _fit_sprite(gogito_im, max(6, int(fw * 0.72)), max(6, int(fh * 0.94)))
        canvas.alpha_composite(gf, ((fw - gf.width) // 2, max(0, fh - gf.height)))
        return canvas

    if 'pt5' in low:
        # Burst clearing into split-hair GOGITO reveal!
        _draw_fusion_burst(canvas, max(0.15, 0.75 * (1.0 - progress)))
        gf = _fit_sprite(gogito_im, max(6, int(fw * 0.65)), max(6, int(fh * 0.90)))
        canvas.alpha_composite(gf, ((fw - gf.width) // 2, max(0, fh - gf.height)))
        return canvas

    # Pt1 (faceoff), Pt2 (rush inward), Pt3 (cyan-gold beam collision)
    gap = 0.0 if 'pt1' in low else (0.55 if 'pt2' in low else 0.92)
    max_fw = max(8, int(round(fw * 0.44)))
    max_fh = max(10, int(round(fh * 0.88)))
    g_fit = _fit_sprite(gogeta_im, max_fw, max_fh)
    v_fit = _fit_sprite(vegito_im, max_fw, max_fh)
    lx = int(round(2 + (cx - g_fit.width * 0.72 - 2) * gap))
    rx = int(round((fw - v_fit.width - 2) - ((fw - v_fit.width - 2) - (cx - v_fit.width * 0.28)) * gap))
    lx = max(0, min(fw - g_fit.width, lx))
    rx = max(0, min(fw - v_fit.width, rx))
    canvas.alpha_composite(g_fit, (lx, max(0, fh - g_fit.height)))
    canvas.alpha_composite(v_fit, (rx, max(0, fh - v_fit.height)))
    if 'pt2' in low or 'pt3' in low:
        beam_w = max(1, fh // (14 if 'pt2' in low else 6))
        d.line((lx + g_fit.width * 0.6, cy, cx, cy), fill=(88, 244, 255, 235), width=beam_w)
        d.line((cx, cy, rx + v_fit.width * 0.4, cy), fill=(255, 222, 72, 235), width=beam_w)
        _draw_fusion_burst(canvas, 0.25 if 'pt2' in low else 0.68)
    return canvas


def _bake_gogito_cutscenes_into_sheets(
    root: Path,
    p1_root: Path,
    baked_cutscenes: dict[str, dict[str, str]],
    scale_map: dict[str, int] | None = None,
) -> dict:
    """Replace t267 GogetaBlue_Pt1..Pt5 & GogetaBlue_Final intro cutscene frames inside
    images/ml3-p1/f2-m1/cutscenes_sprite-sheet*.png so the FULL-SCREEN intro cutscenes show
    Gogeta Blue + Vegito Blue fusing into GOGITO (ZERO Goku, ZERO Vegeta, ZERO overlays!)."""
    data_path = root / 'data.js'
    f2m1_cuts = baked_cutscenes.get('f2-m1') or {}
    if not data_path.is_file() or not f2m1_cuts:
        return {'patched_cells': 0, 'skipped_shared_cells': 0, 'sheets_touched': 0, 'reason': 'missing_cutscenes'}
    try:
        doc = json.loads(data_path.read_text(encoding='utf-8-sig'))
        types_arr = doc['project'][3]
    except Exception as exc:
        return {'patched_cells': 0, 'skipped_shared_cells': 0, 'sheets_touched': 0, 'reason': str(exc)}

    t267 = _find_c2_type(types_arr, 't267')
    if not t267 or len(t267) < 8 or not isinstance(t267[7], list):
        return {'patched_cells': 0, 'skipped_shared_cells': 0, 'sheets_touched': 0, 'reason': 'no_t267'}

    gogeta_idle, _ = _pick_source_sprites(
        root, types_arr, 't56', (r'^Idle$', r'^Parado$', r'^Stand$'),
        'gogetassjblue_', scale_map, max_count=2, flip_x=False,
    )
    vegito_idle, _ = _pick_source_sprites(
        root, types_arr, 't57', (r'^Idle$', r'^Parado$', r'^Stand$'),
        'vegettossjblue_', scale_map, max_count=2, flip_x=True,
    )
    if not gogeta_idle or not vegito_idle:
        return {'patched_cells': 0, 'skipped_shared_cells': 0, 'sheets_touched': 0, 'reason': 'missing_source_sprites'}

    g_im = _tint_edge_aura(gogeta_idle[0], (72, 240, 255))
    v_im = _tint_edge_aura(vegito_idle[0], (255, 222, 68))
    f_im = _tint_edge_aura(
        remap_sheet_image(gogeta_idle[0], 'gogito-fusion', base_hair='blue', frame_rects=[(0, 0, gogeta_idle[0].width, gogeta_idle[0].height)]),
        (255, 232, 130),
    )

    target_rx = re.compile(r'^GogetaBlue_(Pt[1-5]|Final)$', re.I)
    other_rects: set[tuple[str, int, int, int, int]] = set()
    target_anims = []
    for anim in t267[7]:
        if not isinstance(anim, list) or len(anim) < 8 or not isinstance(anim[0], str) or not isinstance(anim[7], list):
            continue
        if target_rx.match(anim[0]):
            target_anims.append(anim)
        else:
            for fr in anim[7]:
                if isinstance(fr, list) and len(fr) >= 6 and isinstance(fr[0], str):
                    other_rects.add((fr[0], int(fr[2]), int(fr[3]), int(fr[4]), int(fr[5])))

    target_anims.sort(key=lambda a: _gogito_intro_sort_key(a[0]))
    opened: dict[Path, Image.Image] = {}
    patched_cells = 0
    skipped_shared = 0
    done_rects: set[tuple[str, int, int, int, int]] = set()

    for anim in target_anims:
        aname = anim[0]
        frames = anim[7]
        flen = max(1, len(frames) - 1)
        for idx, fr in enumerate(frames):
            if not isinstance(fr, list) or len(fr) < 6 or not isinstance(fr[0], str):
                continue
            rel, fx, fy, fw, fh = fr[0], int(fr[2]), int(fr[3]), int(fr[4]), int(fr[5])
            if fw <= 0 or fh <= 0:
                continue
            key = (rel, fx, fy, fw, fh)
            if key in other_rects:
                skipped_shared += 1
                continue
            if key in done_rects:
                continue
            dst_rel = f2m1_cuts.get(rel)
            if not dst_rel:
                continue
            dst_path = root / dst_rel
            if not dst_path.is_file():
                continue
            if dst_path not in opened:
                with Image.open(dst_path) as cim:
                    opened[dst_path] = cim.convert('RGBA')
            sheet_im = opened[dst_path]
            sc = float((scale_map or {}).get(rel, 1.0) or 1.0)
            sx, sy = int(round(fx * sc)), int(round(fy * sc))
            sw, sh = max(1, int(round(fw * sc))), max(1, int(round(fh * sc)))
            if sx >= sheet_im.width or sy >= sheet_im.height:
                continue
            cw, ch = min(sw, sheet_im.width - sx), min(sh, sheet_im.height - sy)
            cell = _render_gogito_cutscene_frame(cw, ch, aname, idx / flen, g_im, v_im, f_im)
            sheet_im.paste(cell, (sx, sy))
            done_rects.add(key)
            patched_cells += 1

    for dst_path, sheet_im in opened.items():
        sheet_im.save(dst_path, format='PNG', compress_level=6)

    return {
        'patched_cells': patched_cells,
        'skipped_shared_cells': skipped_shared,
        'sheets_touched': len(opened),
        'cutscene_anims': [a[0] for a in target_anims],
        'intro_sheets': sorted(str(p.relative_to(root)).replace('\\', '/') for p in opened.keys()),
    }


def _bake_vegito_gogito_cutscenes_into_sheets(
    root: Path,
    p1_root: Path,
    baked_cutscenes: dict[str, dict[str, str]],
    scale_map: dict[str, int] | None = None,
) -> dict:
    """Replace t267 VegettoBlue_Intro_Pt1..Pt4 & VegettoBlue_Intro_Final inside
    images/ml3-p1/f3-m2/cutscenes_sprite-sheet*.png so GOGITO Potara ALSO plays a real
    Vegito Blue + Gogeta Blue -> GOGITO Potara fusion cutscene (zero Goku/Vegeta/dummy frames!)."""
    data_path = root / 'data.js'
    f3m2_cuts = baked_cutscenes.get('f3-m2') or {}
    if not data_path.is_file() or not f3m2_cuts:
        return {'patched_cells': 0, 'skipped_shared_cells': 0, 'sheets_touched': 0, 'intro_sheets': []}
    try:
        doc = json.loads(data_path.read_text(encoding='utf-8-sig'))
        types_arr = doc['project'][3]
    except Exception as exc:
        return {'patched_cells': 0, 'skipped_shared_cells': 0, 'sheets_touched': 0, 'reason': str(exc), 'intro_sheets': []}

    t267 = _find_c2_type(types_arr, 't267')
    if not t267 or len(t267) < 8 or not isinstance(t267[7], list):
        return {'patched_cells': 0, 'skipped_shared_cells': 0, 'sheets_touched': 0, 'intro_sheets': []}

    vegito_idle, _ = _pick_source_sprites(
        root, types_arr, 't57', (r'^Idle$', r'^Parado$', r'^Stand$'),
        'vegettossjblue_', scale_map, max_count=2, flip_x=False,
    )
    gogeta_idle, _ = _pick_source_sprites(
        root, types_arr, 't56', (r'^Idle$', r'^Parado$', r'^Stand$'),
        'gogetassjblue_', scale_map, max_count=2, flip_x=True,
    )
    if not vegito_idle or not gogeta_idle:
        return {'patched_cells': 0, 'skipped_shared_cells': 0, 'sheets_touched': 0, 'reason': 'missing_source_sprites', 'intro_sheets': []}

    v_im = _tint_edge_aura(vegito_idle[0], (255, 222, 68))
    g_im = _tint_edge_aura(gogeta_idle[0], (72, 240, 255))
    f_im = _tint_edge_aura(
        remap_sheet_image(vegito_idle[0], 'gogito-fusion', base_hair='blue', frame_rects=[(0, 0, vegito_idle[0].width, vegito_idle[0].height)]),
        (255, 232, 130),
    )

    target_rx = re.compile(r'^VegettoBlue_Intro_(Pt[1-4]|Final)$', re.I)
    other_rects: set[tuple[str, int, int, int, int]] = set()
    target_anims = []
    for anim in t267[7]:
        if not isinstance(anim, list) or len(anim) < 8 or not isinstance(anim[0], str) or not isinstance(anim[7], list):
            continue
        if target_rx.match(anim[0]):
            target_anims.append(anim)
        else:
            for fr in anim[7]:
                if isinstance(fr, list) and len(fr) >= 6 and isinstance(fr[0], str):
                    other_rects.add((fr[0], int(fr[2]), int(fr[3]), int(fr[4]), int(fr[5])))

    target_anims.sort(key=lambda a: _gogito_intro_sort_key(a[0]))
    opened: dict[Path, Image.Image] = {}
    patched_cells = 0
    skipped_shared = 0
    done_rects: set[tuple[str, int, int, int, int]] = set()

    for anim in target_anims:
        aname = anim[0]
        # Map Pt1->Pt1, Pt2->Pt2, Pt3->Pt3, Pt4->Pt5 (reveal), Final->Final
        stage = 'pt5' if 'pt4' in aname.lower() else aname
        frames = anim[7]
        flen = max(1, len(frames) - 1)
        for idx, fr in enumerate(frames):
            if not isinstance(fr, list) or len(fr) < 6 or not isinstance(fr[0], str):
                continue
            rel, fx, fy, fw, fh = fr[0], int(fr[2]), int(fr[3]), int(fr[4]), int(fr[5])
            if fw < 8 or fh < 8 or not rel.lower().startswith('images/cutscenes_sprite-'):
                continue
            key = (rel, fx, fy, fw, fh)
            if key in other_rects:
                skipped_shared += 1
                continue
            if key in done_rects:
                continue
            dst_rel = f3m2_cuts.get(rel)
            if not dst_rel:
                continue
            dst_path = root / dst_rel
            if not dst_path.is_file():
                continue
            if dst_path not in opened:
                with Image.open(dst_path) as cim:
                    opened[dst_path] = cim.convert('RGBA')
            sheet_im = opened[dst_path]
            sc = float((scale_map or {}).get(rel, 1.0) or 1.0)
            sx, sy = int(round(fx * sc)), int(round(fy * sc))
            sw, sh = max(1, int(round(fw * sc))), max(1, int(round(fh * sc)))
            if sx >= sheet_im.width or sy >= sheet_im.height:
                continue
            cw, ch = min(sw, sheet_im.width - sx), min(sh, sheet_im.height - sy)
            cell = _render_gogito_cutscene_frame(cw, ch, stage, idx / flen, v_im, g_im, f_im)
            sheet_im.paste(cell, (sx, sy))
            done_rects.add(key)
            patched_cells += 1

    for dst_path, sheet_im in opened.items():
        sheet_im.save(dst_path, format='PNG', compress_level=6)

    return {
        'patched_cells': patched_cells,
        'skipped_shared_cells': skipped_shared,
        'sheets_touched': len(opened),
        'cutscene_anims': [a[0] for a in target_anims],
        'intro_sheets': sorted(str(p.relative_to(root)).replace('\\', '/') for p in opened.keys()),
    }


def _render_ssj5_cutscene_frame(
    fw: int,
    fh: int,
    stage: str,
    progress: float,
    base_im: Image.Image,
    ssj5_im: Image.Image,
) -> Image.Image:
    """Render a crisp widescreen SSJ5 Goku GT spawn transformation cutscene frame directly
    into images/ml3-p1/f45-m1/cutscenes_sprite-sheet5.png (zero overlays, zero hue shift!)."""
    canvas = Image.new('RGBA', (fw, fh), (10, 14, 28, 255))
    if fw < 8 or fh < 8:
        return canvas
    d = ImageDraw.Draw(canvas, 'RGBA')
    cx, cy = fw * 0.5, fh * 0.56
    low = stage.lower()

    # Dramatic primal storm backdrop (deep slate-navy rising toward silver-gold aura glow)
    glow_amt = 0.25 if 'pt1' in low else (0.72 if 'pt2' in low else (0.95 - 0.35 * progress))
    for y in range(fh):
        t = y / max(1, fh - 1)
        r = int(round(12 + 34 * glow_amt * (1.0 - abs(t - 0.6))))
        g = int(round(18 + 38 * glow_amt * (1.0 - abs(t - 0.6))))
        b = int(round(36 + 52 * glow_amt))
        d.line((0, y, fw, y), fill=(min(255, r), min(255, g), min(255, b), 255))

    # Ground line shockwave
    gy = int(round(fh * 0.86))
    d.ellipse((cx - fw * 0.42, gy - 4, cx + fw * 0.42, gy + 6), outline=(232, 242, 255, 190), width=1)

    if 'pt1' in low:
        # Base GT charging primal golden-silver aura
        b_fit = _fit_sprite(base_im, max(10, int(fw * 0.48)), max(12, int(fh * 0.78)))
        ar = max(8, int(round(min(fw, fh) * 0.34)))
        d.ellipse((cx - ar, cy - ar, cx + ar, cy + ar), fill=(255, 206, 86, 110))
        canvas.alpha_composite(b_fit, ((fw - b_fit.width) // 2, max(0, gy - b_fit.height)))
        return canvas

    if 'pt2' in low:
        # Blinding silver-white lightning pillar erupting straight up!
        pw = max(6, int(round(fw * (0.20 + 0.14 * progress))))
        d.rectangle((cx - pw, 0, cx + pw, fh), fill=(210, 232, 255, 150))
        d.rectangle((cx - pw * 0.55, 0, cx + pw * 0.55, fh), fill=(255, 255, 255, 235))
        for i in range(4):
            sx = int(round(cx + math.sin(progress * 10 + i * 1.7) * pw * 1.25))
            col = (255, 218, 96, 235) if i % 2 == 0 else (238, 248, 255, 235)
            d.line((sx, 0, int(cx - (sx - cx) * 0.6), gy), fill=col, width=max(1, fw // 90))
        return canvas

    # GokuGT_Intro_Final (0..1): golden flash -> flowing silver SSJ5 mane & fur hero reveal!
    if progress < 0.24:
        t = 1.0 - (progress / 0.24)
        _draw_fusion_burst(canvas, 0.55 + 0.40 * t)
    s_fit = _fit_sprite(ssj5_im, max(12, int(fw * 0.62)), max(14, int(fh * 0.88)))
    lx = (fw - s_fit.width) // 2
    ly = max(0, gy - s_fit.height)
    # Roaring silver-white primal mane & golden-amber SSJ5 rim aura behind the fighter!
    r_outer = max(10, int(round(min(fw, fh) * (0.40 + 0.08 * math.sin(progress * math.pi * 6)))))
    d.ellipse((cx - r_outer, cy - r_outer, cx + r_outer, cy + r_outer), fill=(216, 236, 255, 118))
    d.ellipse((cx - r_outer * 0.72, cy - r_outer * 0.72, cx + r_outer * 0.72, cy + r_outer * 0.72), fill=(255, 246, 224, 148))
    # Flowing jagged silver-gold SSJ5 lightning arcs
    for i in range(6):
        ang = i * (math.pi / 3.0) + progress * 4.2
        x1 = cx + math.cos(ang) * r_outer * 0.45
        y1 = cy + math.sin(ang) * r_outer * 0.45
        x2 = cx + math.cos(ang + 0.22) * r_outer * 1.12
        y2 = cy + math.sin(ang + 0.22) * r_outer * 0.96
        col = (242, 248, 255, 230) if i % 2 == 0 else (255, 206, 84, 225)
        d.line((x1, y1, x2, y2), fill=col, width=max(1, fh // 50))
    canvas.alpha_composite(s_fit, (lx, ly))
    return canvas


def _bake_ssj5_gokugt_intro_and_cutscenes(
    root: Path,
    p1_root: Path,
    baked_cutscenes: dict[str, dict[str, str]],
    scale_map: dict[str, int] | None = None,
) -> dict:
    """Bake real SSJ5 Goku GT spawn transformation intro (t99 Intro + t267 GokuGT_Intro_Pt1..Final)
    directly into images/ml3-p1/f45-m1/ PNG spritesheets."""
    data_path = root / 'data.js'
    f45_dir = p1_root / 'f45-m1'
    f45_cuts = baked_cutscenes.get('f45-m1') or {}
    if not data_path.is_file() or not f45_dir.is_dir():
        return {'intro_cells': 0, 'cutscene_cells': 0, 'intro_sheets': []}
    try:
        doc = json.loads(data_path.read_text(encoding='utf-8-sig'))
        types_arr = doc['project'][3]
    except Exception as exc:
        return {'intro_cells': 0, 'cutscene_cells': 0, 'reason': str(exc), 'intro_sheets': []}

    base_idle, _ = _pick_source_sprites(
        root, types_arr, 't99', (r'^Idle$', r'^Parado$', r'^Stand$'),
        'gokugt_', scale_map, max_count=2, flip_x=False,
    )
    if not base_idle:
        return {'intro_cells': 0, 'cutscene_cells': 0, 'reason': 'missing_gokugt_sprites', 'intro_sheets': []}

    ssj5_hero = _tint_edge_aura(
        remap_sheet_image(base_idle[0], 'silver-god', base_hair='black', frame_rects=[(0, 0, base_idle[0].width, base_idle[0].height)]),
        (238, 246, 255),
    )
    base_glow = _tint_edge_aura(base_idle[0], (255, 206, 78))

    # 1) Patch t99 exclusive Intro animation frames (if any) inside images/ml3-p1/f45-m1/gokugt_*.png
    intro_cells = 0
    t99 = _find_c2_type(types_arr, 't99')
    if t99 and len(t99) >= 8 and isinstance(t99[7], list):
        non_intro: set[tuple[str, int, int, int, int]] = set()
        intro_anims = []
        for anim in t99[7]:
            if not isinstance(anim, list) or len(anim) < 8 or not isinstance(anim[0], str) or not isinstance(anim[7], list):
                continue
            if re.match(r'^Intro', anim[0], re.I):
                intro_anims.append(anim)
            else:
                for fr in anim[7]:
                    if isinstance(fr, list) and len(fr) >= 6 and isinstance(fr[0], str):
                        non_intro.add((fr[0], int(fr[2]), int(fr[3]), int(fr[4]), int(fr[5])))
        opened_sp: dict[Path, Image.Image] = {}
        for anim in intro_anims:
            frames = anim[7]
            flen = max(1, len(frames) - 1)
            for idx, fr in enumerate(frames):
                if not isinstance(fr, list) or len(fr) < 6 or not isinstance(fr[0], str):
                    continue
                rel, fx, fy, fw, fh = fr[0], int(fr[2]), int(fr[3]), int(fr[4]), int(fr[5])
                if fw < 8 or fh < 8 or 'gokugt_' not in rel.lower():
                    continue
                if (rel, fx, fy, fw, fh) in non_intro:
                    continue
                dst_path = f45_dir / Path(rel).name
                if not dst_path.is_file():
                    continue
                if dst_path not in opened_sp:
                    with Image.open(dst_path) as sim:
                        opened_sp[dst_path] = sim.convert('RGBA')
                sheet_im = opened_sp[dst_path]
                sc = float((scale_map or {}).get(rel, 1.0) or 1.0)
                sx, sy = int(round(fx * sc)), int(round(fy * sc))
                cw, ch = min(max(1, int(round(fw * sc))), sheet_im.width - sx), min(max(1, int(round(fh * sc))), sheet_im.height - sy)
                if sx >= sheet_im.width or sy >= sheet_im.height or cw <= 0 or ch <= 0:
                    continue
                prog = idx / flen
                cell = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
                if prog < 0.35:
                    sp = _fit_sprite(base_glow, max(6, cw - 2), max(6, ch - 2))
                    cell.alpha_composite(sp, ((cw - sp.width) // 2, max(0, ch - sp.height)))
                elif prog < 0.65:
                    _draw_fusion_burst(cell, (prog - 0.35) / 0.30)
                else:
                    sp = _fit_sprite(ssj5_hero, max(6, cw - 2), max(6, ch - 2))
                    cell.alpha_composite(sp, ((cw - sp.width) // 2, max(0, ch - sp.height)))
                sheet_im.paste((0, 0, 0, 0), (sx, sy, sx + cw, sy + ch))
                sheet_im.paste(cell, (sx, sy))
                intro_cells += 1
        for dst_path, sheet_im in opened_sp.items():
            sheet_im.save(dst_path, format='PNG', compress_level=6)

    # 2) Patch t267 GokuGT_Intro_Pt1, GokuGT_Intro_Pt2, GokuGT_Intro_Final inside cutscenes_sprite-sheet5.png
    cutscene_cells = 0
    opened_cut: dict[Path, Image.Image] = {}
    t267 = _find_c2_type(types_arr, 't267')
    if t267 and len(t267) >= 8 and isinstance(t267[7], list) and f45_cuts:
        target_rx = re.compile(r'^GokuGT_Intro_(Pt[12]|Final)$', re.I)
        other_rects: set[tuple[str, int, int, int, int]] = set()
        target_anims = []
        for anim in t267[7]:
            if not isinstance(anim, list) or len(anim) < 8 or not isinstance(anim[0], str) or not isinstance(anim[7], list):
                continue
            if target_rx.match(anim[0]):
                target_anims.append(anim)
            else:
                for fr in anim[7]:
                    if isinstance(fr, list) and len(fr) >= 6 and isinstance(fr[0], str):
                        other_rects.add((fr[0], int(fr[2]), int(fr[3]), int(fr[4]), int(fr[5])))
        done_rects: set[tuple[str, int, int, int, int]] = set()
        for anim in target_anims:
            aname = anim[0]
            frames = anim[7]
            flen = max(1, len(frames) - 1)
            for idx, fr in enumerate(frames):
                if not isinstance(fr, list) or len(fr) < 6 or not isinstance(fr[0], str):
                    continue
                rel, fx, fy, fw, fh = fr[0], int(fr[2]), int(fr[3]), int(fr[4]), int(fr[5])
                if fw < 8 or fh < 8 or not rel.lower().startswith('images/cutscenes_sprite-'):
                    continue
                key = (rel, fx, fy, fw, fh)
                if key in other_rects or key in done_rects:
                    continue
                dst_rel = f45_cuts.get(rel)
                if not dst_rel:
                    continue
                dst_path = root / dst_rel
                if not dst_path.is_file():
                    continue
                if dst_path not in opened_cut:
                    with Image.open(dst_path) as cim:
                        opened_cut[dst_path] = cim.convert('RGBA')
                sheet_im = opened_cut[dst_path]
                sc = float((scale_map or {}).get(rel, 1.0) or 1.0)
                sx, sy = int(round(fx * sc)), int(round(fy * sc))
                cw, ch = min(max(1, int(round(fw * sc))), sheet_im.width - sx), min(max(1, int(round(fh * sc))), sheet_im.height - sy)
                if sx >= sheet_im.width or sy >= sheet_im.height or cw <= 0 or ch <= 0:
                    continue
                cell = _render_ssj5_cutscene_frame(cw, ch, aname, idx / flen, base_glow, ssj5_hero)
                sheet_im.paste(cell, (sx, sy))
                done_rects.add(key)
                cutscene_cells += 1
        for dst_path, sheet_im in opened_cut.items():
            sheet_im.save(dst_path, format='PNG', compress_level=6)

    return {
        'intro_cells': intro_cells,
        'cutscene_cells': cutscene_cells,
        'sheets_touched': len(opened_cut),
        'intro_sheets': sorted(str(p.relative_to(root)).replace('\\', '/') for p in opened_cut.keys()),
    }


def build_fan_sprites(root: Path, scale_map: dict[str, int] | None = None) -> tuple[dict[str, int], list[dict]]:
    """Build-time Construct 2 sprite & atlas modder (pure 45x3 DBZ Overdrive — per-fighter opt-in!):
      1. Keeps ALL 45 base fighter slots (t240 cells 1..45) and ALL original PNG spritesheets
         (images/*_jogador-sheet*.png and images/*_inimigo-sheet*.png) 100% UNTOUCHED VANILLA!
         So unmodded fighters ALWAYS stay vanilla, and equipping ONE modded character ONLY turns
         THAT ONE character modded (never all 45 at once!).
      2. Pre-bakes dedicated modded Player 1 copies of BOTH *_jogador-sheet*.png AND *_inimigo-sheet*.png
         for all 45 fighters x 3 forms into images/ml3-p1/f{fid}-m{1,2,3}/ (exact dimensions, UVs,
         hotspots, collision boxes preserved — zero CPU pixel remapping lag!).
      3. Stamps ONLY cells 46..180 of personagem_select_sprite-sheet0.png with all 135 modded DBZ portraits.
      4. Emits mod-roster.json (with bakedSheets map, atlasFrame/hudFrame), sheet-audit.json, and mod-portraits/ PNGs."""
    roster = build_roster_dict()
    img_dir = root / 'images'
    atlas_path = img_dir / 'personagem_select_sprite-sheet0.png'
    out_dir = root / 'mod-portraits'
    out_dir.mkdir(parents=True, exist_ok=True)
    placed_frames: list[dict] = []

    repo_root = Path(__file__).resolve().parent
    custom_port_dir = repo_root / 'assets' / 'mod-art' / 'portraits'
    custom_used = 0

    counts: dict[str, int] = {}
    if atlas_path.is_file():
        rects = _load_t240_rects(root)
        atlas_cache: dict[str, Image.Image] = {}
        with Image.open(atlas_path) as atlas_im:
            base_atlas = atlas_im.convert('RGBA')
            atlas_cache['images/personagem_select_sprite-sheet0.png'] = base_atlas
            patched_atlas = base_atlas.copy()

        next_cell = FIRST_MOD_FRAME
        for fighter in roster['fighters']:
            fid = fighter['fighterId']
            base_hair = fighter.get('baseHair', 'black')
            base_tile = _crop_exact_tile(root, atlas_cache, rects, fid)
            base_tile.save(out_dir / f'{fid}-0.png', optimize=False)

            for form in fighter['forms']:
                custom_path = custom_port_dir / f"{fid}-{form['formIdx']}.png"
                if custom_path.is_file():
                    with Image.open(custom_path) as cim:
                        p = cim.convert('RGBA')
                        if p.size != (CELL_W, CELL_H):
                            p = p.resize((CELL_W, CELL_H), Image.NEAREST)
                    custom_used += 1
                    form['customArt'] = True
                else:
                    p = build_form_portrait_from_tile(base_tile, form, base_hair=base_hair)
                p.save(out_dir / f"{fid}-{form['formIdx']}.png", optimize=False)

                px, py = portrait_cell_pos(next_cell)
                if px + CELL_W <= patched_atlas.width and py + CELL_H <= patched_atlas.height:
                    patched_atlas.paste(p, (px, py))
                    form['atlasFrame'] = next_cell
                    form['hudFrame'] = next_cell - 1
                    placed_frames.append({
                        'kind': 'dbz',
                        'id': form['id'],
                        'fighterId': fid,
                        'formIdx': form['formIdx'],
                        'frame': next_cell,
                        'x': px, 'y': py, 'w': CELL_W, 'h': CELL_H,
                    })
                    next_cell += 1
            counts[fighter['type']] = len(fighter['forms'])

        patched_atlas.save(atlas_path, optimize=True)
        print(
            f"Patched images/personagem_select_sprite-sheet0.png: "
            f"slots 1..45 kept 100% original vanilla, slots 46..180=all 135 DBZ mods "
            f"(custom_art={custom_used}, exact_rects={len(rects)}, total_placed={len(placed_frames)}).",
            flush=True,
        )
    else:
        print('Skipping mod portraits: personagem_select_sprite-sheet0.png not found.', flush=True)

    baked_map: dict[str, dict[str, str]] = {}
    sheet_audit: list[dict] = []
    extra_bytes = 0
    alt_count = 0
    budget_bytes = int(MAX_ALT_SHEETS_MB * 1024 * 1024)
    p1_root = img_dir / 'ml3-p1'

    if img_dir.is_dir():
        sheet_frame_rects = _collect_sheet_frame_rects(root)
        for fighter in roster['fighters']:
            fid = fighter['fighterId']
            tname = fighter['type']
            prefix = fighter['prefix']
            base_hair = fighter.get('baseHair', 'black')
            forms_by_idx = {fm['formIdx']: fm for fm in fighter['forms']}

            for kind, pat in (('jogador', f'{prefix}jogador-sheet*.png'), ('inimigo', f'{prefix}inimigo-sheet*.png')):
                for spath in sorted(img_dir.glob(pat)):
                    orig_rel = f'images/{spath.name}'
                    orig_kb = round(spath.stat().st_size / 1024, 1)
                    with Image.open(spath) as orig_im:
                        orig_rgba = orig_im.convert('RGBA')
                    w, h = orig_rgba.size
                    raw_rects = sheet_frame_rects.get(orig_rel)
                    sc = float((scale_map or {}).get(orig_rel, 1.0) or 1.0)
                    scaled_rects = (
                        [(int(round(fx * sc)), int(round(fy * sc)), max(1, int(round(fw * sc))), max(1, int(round(fh * sc))))
                         for fx, fy, fw, fh in raw_rects]
                        if (raw_rects and sc != 1.0) else raw_rects
                    )
                    entry: dict[str, str] = {'0': orig_rel}
                    mod1_kb = orig_kb

                    for alt_idx in (1, 2, 3):
                        fm = forms_by_idx.get(alt_idx)
                        if not fm or (alt_idx > 1 and extra_bytes >= budget_bytes):
                            continue
                        alt_dir = p1_root / f'f{fid}-m{alt_idx}'
                        alt_dir.mkdir(parents=True, exist_ok=True)
                        alt_dst = alt_dir / spath.name
                        alt_rel = f'images/ml3-p1/f{fid}-m{alt_idx}/{spath.name}'
                        remap_sheet_image(
                            orig_rgba,
                            fm['paletteMode'],
                            base_hair=base_hair,
                            frame_rects=scaled_rects,
                        ).save(alt_dst, format='PNG', compress_level=6)
                        sz = alt_dst.stat().st_size
                        if alt_idx == 1:
                            mod1_kb = round(sz / 1024, 1)
                        extra_bytes += sz
                        alt_count += 1
                        entry[str(alt_idx)] = alt_rel

                    baked_map[orig_rel] = entry
                    sheet_audit.append({
                        'fighter': fighter['label'], 'type': tname, 'kind': kind,
                        'sheet': orig_rel, 'p1_m1': entry.get('1', ''),
                        'size': [w, h], 'orig_kb': orig_kb, 'mod1_kb': mod1_kb,
                    })

        print(
            f"Pre-baked 45x3 per-fighter spritesheets into images/ml3-p1/: "
            f"{alt_count} sheets ({extra_bytes / (1024 * 1024):.1f} MB) — ALL original game sheets kept vanilla!",
            flush=True,
        )

    gogito_intro_stats = _bake_gogito_intro_into_sheets(root, p1_root, scale_map)
    vegito_gogito_intro_stats = _bake_vegito_gogito_intro_into_sheets(root, p1_root, scale_map)
    baked_cutscenes, cutscene_stats = _bake_spotlight_cutscenes(root, p1_root, roster, scale_map)
    gogito_cutscene_stats = _bake_gogito_cutscenes_into_sheets(root, p1_root, baked_cutscenes, scale_map)
    vegito_gogito_cutscene_stats = _bake_vegito_gogito_cutscenes_into_sheets(root, p1_root, baked_cutscenes, scale_map)
    ssj5_gokugt_stats = _bake_ssj5_gokugt_intro_and_cutscenes(root, p1_root, baked_cutscenes, scale_map)

    intro_cutscene_sheets = {
        k: v for k, v in (
            ('f2-m1', gogito_cutscene_stats.get('intro_sheets', [])),
            ('f3-m2', vegito_gogito_cutscene_stats.get('intro_sheets', [])),
            ('f45-m1', ssj5_gokugt_stats.get('intro_sheets', [])),
        ) if v
    }
    print(
        f"Baked native intros: f2-m1={gogito_intro_stats.get('patched_cells', 0)}c, "
        f"f3-m2={vegito_gogito_intro_stats.get('patched_cells', 0)}c, "
        f"f45-m1={ssj5_gokugt_stats.get('intro_cells', 0)}c.",
        flush=True,
    )
    print(
        f"Pre-baked spotlight t267 cutscenes: sheets={cutscene_stats.get('baked_sheets', 0)} "
        f"({cutscene_stats.get('baked_mb', 0.0):.1f} MB), forms={cutscene_stats.get('forms', [])}, "
        f"intro_cuts=f2-m1:{gogito_cutscene_stats.get('patched_cells', 0)}/"
        f"f3-m2:{vegito_gogito_cutscene_stats.get('patched_cells', 0)}/"
        f"f45-m1:{ssj5_gokugt_stats.get('cutscene_cells', 0)}.",
        flush=True,
    )

    roster['bakedSheets'] = baked_map
    roster['bakedCutscenes'] = baked_cutscenes
    roster['introCutsceneSheets'] = intro_cutscene_sheets
    roster['bakedStats'] = {
        'form1_overwritten': 0,
        'original_sheets_untouched': True,
        'alt_sheets': alt_count,
        'alt_mb': round(extra_bytes / (1024 * 1024), 2),
        'default_form': 0,
        'gogito_intro_bake': gogito_intro_stats,
        'vegito_gogito_intro_bake': vegito_gogito_intro_stats,
        'cutscene_bake': cutscene_stats,
        'gogito_cutscene_bake': gogito_cutscene_stats,
        'vegito_gogito_cutscene_bake': vegito_gogito_cutscene_stats,
        'ssj5_gokugt_bake': ssj5_gokugt_stats,
    }
    (root / 'sheet-audit.json').write_text(json.dumps(sheet_audit, indent=2) + '\n', encoding='utf-8')
    (root / 'mod-roster.json').write_text(json.dumps(roster, separators=(',', ':')) + '\n', encoding='utf-8')
    return counts, placed_frames
