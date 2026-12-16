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
        # Unlock interior charcoal hair pixels (lum 15..96) so black-haired fighters (e.g. Kid Goku GT)
        # transform cleanly while pure <=14 ink outlines remain crisp!
        return y_frac <= (0.54 if is_portrait else 1.0) and 14 < lum_byte <= 96 and sat <= 0.38 and r <= g + 16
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


def _detect_gi_bucket_portrait(sp, w: int, h: int, base_hair: str, keep_skin: bool, mode_name: str = '') -> str | None:
    """Find the fighter's dominant outfit hue bucket so outer gi and inner sash/shirt never collapse.
    Returns None when neutral/white/obsidian armor makes up the majority of the body (e.g. Frieza),
    so chromatic dome gems & sashes automatically route to trim_ramp!"""
    counts: dict[str, int] = {'warm': 0, 'cool': 0, 'magenta': 0, 'green': 0}
    total_cloth = 0
    skip_green = (mode_name == 'orange-namek' and base_hair in ('bald', 'horn'))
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
            if lum >= 244 and (mx - mn) <= 16:
                continue
            if keep_skin and _is_skin_rgb(r, g, b):
                continue
            if _is_hair_pixel(r, g, b, lum, mx, mn, base_hair, y_frac, is_portrait=True):
                continue
            hb = _hue_bucket(r, g, b, mx, mn)
            if skip_green and hb == 'green':
                continue
            total_cloth += 1
            if hb in counts:
                counts[hb] += 1
    best_key, best_val = max(counts.items(), key=lambda kv: kv[1])
    total_chrom = sum(counts.values())
    if best_val >= 8 and total_chrom >= max(16, int(total_cloth * 0.42)):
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


def _classify_form_kind(form_name: str, fx: str = '') -> tuple[str, bool]:
    """Derive baked pixel-art silhouette upgrade from form metadata."""
    nm = (form_name or '').lower()
    has_halo = (fx == 'halo')
    if 'ssj5' in nm:
        return 'ssj5', has_halo
    if 'ssj3' in nm or 'ssr3' in nm:
        return 'ssj3', has_halo
    if 'beast' in nm or 'omni' in nm:
        return 'beast', has_halo
    return '', has_halo


def _draw_pixel_poly_outline(px_get, px_set, w: int, h: int, pts: list[tuple[float, float]], fill_fn, ink_rgb=(16, 12, 22), x_min: int = 0, y_min: int = 0, x_max: int | None = None, y_max: int | None = None):
    """Fill a convex/simple polygon ONLY onto transparent pixels (alpha < 16) inside [x_min..x_max, y_min..y_max],
    then stroke a crisp 1px dark sel-out outline around newly added silhouette pixels."""
    if x_max is None:
        x_max = w
    if y_max is None:
        y_max = h
    ys = [p[1] for p in pts]
    xs = [p[0] for p in pts]
    py0 = max(y_min, int(math.floor(min(ys))))
    py1 = min(y_max - 1, int(math.ceil(max(ys))))
    px0 = max(x_min, int(math.floor(min(xs))))
    px1 = min(x_max - 1, int(math.ceil(max(xs))))
    n = len(pts)
    added: list[tuple[int, int]] = []
    if py1 < py0 or px1 < px0 or n < 3:
        return added
    y_span = max(1.0, max(ys) - min(ys))
    for y in range(py0, py1 + 1):
        inter: list[float] = []
        yc = y + 0.5
        for i in range(n):
            ax, ay = pts[i]
            bx, by = pts[(i + 1) % n]
            if (ay <= yc < by) or (by <= yc < ay):
                t = (yc - ay) / (by - ay)
                inter.append(ax + t * (bx - ax))
        if len(inter) < 2:
            continue
        inter.sort()
        t_y = max(0.0, min(1.0, (yc - min(ys)) / y_span))
        for k in range(0, len(inter) - 1, 2):
            sx = max(px0, int(math.floor(inter[k])))
            ex = min(px1, int(math.ceil(inter[k + 1])))
            for x in range(sx, ex + 1):
                if px_get(x, y)[3] < 16:
                    rgb = fill_fn(x, y, t_y)
                    px_set(x, y, (rgb[0], rgb[1], rgb[2], 255))
                    added.append((x, y))
    added_set = set(added)
    for x, y in added:
        edge = False
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            nx, ny = x + dx, y + dy
            if nx < x_min or nx >= x_max or ny < y_min or ny >= y_max:
                edge = True
                break
            if (nx, ny) not in added_set and px_get(nx, ny)[3] < 16:
                edge = True
                break
        if edge:
            px_set(x, y, (ink_rgb[0], ink_rgb[1], ink_rgb[2], 255))
    return added


def _paint_form_silhouette_pil(
    img: Image.Image,
    hair_stops,
    split_r_hair,
    outline_rgb,
    form_name: str,
    fx: str = '',
    bbox: tuple[int, int, int, int] | None = None,
    head_cx: float | None = None,
    head_top: int | None = None,
    is_portrait: bool = False,
) -> Image.Image:
    """Paint crisp DBZ form silhouette extensions (SSJ5 flowing mane, SSJ3 long hair cascade,
    Beast/Omni crown spikes, floating divine Halo) ONLY onto transparent background pixels.
    On battle spritesheets (is_portrait=False), skips mane/spike polygons to avoid boxy frame
    clipping and per-frame silhouette popping; keeps compact floating halos when headroom fits."""
    kind, has_halo = _classify_form_kind(form_name, fx)
    if not is_portrait:
        kind = ''
    if not kind and not has_halo:
        return img
    w, h = img.size
    if bbox is None:
        return img
    bx0, by0, bx1, by1 = bbox
    bw = bx1 - bx0 + 1
    bh = by1 - by0 + 1
    if bw < 10 or bh < 12:
        return img
    cx = float(head_cx) if head_cx is not None else (bx0 + bx1) * 0.5
    top_y = int(head_top) if head_top is not None else by0
    ink = tuple(outline_rgb) if outline_rgb else (18, 12, 24)
    x_min, y_min, x_max, y_max = 0, 0, w, h
    px = img.load()
    orig_alpha = img.split()[3].load()

    def _px_get_orig(x, y):
        return (0, 0, 0, orig_alpha[x, y])

    def _px_set(x, y, val):
        px[x, y] = val

    def _hair_col(x, y, t_y):
        lum = int(max(0, min(255, round(235 - t_y * 125))))
        stops = split_r_hair if (split_r_hair and x >= cx) else hair_stops
        return _sample_ramp(stops, lum)

    # Spikes scale naturally with head/body height (portraits only; sprites stay clip-free!)
    sc = max(0.55, min(1.55, bh / 50.0))
    if kind == 'ssj5':
        left_mane = [
            (cx - 2 * sc, top_y + 3 * sc),
            (cx - 11 * sc, top_y - 3 * sc),
            (cx - 16 * sc, top_y + 8 * sc),
            (cx - 12 * sc, top_y + 12 * sc),
            (cx - 17 * sc, top_y + 22 * sc),
            (cx - 11 * sc, top_y + 28 * sc),
            (cx - 14 * sc, top_y + 35 * sc),
            (cx - 5 * sc, top_y + 30 * sc),
            (cx - 2 * sc, top_y + 16 * sc),
        ]
        right_mane = [(2 * cx - x, y) for x, y in reversed(left_mane)]
        _draw_pixel_poly_outline(_px_get_orig, _px_set, w, h, left_mane, _hair_col, ink, x_min, y_min, x_max, y_max)
        _draw_pixel_poly_outline(_px_get_orig, _px_set, w, h, right_mane, _hair_col, ink, x_min, y_min, x_max, y_max)
        crown_l = [
            (cx - 2 * sc, top_y + 5 * sc),
            (cx - 9 * sc, top_y - 6 * sc),
            (cx - 1 * sc, top_y + 1 * sc),
        ]
        crown_r = [
            (cx + 2 * sc, top_y + 5 * sc),
            (cx + 9 * sc, top_y - 6 * sc),
            (cx + 1 * sc, top_y + 1 * sc),
        ]
        _draw_pixel_poly_outline(_px_get_orig, _px_set, w, h, crown_l, _hair_col, ink, x_min, y_min, x_max, y_max)
        _draw_pixel_poly_outline(_px_get_orig, _px_set, w, h, crown_r, _hair_col, ink, x_min, y_min, x_max, y_max)
    elif kind == 'ssj3':
        mane = [
            (cx - 8 * sc, top_y + 4 * sc),
            (cx + 8 * sc, top_y + 4 * sc),
            (cx + 14 * sc, top_y + 18 * sc),
            (cx + 11 * sc, top_y + 24 * sc),
            (cx + 15 * sc, top_y + 38 * sc),
            (cx + 8 * sc, top_y + 36 * sc),
            (cx + 5 * sc, top_y + 43 * sc),
            (cx, top_y + 38 * sc),
            (cx - 5 * sc, top_y + 43 * sc),
            (cx - 8 * sc, top_y + 36 * sc),
            (cx - 15 * sc, top_y + 38 * sc),
            (cx - 11 * sc, top_y + 24 * sc),
            (cx - 14 * sc, top_y + 18 * sc),
        ]
        _draw_pixel_poly_outline(_px_get_orig, _px_set, w, h, mane, _hair_col, ink, x_min, y_min, x_max, y_max)
    elif kind == 'beast':
        for dx, tip_dx, tip_h in ((-7, -12, 8), (-2, -4, 11), (3, 5, 11), (8, 13, 8)):
            spike = [
                (cx + (dx - 3) * sc, top_y + 4 * sc),
                (cx + tip_dx * sc, max(y_min, top_y - tip_h * sc)),
                (cx + (dx + 3) * sc, top_y + 4 * sc),
            ]
            _draw_pixel_poly_outline(_px_get_orig, _px_set, w, h, spike, _hair_col, ink, x_min, y_min, x_max, y_max)

    if has_halo:
        halo_sc = max(0.55, min(1.35, bh / 50.0))
        rx = max(5, min(11, int(round(7.5 * halo_sc))))
        ry = max(2, min(4, int(round(2.4 * halo_sc))))
        halo_y = top_y - (5 if is_portrait else 4)
        if is_portrait:
            halo_y = max(y_min + 2, halo_y)
        can_draw_halo = is_portrait or (
            halo_y - ry >= y_min + 1
            and halo_y + ry < y_max - 1
            and cx - rx >= x_min + 1
            and cx + rx < x_max - 1
        )
        if can_draw_halo:
            halo_gold = (255, 224, 92, 255)
            halo_core = (255, 252, 210, 255)
            for deg in range(0, 360, 8):
                rad = math.radians(deg)
                hx = int(round(cx + math.cos(rad) * rx))
                hy = int(round(halo_y + math.sin(rad) * ry))
                if x_min <= hx < x_max and y_min <= hy < y_max and orig_alpha[hx, hy] < 16:
                    px[hx, hy] = halo_core if (deg % 48 == 0 or math.sin(rad) < 0) else halo_gold
    return img


def remap_portrait_pixels(
    tile: Image.Image,
    mode_name: str,
    base_hair: str = 'black',
    form_name: str = '',
    fx: str = '',
) -> Image.Image:
    """Full 4-zone source modder (HAIR / GI-OUTFIT / TRIM-ARMOR / SKIN / EYE-GLOW / SEL-OUT INK)
    plus baked pixel-art form silhouettes (SSJ5 mane, SSJ3 long hair, Beast/Omni spikes, Halo).
    Unlocks all bald/alien fighters (Frieza, Cooler, Piccolo, Cell, Jiren, Beerus, Buu, Hit, etc.)
    while preserving natural peach human skin, crisp white sclera, and razor-sharp dark ink."""
    pal = PALETTE_MODES[mode_name]
    gi_stops = pal.get('gi') or [pal['dark'], pal['mid'], pal['lit']]
    hair_stops = pal.get('hair') or [pal['dark'], pal['lit'], pal.get('rim', pal['lit'])]
    trim_stops = pal.get('trim_ramp') or [pal['dark'], pal['trim'], pal['lit']]
    hair_glow = tuple(pal.get('hair_glow') or pal['rim'])
    eye_glow = tuple(pal.get('eye_glow') or pal['rim'])
    outline = tuple(pal['outline'])
    keep_skin = bool(pal.get('keep_skin', True))
    is_orange_namek = (mode_name == 'orange-namek')
    split_r = pal.get('split_right')
    split_r_hair = (split_r.get('hair') if isinstance(split_r, dict) else None) or (
        [pal['dark'], split_r['mid'], split_r['lit']] if split_r else None
    )

    w, h = tile.size
    src = tile.convert('RGBA')
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    sp = src.load()
    op = out.load()

    gi_bucket = _detect_gi_bucket_portrait(sp, w, h, base_hair, keep_skin, mode_name=mode_name)

    # Track tight opaque bounds & hair crown for baked form silhouette extensions
    bx0, by0, bx1, by1 = w, h, -1, -1
    hair_xs: list[int] = []
    hair_top = h
    # First pass: locate sclera pixels so dark pupils adjacent to eye-whites glow cleanly.
    sclera_mask = [[False] * w for _ in range(h)]
    skin_mask = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            r, g, b, a = sp[x, y]
            if a < 16:
                continue
            if x < bx0: bx0 = x
            if x > bx1: bx1 = x
            if y < by0: by0 = y
            if y > by1: by1 = y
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

            # 1) Preserve bright sclera / teeth / specular flashes (tighter outside face so white armor transforms!)
            in_face = (0.28 <= y_frac <= 0.62 and 0.18 <= x / max(1, w) <= 0.82)
            if (in_face and lum_byte >= 232 and (mx - mn) <= 30) or (lum_byte >= 244 and (mx - mn) <= 16):
                op[x, y] = (r, g, b, a)
                continue
            # 2) Glowing anime iris accent (inside sclera aperture only; supports heterochromia split_right!)
            if _is_eye_iris(x, y, lum_byte):
                eg = tuple(split_r['eye_glow']) if (split_r and split_r.get('eye_glow') and x >= split_cx) else eye_glow
                op[x, y] = (*_lerp_rgb(eg, (255, 255, 255), 0.16), a)
                continue
            # 3) Keep crisp dark ink outlines & natural human peach skin untouched!
            if _is_ink_outline(r, g, b, lum_byte, mx, mn):
                op[x, y] = (r, g, b, a)
                continue
            if keep_skin and _is_skin_rgb(r, g, b):
                op[x, y] = (r, g, b, a)
                continue

            if _is_hair_pixel(r, g, b, lum_byte, mx, mn, base_hair, y_frac, is_portrait=True):
                hair_xs.append(x)
                if y < hair_top:
                    hair_top = y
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
                    rgb = _lerp_rgb(rgb, hair_glow, 0.44)
                elif y > 1 and sp[x, y - 2][3] < 100 and h_lum >= 150:
                    rgb = _lerp_rgb(rgb, (255, 255, 255), 0.22)
                op[x, y] = (max(0, min(255, rgb[0])), max(0, min(255, rgb[1])), max(0, min(255, rgb[2])), a)
            else:
                # 4) Full 4-zone outfit / gi / armor / carapace / trim remapping!
                hb = _hue_bucket(r, g, b, mx, mn)
                if is_orange_namek and base_hair in ('bald', 'horn') and hb == 'green':
                    # Canon Orange Piccolo: green Namekian body -> blazing orange carapace!
                    g_lum = min(255, int(lum_byte * 1.18 + 16))
                    rgb = _sample_ramp(hair_stops, g_lum)
                elif gi_bucket is not None and hb != 'neutral' and hb != gi_bucket:
                    # Secondary outfit hue (sash, shoulder pads, undershirt, bio-gems, collar, belt)
                    t_lum = min(255, int(lum_byte * 1.14 + 14))
                    rgb = _sample_ramp(trim_stops, t_lum)
                elif gi_bucket is None and hb in ('warm', 'magenta', 'green', 'cool') and ((mx - mn) / max(1, mx)) >= 0.34:
                    # Bald/neutral armor fighters (e.g. Frieza's purple bio-gems, Jiren's crimson gloves)
                    t_lum = min(255, int(lum_byte * 1.14 + 14))
                    rgb = _sample_ramp(trim_stops, t_lum)
                else:
                    # Primary outfit / gi / vest / armor / carapace
                    g_lum = min(255, int(lum_byte * 1.18 + 8))
                    rgb = _sample_ramp(gi_stops, g_lum)
                op[x, y] = (max(0, min(255, rgb[0])), max(0, min(255, rgb[1])), max(0, min(255, rgb[2])), a)

    if bx1 >= bx0 and by1 >= by0 and (form_name or fx):
        hcx = (sum(hair_xs) / len(hair_xs)) if hair_xs else (bx0 + bx1) * 0.5
        htop = hair_top if hair_xs else by0
        _paint_form_silhouette_pil(
            out, hair_stops, split_r_hair, outline, form_name, fx,
            bbox=(bx0, by0, bx1, by1), head_cx=hcx, head_top=htop, is_portrait=True,
        )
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

    # Keep the fighter's original body pixels 100% crisp & untinted (aura rings stay behind!)
    fg = portrait.convert('RGBA')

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
    remapped = remap_portrait_pixels(
        base,
        form['paletteMode'],
        base_hair=base_hair,
        form_name=form.get('name', ''),
        fx=form.get('fx', ''),
    )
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
    form_name: str = '',
    fx: str = '',
) -> Image.Image:
    """Full 4-zone source modder (HAIR / GI-OUTFIT / TRIM-ARMOR / SKIN / EYE-GLOW / SEL-OUT INK)
    plus baked pixel-art form silhouettes (SSJ5 mane, SSJ3 long hair, Beast/Omni spikes, Halo)
    for Construct 2 fighter spritesheets.
    Unlocks ALL 45 fighters including the 15 bald/alien fighters (Frieza, Cooler, Piccolo, Cell,
    Jiren, Beerus, Buu, Hit, Janemba, Moro, Tien, Krillin, Nappa, Ginyu) while keeping warm human
    peach skin, bright sclera, and razor-sharp dark 1px ink outlines crisp."""
    pal = PALETTE_MODES[mode_name]
    hair_stops = pal.get('hair') or [pal['dark'], pal['lit'], pal.get('rim', pal['lit'])]
    gi_stops = pal.get('gi') or [pal['dark'], pal['mid'], pal['lit']]
    trim_stops = pal.get('trim_ramp') or [pal['dark'], pal['trim'], pal['lit']]
    hair_glow = tuple(pal.get('hair_glow') or pal['rim'])
    eye_glow = tuple(pal.get('eye_glow') or pal['rim'])
    outline = tuple(pal.get('outline') or (18, 12, 24))
    is_orange_namek = (mode_name == 'orange-namek')
    has_hair = bool(base_hair and base_hair not in ('bald', 'horn'))
    split_r = pal.get('split_right')
    split_r_hair = (split_r.get('hair') if isinstance(split_r, dict) else None) or (
        [pal['dark'], split_r['mid'], split_r['lit']] if split_r else None
    )
    split_r_eye = tuple(split_r['eye_glow']) if (isinstance(split_r, dict) and split_r.get('eye_glow')) else eye_glow
    form_kind, has_halo = _classify_form_kind(form_name, fx)

    rgba = sheet.convert('RGBA')
    W_sh, H_sh = rgba.size
    use_rects = list(frame_rects) if frame_rects else [(0, 0, W_sh, H_sh)]
    try:
        import numpy as np
    except ImportError:
        out = rgba.copy()
        sp = rgba.load()
        op = out.load()
        for fx_r, fy_r, fw_r, fh_r in use_rects:
            x0, y0 = max(0, int(fx_r)), max(0, int(fy_r))
            x1, y1 = min(W_sh, int(fx_r + fw_r)), min(H_sh, int(fy_r + fh_r))
            if x1 - x0 < 8 or y1 - y0 < 8:
                continue
            bx0, by0, bx1, by1 = x1, y1, -1, -1
            for yy in range(y0, y1):
                for xx in range(x0, x1):
                    if sp[xx, yy][3] >= 16:
                        if xx < bx0: bx0 = xx
                        if xx > bx1: bx1 = xx
                        if yy < by0: by0 = yy
                        if yy > by1: by1 = yy
            if bx1 < bx0 or by1 < by0:
                continue
            bh = by1 - by0 + 1
            scan_y1 = min(by1 + 1, by0 + max(8, int(round(bh * 0.44))))
            fminx, fmaxx, fmaxy, scnt = bx1, -1, -1, 0
            for yy in range(by0, scan_y1):
                rskin, rminx, rmaxx = 0, bx1, -1
                for xx in range(bx0, bx1 + 1):
                    rr, gg, bb, aa = sp[xx, yy]
                    if aa >= 16 and _is_skin_rgb(rr, gg, bb):
                        rskin += 1
                        if xx < rminx: rminx = xx
                        if xx > rmaxx: rmaxx = xx
                if rskin >= 2:
                    scnt += rskin
                    if rminx < fminx: fminx = rminx
                    if rmaxx > fmaxx: fmaxx = rmaxx
                    fmaxy = yy
                elif scnt >= 8 and yy - fmaxy >= 2:
                    break
            cut_y = min(by0 + int(round(bh * 0.42)), fmaxy + 1) if scnt >= 8 else (by0 + int(round(bh * 0.30)))
            fcx = (fminx + fmaxx) * 0.5 if scnt >= 8 else (bx0 + bx1) * 0.5
            hspan = max(12, int(round((fmaxx - fminx + 1) * 2.1))) if scnt >= 8 else max(12, int(round((bx1 - bx0 + 1) * 0.6)))
            hx0, hx1 = max(bx0, int(fcx - hspan)), min(bx1, int(fcx + hspan))
            hair_set = set()
            hxs = []
            if has_hair:
                for yy in range(by0, min(y1, cut_y)):
                    yf = (yy - by0) / max(1, bh)
                    for xx in range(hx0, hx1 + 1):
                        rr, gg, bb, aa = sp[xx, yy]
                        if aa < 16: continue
                        mx0, mn0 = max(rr, gg, bb), min(rr, gg, bb)
                        lum0 = (rr * 77 + gg * 150 + bb * 29) >> 8
                        if (lum0 >= 232 and (mx0 - mn0) <= 30) or _is_ink_outline(rr, gg, bb, lum0, mx0, mn0) or _is_skin_rgb(rr, gg, bb):
                            continue
                        if _is_hair_pixel(rr, gg, bb, lum0, mx0, mn0, base_hair, yf, False):
                            hair_set.add((xx, yy))
                            hxs.append(xx)
            split_mid = (sorted(hxs)[len(hxs) // 2] if len(hxs) >= 4 else fcx)
            for xx, yy in hair_set:
                rr, gg, bb, aa = sp[xx, yy]
                lum0 = (rr * 77 + gg * 150 + bb * 29) >> 8
                h_lum = _hair_luminance_boost(lum0, base_hair)
                rgb = _sample_ramp(hair_stops, h_lum)
                if split_r_hair:
                    scx = split_mid + math.sin((yy - by0) * 0.25) * 1.6 - ((yy - by0) - bh * 0.16) * 0.06
                    dx = xx - scx
                    if dx >= 1.1:
                        rgb = _sample_ramp(split_r_hair, h_lum)
                    elif dx > -1.1:
                        rgb = _lerp_rgb(rgb, _sample_ramp(split_r_hair, h_lum), (dx + 1.1) / 2.2)
                op[xx, yy] = (*rgb, aa)
            # Dominant outfit bucket across body
            counts = {'warm': 0, 'cool': 0, 'magenta': 0, 'green': 0}
            tot_cloth = 0
            for yy in range(by0, by1 + 1):
                for xx in range(bx0, bx1 + 1):
                    if (xx, yy) in hair_set: continue
                    rr, gg, bb, aa = sp[xx, yy]
                    if aa < 16: continue
                    mx0, mn0 = max(rr, gg, bb), min(rr, gg, bb)
                    lum0 = (rr * 77 + gg * 150 + bb * 29) >> 8
                    if (lum0 >= 244 and (mx0 - mn0) <= 16) or _is_ink_outline(rr, gg, bb, lum0, mx0, mn0) or _is_skin_rgb(rr, gg, bb):
                        continue
                    hb = _hue_bucket(rr, gg, bb, mx0, mn0)
                    if is_orange_namek and not has_hair and hb == 'green':
                        continue
                    tot_cloth += 1
                    if hb in counts: counts[hb] += 1
            best_k, best_v = max(counts.items(), key=lambda kv: kv[1])
            gi_b = best_k if (best_v >= 6 and sum(counts.values()) >= max(12, int(tot_cloth * 0.42))) else None
            for yy in range(by0, by1 + 1):
                for xx in range(bx0, bx1 + 1):
                    if (xx, yy) in hair_set: continue
                    rr, gg, bb, aa = sp[xx, yy]
                    if aa < 16: continue
                    mx0, mn0 = max(rr, gg, bb), min(rr, gg, bb)
                    lum0 = (rr * 77 + gg * 150 + bb * 29) >> 8
                    if (lum0 >= 244 and (mx0 - mn0) <= 16) or _is_ink_outline(rr, gg, bb, lum0, mx0, mn0) or _is_skin_rgb(rr, gg, bb):
                        continue
                    hb = _hue_bucket(rr, gg, bb, mx0, mn0)
                    if is_orange_namek and not has_hair and hb == 'green':
                        rgb = _sample_ramp(hair_stops, min(255, int(lum0 * 1.18 + 16)))
                    elif (gi_b is not None and hb != 'neutral' and hb != gi_b) or (gi_b is None and hb != 'neutral' and (mx0 - mn0) / max(1, mx0) >= 0.34):
                        rgb = _sample_ramp(trim_stops, min(255, int(lum0 * 1.14 + 14)))
                    else:
                        rgb = _sample_ramp(gi_stops, min(255, int(lum0 * 1.18 + 8)))
                    op[xx, yy] = (*rgb, aa)
            if form_kind or has_halo:
                crop = out.crop((x0, y0, x1, y1))
                _paint_form_silhouette_pil(
                    crop, hair_stops, split_r_hair, outline, form_name, fx,
                    bbox=(bx0 - x0, by0 - y0, bx1 - x0, by1 - y0),
                    head_cx=(split_mid - x0), head_top=(by0 - y0), is_portrait=False,
                )
                out.paste(crop, (x0, y0))
        return out

    arr = np.array(rgba, dtype=np.uint8, copy=True)
    out = arr.copy()
    hair_lut = _build_ramp_lut_np(np, hair_stops)
    gi_lut = _build_ramp_lut_np(np, gi_stops)
    trim_lut = _build_ramp_lut_np(np, trim_stops)
    right_lut = _build_ramp_lut_np(np, split_r_hair) if split_r_hair is not None else None
    done_mask = np.zeros((H_sh, W_sh), dtype=bool)
    hair_done_mask = np.zeros((H_sh, W_sh), dtype=bool)

    for fx_r, fy_r, fw_r, fh_r in use_rects:
        if fw_r < 8 or fh_r < 8:
            continue
        x0, y0 = max(0, int(fx_r)), max(0, int(fy_r))
        x1, y1 = min(W_sh, int(fx_r + fw_r)), min(H_sh, int(fy_r + fh_r))
        if x1 - x0 < 8 or y1 - y0 < 8:
            continue
        sub_a = arr[y0:y1, x0:x1, 3]
        ys, xs = np.nonzero(sub_a >= 16)
        if xs.size == 0:
            continue
        bx0, bx1 = x0 + int(xs.min()), x0 + int(xs.max())
        by0, by1 = y0 + int(ys.min()), y0 + int(ys.max())
        bh = by1 - by0 + 1
        bw = bx1 - bx0 + 1
        if bh < 8 or bw < 8:
            continue

        # Locate the real HEAD face skin cluster (ignoring small raised fists/hands above the head
        # during uppercuts, Kamehameha holds, jumps, and flying kicks!).
        scan_y1 = min(by1 + 1, by0 + max(10, int(round(bh * 0.48))))
        sub_rgb = arr[by0:scan_y1, bx0:bx1 + 1]
        sr = sub_rgb[..., 0].astype(np.int16)
        sg = sub_rgb[..., 1].astype(np.int16)
        sb = sub_rgb[..., 2].astype(np.int16)
        sa = sub_rgb[..., 3]
        sk_mask = (
            (sa >= 16) & (sb >= 58) & (sg >= 68) & (sr > sg) & (sg > sb)
            & (sr >= 100) & ((sr - sb) >= 24) & ((sr - sb) <= 128)
            & ((sr - sg) >= 8) & ((sr - sg) <= 92) & ((sg - sb) <= 78)
        )
        row_counts = np.count_nonzero(sk_mask, axis=1)
        clusters = []
        cur = None
        for ry in range(row_counts.size):
            if row_counts[ry] >= 2:
                rxs = np.nonzero(sk_mask[ry])[0]
                lx0 = bx0 + int(rxs[0])
                lx1 = bx0 + int(rxs[-1])
                abs_y = by0 + ry
                if cur is None or abs_y - cur['maxy'] > 2:
                    if cur is not None:
                        clusters.append(cur)
                    cur = {'minx': lx0, 'maxx': lx1, 'miny': abs_y, 'maxy': abs_y, 'cnt': int(row_counts[ry]), 'max_row': int(row_counts[ry])}
                else:
                    cur['minx'] = min(cur['minx'], lx0)
                    cur['maxx'] = max(cur['maxx'], lx1)
                    cur['maxy'] = abs_y
                    cur['cnt'] += int(row_counts[ry])
                    cur['max_row'] = max(cur['max_row'], int(row_counts[ry]))
        if cur is not None:
            clusters.append(cur)

        # Prefer the uppermost REAL face cluster (cnt >= 10 & row width >= 3) over a tiny raised fist!
        best = next((c for c in clusters if c['cnt'] >= 10 and c['max_row'] >= 3), None)
        if best is None:
            best = next((c for c in clusters if c['cnt'] >= 8), None)

        if best is not None:
            fminx, fmaxx, fminy, fmaxy, scnt = best['minx'], best['maxx'], best['miny'], best['maxy'], best['cnt']
            cut_y = min(by0 + int(round(bh * 0.46)), fmaxy + 2)
            fcx = (fminx + fmaxx) * 0.5
            hspan = max(14, int(round((fmaxx - fminx + 1) * 2.4)))
        else:
            fminx, fmaxx, fminy, fmaxy, scnt = bx1, -1, by1, -1, 0
            cut_y = by0 + int(round(bh * 0.34))
            fcx = (bx0 + bx1) * 0.5
            hspan = max(14, int(round(bw * 0.65)))
        hx0 = max(bx0, int(fcx - hspan))
        hx1 = min(bx1, int(fcx + hspan))
        cy_end = min(y1, max(by0 + 1, cut_y))
        head_top_y = by0
        head_center_x = fcx

        # Step A: Head hair (for haired fighters — preserves 1px outer black ink & skin!)
        if has_hair:
            head = arr[by0:cy_end, hx0:hx1 + 1]
            r = head[..., 0].astype(np.int16)
            g = head[..., 1].astype(np.int16)
            b = head[..., 2].astype(np.int16)
            a = head[..., 3]
            vis = (a >= 16) & (~done_mask[by0:cy_end, hx0:hx1 + 1])
            mx = np.maximum(np.maximum(r, g), b)
            mn = np.minimum(np.minimum(r, g), b)
            lum = ((r * 77 + g * 150 + b * 29) >> 8).astype(np.uint8)
            sat = np.where(mx > 0, (mx - mn) / np.maximum(1, mx), 0.0)
            is_eye_white = vis & (lum >= 232) & ((mx - mn) <= 30)
            is_ol = vis & (~is_eye_white) & ((lum <= 24) | ((mx <= 34) & ((mx - mn) <= 12)))
            if base_hair == 'black':
                a_pad = np.pad(a >= 16, 1, mode='constant', constant_values=False)
                is_edge = ~(a_pad[:-2, 1:-1] & a_pad[2:, 1:-1] & a_pad[1:-1, :-2] & a_pad[1:-1, 2:])
                is_hair_interior = vis & (~is_eye_white) & (~is_edge) & (lum <= 104) & (sat <= 0.45) & (r <= g + 16)
                is_ol_eff = is_ol & (~is_hair_interior)
            else:
                is_ol_eff = is_ol
            is_skin = (
                vis & (~is_ol_eff) & (~is_eye_white)
                & (b >= 58) & (g >= 68) & (r > g) & (g > b)
                & (mx >= 100) & ((mx - mn) >= 20)
                & ((r - b) >= 24) & ((r - b) <= 128)
                & ((r - g) >= 8) & ((r - g) <= 92)
                & ((g - b) <= 78)
            )
            cand = vis & (~is_ol_eff) & (~is_eye_white) & (~is_skin)
            if base_hair == 'gold':
                is_hair = cand & (r >= 130) & (g >= 100) & (b <= g * 0.80) & ((r - b) >= 38) & (sat >= 0.30)
            elif base_hair == 'blue':
                is_hair = cand & (b >= 105) & (b >= r + 18) & (g >= r + 6) & (sat >= 0.26)
            elif base_hair == 'pink':
                is_hair = cand & (r >= 118) & (b >= 84) & (g <= np.minimum(r, b) * 0.88) & (sat >= 0.24)
            elif base_hair == 'green':
                is_hair = cand & (g >= 104) & (g >= r + 10) & (g >= b + 12) & (sat >= 0.26)
            elif base_hair == 'purple':
                is_hair = cand & (r >= 68) & (b >= 95) & (g <= np.minimum(r, b) * 0.84) & (sat >= 0.26)
            elif base_hair == 'red':
                is_hair = cand & (r >= 118) & ((r - g) >= 35) & ((r - b) >= 32) & (sat >= 0.30)
            elif base_hair in ('silver', 'white'):
                is_hair = cand & (sat <= 0.26) & (lum >= 108) & (lum < 232)
            elif base_hair == 'black':
                is_hair = cand & (~is_edge) & (lum <= 104) & (sat <= 0.45) & (r <= g + 16)
            else:
                is_hair = np.zeros_like(vis)

            if np.any(is_hair):
                if base_hair == 'black':
                    h_lum = np.minimum(255, np.rint(lum.astype(np.float32) * 1.95 + 108)).astype(np.uint8)
                elif base_hair in ('silver', 'white'):
                    h_lum = np.clip(np.rint((lum.astype(np.float32) - 90) * 1.45 + 75), 0, 255).astype(np.uint8)
                else:
                    h_lum = np.minimum(255, np.rint(lum.astype(np.float32) * 1.12 + 12)).astype(np.uint8)
                head_out = out[by0:cy_end, hx0:hx1 + 1]
                head_out[is_hair, :3] = hair_lut[h_lum[is_hair]]
                yy, xx = np.nonzero(is_hair)
                head_top_y = by0 + int(yy.min())
                cx_local = float(np.median(xx)) if xx.size >= 4 else (hx1 - hx0) * 0.5
                head_center_x = hx0 + cx_local
                if right_lut is not None:
                    split_line = cx_local + np.sin(yy * 0.25) * 1.6 - (yy - bh * 0.16) * 0.06
                    dx = xx - split_line
                    right_sel = dx >= 1.1
                    blend_sel = (dx > -1.1) & (dx < 1.1)
                    if np.any(right_sel):
                        ry, rx = yy[right_sel], xx[right_sel]
                        head_out[ry, rx, :3] = right_lut[h_lum[ry, rx]]
                    if np.any(blend_sel):
                        by_i, bx_i = yy[blend_sel], xx[blend_sel]
                        t = ((dx[blend_sel] + 1.1) / 2.2)[:, None]
                        lrgb = head_out[by_i, bx_i, :3].astype(np.float32)
                        rrgb = right_lut[h_lum[by_i, bx_i]].astype(np.float32)
                        head_out[by_i, bx_i, :3] = np.clip(np.rint(lrgb * (1.0 - t) + rrgb * t), 0, 255).astype(np.uint8)
                # Subtle crisp top-crown rim specular highlight on top edge of hair spikes
                a_top = np.pad(a >= 16, ((1, 0), (0, 0)), mode='constant', constant_values=False)[:-1, :]
                top_rim = is_hair & (~a_top)
                if np.any(top_rim):
                    hg_arr = np.array(hair_glow, dtype=np.float32)
                    head_out[top_rim, :3] = np.clip(
                        np.rint(head_out[top_rim, :3].astype(np.float32) * 0.62 + hg_arr * 0.38), 0, 255
                    ).astype(np.uint8)
                done_mask[by0:cy_end, hx0:hx1 + 1] |= is_hair
                hair_done_mask[by0:cy_end, hx0:hx1 + 1] |= is_hair

        # Step B: Recolor eye irises strictly inside face aperture (works for BOTH haired AND bald fighters!)
        eye_box_y0, eye_box_y1 = (max(by0, fminy), min(y1, fmaxy + 1)) if (scnt >= 8 and fmaxy > fminy) else (by0, min(y1, by0 + max(8, int(round(bh * 0.36)))))
        eye_box_x0, eye_box_x1 = (max(x0, fminx), min(x1, fmaxx + 1)) if (scnt >= 8 and fmaxx >= fminx) else (hx0, hx1 + 1)
        if eye_box_y1 - eye_box_y0 >= 3 and eye_box_x1 - eye_box_x0 >= 3:
            e_sub = arr[eye_box_y0:eye_box_y1, eye_box_x0:eye_box_x1]
            er, eg_c, eb, ea = e_sub[..., 0].astype(np.int16), e_sub[..., 1].astype(np.int16), e_sub[..., 2].astype(np.int16), e_sub[..., 3]
            emx = np.maximum(np.maximum(er, eg_c), eb)
            emn = np.minimum(np.minimum(er, eg_c), eb)
            elum = (er * 77 + eg_c * 150 + eb * 29) >> 8
            scl = (ea >= 16) & (elum >= 224) & ((emx - emn) <= 34)
            if int(np.count_nonzero(scl)) >= 2:
                done_mask[eye_box_y0:eye_box_y1, eye_box_x0:eye_box_x1] |= scl
                sk_e = (
                    (ea >= 16) & (eb >= 58) & (eg_c >= 68) & (er > eg_c) & (eg_c > eb)
                    & (emx >= 100) & ((emx - emn) >= 20)
                )
                scl_pad = np.pad(scl, 1, mode='constant', constant_values=False)
                scl_nbr = (
                    scl_pad[:-2, :-2].astype(np.uint8) + scl_pad[:-2, 1:-1].astype(np.uint8) + scl_pad[:-2, 2:].astype(np.uint8)
                    + scl_pad[1:-1, :-2].astype(np.uint8) + scl_pad[1:-1, 2:].astype(np.uint8)
                    + scl_pad[2:, :-2].astype(np.uint8) + scl_pad[2:, 1:-1].astype(np.uint8) + scl_pad[2:, 2:].astype(np.uint8)
                )
                sk_pad = np.pad(sk_e, ((0, 0), (1, 1)), mode='constant', constant_values=False)
                skin_lr = sk_pad[:, :-2] | sk_pad[:, 2:]
                iris = (ea >= 16) & (elum <= 125) & (scl_nbr >= 2) & (~skin_lr)
                if np.any(iris):
                    ey_i, ex_i = np.nonzero(iris)
                    e_out = out[eye_box_y0:eye_box_y1, eye_box_x0:eye_box_x1]
                    e_mid = ((fminx + fmaxx) * 0.5 - eye_box_x0) if (scnt >= 8) else (eye_box_x1 - eye_box_x0) * 0.5
                    col_l = np.array(_lerp_rgb(eye_glow, (255, 255, 255), 0.16), dtype=np.uint8)
                    col_r = np.array(_lerp_rgb(split_r_eye, (255, 255, 255), 0.16), dtype=np.uint8)
                    right_iris = ex_i >= e_mid
                    e_out[ey_i[~right_iris], ex_i[~right_iris], :3] = col_l
                    e_out[ey_i[right_iris], ex_i[right_iris], :3] = col_r
                    done_mask[eye_box_y0:eye_box_y1, eye_box_x0:eye_box_x1] |= iris

        # Step C: Full 4-zone Outfit / Gi / Armor / Carapace / Trim remapping across ENTIRE pose!
        # Preserves 100% of crisp dark ink outlines, warm human peach skin, sclera, hair, and glowing eyes.
        body = arr[by0:by1 + 1, bx0:bx1 + 1]
        br = body[..., 0].astype(np.int16)
        bg = body[..., 1].astype(np.int16)
        bb = body[..., 2].astype(np.int16)
        ba = body[..., 3]
        b_done = done_mask[by0:by1 + 1, bx0:bx1 + 1]
        b_vis = (ba >= 16) & (~b_done)
        b_mx = np.maximum(np.maximum(br, bg), bb)
        b_mn = np.minimum(np.minimum(br, bg), bb)
        b_lum = ((br * 77 + bg * 150 + bb * 29) >> 8).astype(np.uint8)
        b_sat = np.where(b_mx > 0, (b_mx - b_mn) / np.maximum(1, b_mx), 0.0)
        b_white = b_vis & (b_lum >= 244) & ((b_mx - b_mn) <= 16)
        b_ink = b_vis & (~b_white) & ((b_lum <= 24) | ((b_mx <= 34) & ((b_mx - b_mn) <= 12)))
        b_skin = (
            b_vis & (~b_ink) & (~b_white)
            & (bb >= 58) & (bg >= 68) & (br > bg) & (bg > bb)
            & (b_mx >= 100) & ((b_mx - b_mn) >= 20)
            & ((br - bb) >= 24) & ((br - bb) <= 128)
            & ((br - bg) >= 8) & ((br - bg) <= 92)
            & ((bg - bb) <= 78)
        )
        b_cloth = b_vis & (~b_white) & (~b_ink) & (~b_skin)
        if np.any(b_cloth):
            # Classify chromatic cloth hue buckets to separate primary GI vs secondary TRIM/SASH/PADS/GEMS!
            chrom = b_cloth & (b_sat >= 0.30) & (b_mx >= 45)
            h_warm = chrom & ((br - bb) > 36) & (br >= bg - 12) & (br > 86)
            h_cool = chrom & (~h_warm) & ((bb - br) >= 20) & (bb > 48) & (bg <= bb + 18)
            h_mag = chrom & (~h_warm) & (~h_cool) & (br > 96) & (bb > 86) & (bg < np.minimum(br, bb) * 0.85)
            h_green = chrom & (~h_warm) & (~h_cool) & (~h_mag) & (bg > br + 18) & (bg > bb + 12) & (bg > 84)
            # Canon Orange Piccolo: exclude green Namekian body before picking dominant cloth bucket!
            orange_mask = (h_green & b_cloth) if (is_orange_namek and not has_hair) else np.zeros_like(b_cloth)
            eff_cloth = b_cloth & (~orange_mask)
            cnts = {
                'warm': int(np.count_nonzero(h_warm & eff_cloth)),
                'cool': int(np.count_nonzero(h_cool & eff_cloth)),
                'magenta': int(np.count_nonzero(h_mag & eff_cloth)),
                'green': int(np.count_nonzero(h_green & eff_cloth)),
            }
            tot_cloth = int(np.count_nonzero(eff_cloth))
            tot_chrom = sum(cnts.values())
            best_k, best_v = max(cnts.items(), key=lambda kv: kv[1])
            gi_b = best_k if (best_v >= 6 and tot_chrom >= max(12, int(tot_cloth * 0.42))) else None
            bucket_masks = {'warm': h_warm, 'cool': h_cool, 'magenta': h_mag, 'green': h_green}

            body_out = out[by0:by1 + 1, bx0:bx1 + 1]
            if gi_b is not None:
                is_trim = chrom & (~bucket_masks[gi_b]) & (~orange_mask)
            else:
                is_trim = chrom & (b_sat >= 0.34) & (~orange_mask)
            is_gi = b_cloth & (~is_trim) & (~orange_mask)

            if np.any(is_gi):
                g_lum = np.minimum(255, np.rint(b_lum.astype(np.float32) * 1.18 + 8)).astype(np.uint8)
                body_out[is_gi, :3] = gi_lut[g_lum[is_gi]]
            if np.any(is_trim):
                t_lum = np.minimum(255, np.rint(b_lum.astype(np.float32) * 1.14 + 14)).astype(np.uint8)
                body_out[is_trim, :3] = trim_lut[t_lum[is_trim]]
            if np.any(orange_mask):
                o_lum = np.minimum(255, np.rint(b_lum.astype(np.float32) * 1.18 + 16)).astype(np.uint8)
                body_out[orange_mask, :3] = hair_lut[o_lum[orange_mask]]
            done_mask[by0:by1 + 1, bx0:bx1 + 1] |= b_cloth

        # Step D: Baked pixel-art form silhouette extensions (SSJ5 mane, SSJ3 hair, Beast/Omni spikes, Halo)
        if form_kind or has_halo:
            frame_img = Image.fromarray(out[y0:y1, x0:x1], mode='RGBA').copy()
            _paint_form_silhouette_pil(
                frame_img, hair_stops, split_r_hair, outline, form_name, fx,
                bbox=(bx0 - x0, by0 - y0, bx1 - x0, by1 - y0),
                head_cx=(head_center_x - x0), head_top=(head_top_y - y0), is_portrait=False,
            )
            out[y0:y1, x0:x1] = np.array(frame_img, dtype=np.uint8)

    return Image.fromarray(out, mode='RGBA')


MAX_ALT_SHEETS_MB = 360.0
MAX_CUTSCENE_BAKE_MB = 210.0
SPOTLIGHT_CUTSCENE_FORMS = (
    'f2-m1', 'f2-m4', 'f3-m2', 'f45-m1', 'f45-m4',
    'f1-m1', 'f1-m4', 'f2-m2', 'f3-m1', 'f3-m3', 'f3-m4',
    'f4-m2', 'f4-m4', 'f15-m1', 'f35-m1',
    'f11-m1', 'f17-m1', 'f18-m1', 'f19-m1', 'f26-m1', 'f34-m1', 'f36-m1', 'f40-m1',
)


def _load_custom_portrait(fid: int, form_idx: int, root: Path | None = None) -> Image.Image | None:
    base = Path(__file__).resolve().parent / 'assets' / 'mod-art' / 'portraits' / f'{fid}-{form_idx}.png'
    candidates = [base]
    if root is not None:
        candidates.append(root / 'mod-portraits' / f'{fid}-{form_idx}.png')
    for p in candidates:
        if p.is_file():
            try:
                with Image.open(p) as im:
                    return im.convert('RGBA')
            except Exception:
                continue
    return None


def _load_custom_cutscene_art(filename: str) -> Image.Image | None:
    p = Path(__file__).resolve().parent / 'assets' / 'mod-art' / 'cutscenes' / filename
    if not p.is_file():
        return None
    try:
        with Image.open(p) as im:
            return im.convert('RGBA')
    except Exception:
        return None


def _render_splash_cutscene_frame(
    fw: int,
    fh: int,
    splash: Image.Image,
    c1: tuple[int, int, int],
    c2: tuple[int, int, int],
    progress: float,
    flash_start: float = 0.0,
) -> Image.Image:
    """Animate a crisp 160x90 pixel-art cutscene splash with smooth push-in zoom, subtle
    horizontal energy pan, radial speedlines, and dramatic opening flash."""
    zoom = 1.0 + 0.14 * max(0.0, min(1.0, progress))
    sw = max(fw, int(round(fw * zoom)))
    sh = max(fh, int(round(fh * zoom)))
    scaled = splash.resize((sw, sh), Image.Resampling.NEAREST)
    ox = int(round((sw - fw) * (0.5 + 0.08 * math.sin(progress * math.pi * 2.0))))
    oy = int(round((sh - fh) * 0.42))
    ox = max(0, min(sw - fw, ox))
    oy = max(0, min(sh - fh, oy))
    canvas = scaled.crop((ox, oy, ox + fw, oy + fh)).convert('RGBA')
    # Subtle animated rim lightning arcs kept strictly along outer borders (never across faces!)
    ov = Image.new('RGBA', (fw, fh), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov, 'RGBA')
    for i in range(4):
        ang = (i / 4.0) * math.pi * 2.0 + progress * 3.8
        x0 = fw * 0.5 + math.cos(ang) * fw * 0.44
        y0 = fh * 0.5 + math.sin(ang) * fh * 0.42
        x1 = fw * 0.5 + math.cos(ang + 0.18) * fw * 0.62
        y1 = fh * 0.5 + math.sin(ang + 0.18) * fh * 0.62
        col = (*c1, 145) if i % 2 == 0 else (*c2, 135)
        d.line((x0, y0, x1, y1), fill=col, width=max(1, fh // 70))
    canvas.alpha_composite(ov, (0, 0))
    if flash_start > 0.0 and progress < flash_start:
        t = 1.0 - (progress / flash_start)
        canvas.alpha_composite(Image.new('RGBA', (fw, fh), (255, 255, 255, int(round(190 * t)))), (0, 0))
    return canvas


def _draw_anime_speedlines(canvas: Image.Image, c1: tuple[int, int, int], c2: tuple[int, int, int], progress: float, radial: bool = False) -> None:
    w, h = canvas.size
    d = ImageDraw.Draw(canvas, 'RGBA')
    cx, cy = w * 0.5, h * 0.5
    if radial:
        n = 18
        for i in range(n):
            ang = (i / n) * math.pi * 2.0 + progress * 0.9
            r0 = min(w, h) * (0.30 + (i % 3) * 0.08)
            r1 = max(w, h) * 0.95
            col = (*c1, 130) if i % 2 == 0 else (*c2, 115)
            d.line(
                (cx + math.cos(ang) * r0, cy + math.sin(ang) * r0, cx + math.cos(ang) * r1, cy + math.sin(ang) * r1),
                fill=col,
                width=max(1, h // 48),
            )
    else:
        step = max(3, h // 8)
        for y in range(0, h, step):
            shift = int(round((y * 5 + progress * 36) % max(4, w // 3)))
            d.line((0, y, w * 0.44, y + (shift % 3) - 1), fill=(*c1, 90), width=1)
            d.line((w * 0.56, y, w, y - (shift % 3) + 1), fill=(*c2, 90), width=1)


def _draw_ground_debris(canvas: Image.Image, gy: int, c_glow: tuple[int, int, int], progress: float) -> None:
    w, h = canvas.size
    d = ImageDraw.Draw(canvas, 'RGBA')
    cx = w * 0.5
    d.ellipse((cx - w * 0.44, gy - 3, cx + w * 0.44, gy + 5), outline=(*c_glow, 210), width=max(1, h // 64))
    for i in range(7):
        ang = -0.35 - (i / 6.0) * 2.45
        dist = min(w, h) * (0.24 + (i % 3) * 0.14 + progress * 0.18)
        rx = cx + math.cos(ang) * dist * 1.15
        ry = gy - abs(math.sin(ang)) * dist * 0.55
        sz = max(2, min(6, w // 34))
        d.polygon(
            [(rx - sz, ry + sz * 0.6), (rx, ry - sz * 0.8), (rx + sz * 1.1, ry + sz * 0.4)],
            fill=(42, 46, 62, 235),
            outline=(*c_glow, 180),
        )


def _draw_ssj5_mane_behind(canvas: Image.Image, cx: float, head_y: float, scale: float, progress: float) -> None:
    """Pixel-art long flowing silver SSJ5 mane arching out past the shoulders with dark sel-out ink."""
    d = ImageDraw.Draw(canvas, 'RGBA')
    sway = math.sin(progress * math.pi * 4.0) * 2.5 * scale
    spikes = [
        # (dx_tip, dy_tip, width) — left & right roaring wild SSJ5 mane spikes
        (-28, 12, 10), (-34, 28, 11), (-29, 44, 10), (-20, 56, 9),
        (28, 12, 10), (34, 28, 11), (29, 44, 10), (20, 56, 9),
        (-16, -12, 9), (0, -16, 10), (16, -12, 9),
    ]
    for dx, dy, width in spikes:
        tx = cx + dx * scale + (sway if dy > 0 else -sway * 0.5)
        ty = head_y + dy * scale
        bw = width * scale
        ang = math.atan2(ty - head_y, tx - cx)
        px = -math.sin(ang) * bw * 0.55
        py = math.cos(ang) * bw * 0.55
        poly = [(cx + px, head_y + py), (tx, ty), (cx - px, head_y - py)]
        d.polygon(poly, fill=(214, 224, 240, 255), outline=(18, 22, 38, 255))
        # Crisp bright white inner sheen ridge
        d.line((cx + px * 0.25, head_y + py * 0.25, tx, ty), fill=(252, 254, 255, 235), width=max(1, int(round(scale))))


def _render_anime_portrait_cutscene_frame(
    fw: int,
    fh: int,
    portrait: Image.Image,
    c1: tuple[int, int, int],
    c2: tuple[int, int, int],
    progress: float,
    stage: str = 'final',
) -> Image.Image:
    """Compose a sharp widescreen anime battle-start cut-in frame using REAL hand-drawn
    40x56 pixel art from assets/mod-art/portraits/ framed inside dynamic diagonal panels."""
    canvas = Image.new('RGBA', (fw, fh), (10, 12, 24, 255))
    if fw < 8 or fh < 8:
        return canvas
    d = ImageDraw.Draw(canvas, 'RGBA')
    # Vibrant split energy backdrop
    for x in range(fw):
        t = x / max(1, fw - 1)
        r = int(round(c1[0] * 0.22 * (1.0 - t) + c2[0] * 0.22 * t + 8))
        g = int(round(c1[1] * 0.22 * (1.0 - t) + c2[1] * 0.22 * t + 10))
        b = int(round(c1[2] * 0.26 * (1.0 - t) + c2[2] * 0.26 * t + 18))
        d.line((x, 0, x, fh), fill=(min(255, r), min(255, g), min(255, b), 255))
    _draw_anime_speedlines(canvas, c1, c2, progress, radial=('final' in stage.lower()))

    # Diagonal comic slash backing panel tightly cropped to the portrait so ZERO blank triangles appear!
    low = stage.lower()
    zoom = (1.12 + 0.08 * progress) if 'final' in low else (1.02 + 0.10 * progress)
    ph = max(12, int(round(fh * zoom)))
    pw = max(10, int(round(ph * (portrait.width / max(1, portrait.height)))))
    if pw > int(fw * 0.88):
        pw = int(fw * 0.88)
        ph = max(10, int(round(pw * (portrait.height / max(1, portrait.width)))))
    p_art = portrait.resize((pw, ph), Image.NEAREST)
    slant = max(4, min(fw // 14, max(4, pw // 6)))
    px = max(0, min(fw - pw, (fw - pw) // 2))
    py = max(0, min(fh - ph, (fh - ph) // 2))
    box_l = px + slant // 2
    box_r = px + pw - slant // 2
    if box_r <= box_l + 6:
        box_l, box_r = px, px + pw
    poly = [(box_l + slant, 0), (box_r + slant, 0), (box_r - slant, fh), (box_l - slant, fh)]
    d.polygon(poly, fill=(14, 16, 30, 245))
    mask = Image.new('L', (fw, fh), 0)
    ImageDraw.Draw(mask).polygon(poly, fill=255)
    # Paint dark navy backing underneath portrait inside the slash, then alpha_composite ONLY opaque portrait pixels
    art_layer = Image.new('RGBA', (fw, fh), (14, 16, 30, 255))
    art_layer.alpha_composite(p_art, (px, py))
    masked = Image.new('RGBA', (fw, fh), (0, 0, 0, 0))
    masked.paste(art_layer, (0, 0), mask)
    canvas.alpha_composite(masked, (0, 0))
    # Razor-sharp double border lines along the anime slash panel
    border_w = max(2, fw // 75)
    d.line((box_l + slant, 0, box_l - slant, fh), fill=(*c1, 255), width=border_w)
    d.line((box_r + slant, 0, box_r - slant, fh), fill=(*c2, 255), width=border_w)
    if 'pt1' in low and progress < 0.28:
        flash = Image.new('RGBA', (fw, fh), (255, 255, 255, int(round(135 * (1.0 - progress / 0.28)))))
        canvas.alpha_composite(flash, (0, 0))
    return canvas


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
        # Center tall narrow cells (e.g. Vegito Blue Intro_Pt1 204x421) instead of pinning tiny fighters to bottom!
        if fh > fw * 1.35:
            gy_top = max(0, int(round(fh * 0.62 - g_fit.height * 0.5)))
            vy_top = max(0, int(round(fh * 0.62 - v_fit.height * 0.5)))
            d = ImageDraw.Draw(canvas, 'RGBA')
            pw_col = max(6, fw // 5)
            d.rectangle((fw * 0.5 - pw_col, 0, fw * 0.5 + pw_col, fh), fill=(116, 240, 255, 95))
            d.rectangle((fw * 0.5 - pw_col * 0.45, 0, fw * 0.5 + pw_col * 0.45, fh), fill=(255, 232, 118, 120))
        else:
            gy_top = max(0, fh - g_fit.height)
            vy_top = max(0, fh - v_fit.height)
        canvas.alpha_composite(g_fit, (left_x, gy_top))
        canvas.alpha_composite(v_fit, (right_x, vy_top))
        if gap_t > 0.15:
            d = ImageDraw.Draw(canvas, 'RGBA')
            cy = gy_top + g_fit.height * 0.48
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

    # Crisp diagonal/radial anime speedlines
    low = stage.lower()
    _draw_anime_speedlines(canvas, (72, 232, 255), (255, 214, 72), progress, radial=('final' in low or 'pt5' in low))

    if 'pt4' in low:
        _draw_fusion_burst(canvas, 0.72 + 0.25 * progress)
        return canvas

    if 'final' in low or 'pt5' in low:
        # Use REAL hand-drawn GOGITO anime portrait (assets/mod-art/portraits/2-1.png) for climax reveal!
        custom_gogito = _load_custom_portrait(2, 1)
        if custom_gogito is not None:
            panel = _render_anime_portrait_cutscene_frame(
                fw, fh, custom_gogito, (72, 238, 255), (255, 216, 70), progress, stage=low,
            )
            if 'pt5' in low and progress < 0.42:
                _draw_fusion_burst(panel, max(0.18, 0.78 * (1.0 - progress / 0.42)))
            return panel
        glow_r = max(6, int(round(min(fw, fh) * 0.58)))
        d.ellipse((cx - glow_r, cy - glow_r, cx, cy + glow_r), fill=(72, 238, 255, 115))
        d.ellipse((cx, cy - glow_r, cx + glow_r, cy + glow_r), fill=(255, 216, 70, 115))
        gf = _fit_sprite(gogito_im, max(6, int(fw * 0.72)), max(6, int(fh * 0.94)))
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
    """Render an original multi-shot SSJ5 Goku GT anime transformation cutscene directly into
    images/ml3-p1/f45-m1/cutscenes_sprite-sheet5.png using real pixel-art charge + SSJ5 splash art
    (fallback: flowing pixel-art silver SSJ5 mane + lightning arcs)."""
    low = stage.lower()
    charge_art = _load_custom_cutscene_art('ssj5_gokugt_charge.png')
    splash_art = _load_custom_cutscene_art('ssj5_gokugt_splash.png')
    if charge_art is not None and ('pt1' in low or 'pt2' in low):
        canvas = _render_splash_cutscene_frame(
            fw, fh, charge_art, (238, 248, 255), (255, 206, 78),
            progress, flash_start=(0.25 if 'pt1' in low else 0.35),
        )
        if 'pt2' in low:
            ov = Image.new('RGBA', (fw, fh), (0, 0, 0, 0))
            d = ImageDraw.Draw(ov, 'RGBA')
            cx = fw * 0.5
            for mult, alpha, col in (
                (0.28, 36, (132, 204, 255)),
                (0.18, 56, (214, 236, 255)),
                (0.09, 88, (255, 255, 255)),
            ):
                pw = max(3, int(round(fw * (mult + 0.06 * progress))))
                d.rectangle((cx - pw, 0, cx + pw, fh), fill=(*col, alpha))
            # Jagged silver + golden lightning bolts flanking the transforming hero
            for side in (-1, 1):
                pts = []
                for step in range(7):
                    ty = int(round((step / 6.0) * fh))
                    jx = int(round(cx + side * (fw * 0.14 + math.sin(progress * 12 + step * 2.1 + side) * fw * 0.07)))
                    pts.append((jx, ty))
                bolt_col = (255, 224, 108, 220) if side > 0 else (238, 248, 255, 225)
                d.line(pts, fill=bolt_col, width=max(1, fh // 56))
            canvas.alpha_composite(ov, (0, 0))
        return canvas
    if splash_art is not None and 'pt1' not in low and 'pt2' not in low:
        if progress < 0.28 and charge_art is not None:
            t = progress / 0.28
            canvas = _render_splash_cutscene_frame(fw, fh, charge_art, (242, 248, 255), (255, 212, 82), 0.7 + 0.3 * t)
            canvas.alpha_composite(Image.new('RGBA', (fw, fh), (255, 255, 255, int(round(220 * t)))), (0, 0))
            return canvas
        reveal_p = max(0.0, (progress - 0.28) / 0.72) if charge_art is not None else progress
        return _render_splash_cutscene_frame(
            fw, fh, splash_art, (238, 248, 255), (255, 208, 84), reveal_p, flash_start=0.22,
        )

    canvas = Image.new('RGBA', (fw, fh), (10, 14, 28, 255))
    if fw < 8 or fh < 8:
        return canvas
    d = ImageDraw.Draw(canvas, 'RGBA')
    cx, cy = fw * 0.5, fh * 0.56

    # Dramatic primal storm backdrop (deep slate-navy rising toward silver-gold aura glow)
    glow_amt = 0.25 if 'pt1' in low else (0.72 if 'pt2' in low else (0.95 - 0.35 * progress))
    for y in range(fh):
        t = y / max(1, fh - 1)
        r = int(round(12 + 34 * glow_amt * (1.0 - abs(t - 0.6))))
        g = int(round(18 + 38 * glow_amt * (1.0 - abs(t - 0.6))))
        b = int(round(36 + 52 * glow_amt))
        d.line((0, y, fw, y), fill=(min(255, r), min(255, g), min(255, b), 255))

    # Ground line shockwave + shattered rocks!
    gy = int(round(fh * 0.86))
    _draw_anime_speedlines(canvas, (220, 238, 255), (255, 206, 86), progress, radial=('final' in low))
    _draw_ground_debris(canvas, gy, (224, 240, 255), progress)

    if 'pt1' in low:
        # Base GT charging primal golden-silver aura (body untouched!)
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

    # GokuGT_Intro_Final (0..1): golden flash -> flowing pixel-art silver SSJ5 mane reveal (body untouched!)
    if progress < 0.24:
        t = 1.0 - (progress / 0.24)
        _draw_fusion_burst(canvas, 0.55 + 0.40 * t)
    s_fit = _fit_sprite(ssj5_im, max(12, int(fw * 0.62)), max(14, int(fh * 0.88)))
    lx = (fw - s_fit.width) // 2
    ly = max(0, gy - s_fit.height)
    r_outer = max(10, int(round(min(fw, fh) * (0.44 + 0.06 * math.sin(progress * math.pi * 6)))))
    d.ellipse((cx - r_outer, cy - r_outer, cx + r_outer, cy + r_outer), fill=(116, 168, 236, 56))
    d.ellipse((cx - r_outer * 0.72, cy - r_outer * 0.72, cx + r_outer * 0.72, cy + r_outer * 0.72), fill=(210, 232, 255, 62))
    for i in range(6):
        ang = i * (math.pi / 3.0) + progress * 4.2
        x1 = cx + math.cos(ang) * r_outer * 0.80
        y1 = cy + math.sin(ang) * r_outer * 0.76
        x2 = cx + math.cos(ang + 0.22) * r_outer * 1.24
        y2 = cy + math.sin(ang + 0.22) * r_outer * 1.02
        col = (242, 248, 255, 230) if i % 2 == 0 else (255, 206, 84, 225)
        d.line((x1, y1, x2, y2), fill=col, width=max(1, fh // 56))
    _draw_ssj5_mane_behind(canvas, cx, ly + s_fit.height * 0.26, max(0.65, min(fw, fh) / 88.0), progress)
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


_SPOTLIGHT_START_SPEC: dict[str, dict] = {
    'f1-m1': {
        'anim_prefixes': ('GokuUi', 'GokuMUI'),
        'portrait': (1, 1),
        'c1': (218, 240, 255),
        'c2': (138, 198, 255),
        'mode': 'portrait',
    },
    'f1-m4': {
        'anim_prefixes': ('GokuUi', 'GokuMUI'),
        'portrait': (1, 4),
        'c1': (242, 248, 255),
        'c2': (255, 206, 78),
        'mode': 'ssj5',
        'hero_sheet_prefix': 'gokuui_',
        'hero_type': 't55',
        'base_hair': 'silver',
        'palette_mode': 'silver-god',
    },
    'f2-m2': {
        'anim_prefixes': ('GogetaBlue_',),
        'portrait': None,
        'c1': (220, 238, 255),
        'c2': (184, 88, 255),
        'mode': 'hero',
        'hero_sheet_prefix': 'gogetassjblue_',
        'hero_type': 't56',
        'base_hair': 'blue',
        'palette_mode': 'mui-ego',
    },
    'f2-m4': {
        'anim_prefixes': ('GogetaBlue_',),
        'portrait': (2, 4),
        'c1': (112, 246, 255),
        'c2': (255, 224, 92),
        'mode': 'splash',
        'splash': 'ssj5_gogito_splash.png',
    },
    'f3-m1': {
        'anim_prefixes': ('VegettoBlue_',),
        'portrait': (3, 1),
        'c1': (196, 84, 255),
        'c2': (255, 118, 214),
        'mode': 'portrait',
    },
    'f3-m3': {
        'anim_prefixes': ('VegettoBlue_',),
        'portrait': None,
        'c1': (224, 240, 255),
        'c2': (184, 88, 255),
        'mode': 'hero',
        'hero_sheet_prefix': 'vegettossjblue_',
        'hero_type': 't57',
        'base_hair': 'blue',
        'palette_mode': 'mui-ego',
    },
    'f3-m4': {
        'anim_prefixes': ('VegettoBlue_',),
        'portrait': (3, 4),
        'c1': (240, 248, 255),
        'c2': (255, 212, 82),
        'mode': 'ssj5',
        'hero_sheet_prefix': 'vegettossjblue_',
        'hero_type': 't57',
        'base_hair': 'blue',
        'palette_mode': 'silver-god',
    },
    'f4-m2': {
        'anim_prefixes': ('GogetaSsj4_',),
        'portrait': None,
        'c1': (230, 242, 255),
        'c2': (255, 206, 86),
        'mode': 'ssj5',
        'hero_sheet_prefix': 'gogetassj4_',
        'hero_type': 't60',
        'base_hair': 'red',
        'palette_mode': 'silver-god',
    },
    'f4-m4': {
        'anim_prefixes': ('GogetaSsj4_',),
        'portrait': (4, 4),
        'c1': (100, 240, 255),
        'c2': (255, 214, 72),
        'mode': 'splash',
        'splash': 'ssj5_gogito_splash.png',
    },
    'f11-m1': {
        'anim_prefixes': ('GokuBase_',),
        'portrait': (11, 1),
        'c1': (255, 198, 72),
        'c2': (255, 84, 52),
        'mode': 'portrait',
    },
    'f15-m1': {
        'anim_prefixes': ('GohanBeast_', 'GohanMistico_'),
        'portrait': (15, 1),
        'c1': (235, 242, 255),
        'c2': (255, 58, 92),
        'mode': 'portrait',
    },
    'f17-m1': {
        'anim_prefixes': ('GokuBase_',),
        'portrait': (17, 1),
        'c1': (255, 76, 62),
        'c2': (255, 212, 82),
        'mode': 'portrait',
    },
    'f18-m1': {
        'anim_prefixes': ('GokuSsj_',),
        'portrait': (18, 1),
        'c1': (255, 224, 92),
        'c2': (255, 142, 48),
        'mode': 'portrait',
    },
    'f19-m1': {
        'anim_prefixes': ('GokuBlack_',),
        'portrait': (19, 1),
        'c1': (255, 92, 168),
        'c2': (198, 78, 255),
        'mode': 'portrait',
    },
    'f26-m1': {
        'anim_prefixes': ('VegetaSsj_',),
        'portrait': (26, 1),
        'c1': (255, 218, 78),
        'c2': (108, 198, 255),
        'mode': 'portrait',
    },
    'f34-m1': {
        'anim_prefixes': ('VegetaEgo_', 'VegetaEgo'),
        'portrait': (34, 1),
        'c1': (206, 82, 255),
        'c2': (255, 108, 198),
        'mode': 'portrait',
    },
    'f35-m1': {
        'anim_prefixes': ('Freeza_',),
        'portrait': (35, 1),
        'c1': (156, 72, 232),
        'c2': (255, 212, 82),
        'mode': 'portrait',
    },
    'f36-m1': {
        'anim_prefixes': ('GokuBlue_',),
        'portrait': (36, 1),
        'c1': (86, 218, 255),
        'c2': (255, 76, 108),
        'mode': 'portrait',
    },
    'f40-m1': {
        'anim_prefixes': ('VegetaSagaSaiyan_', 'VegetaBase_'),
        'portrait': (40, 1),
        'c1': (218, 102, 255),
        'c2': (255, 198, 76),
        'mode': 'portrait',
    },
    'f45-m1': {
        'anim_prefixes': ('GokuGt_Vitoria', 'GokuGT_DragonFist'),
        'portrait': (45, 1),
        'c1': (238, 248, 255),
        'c2': (255, 208, 84),
        'mode': 'splash',
        'splash': 'ssj5_gokugt_splash.png',
    },
    'f45-m4': {
        'anim_prefixes': ('GokuGT_', 'GokuGt_'),
        'portrait': (45, 4),
        'c1': (255, 248, 206),
        'c2': (112, 226, 255),
        'mode': 'ssj5_splash',
        'splash': 'ssj5_gokugt_splash.png',
        'charge': 'ssj5_gokugt_charge.png',
    },
}


def _render_hero_start_cutscene_frame(
    fw: int,
    fh: int,
    hero_im: Image.Image,
    c1: tuple[int, int, int],
    c2: tuple[int, int, int],
    progress: float,
    stage: str = 'final',
    with_ssj5_mane: bool = False,
) -> Image.Image:
    """Render an anime battle-start cut-in frame using the un-recolored modded fighter sprite."""
    canvas = Image.new('RGBA', (fw, fh), (10, 12, 24, 255))
    if fw < 8 or fh < 8:
        return canvas
    d = ImageDraw.Draw(canvas, 'RGBA')
    low = stage.lower()
    for x in range(fw):
        t = x / max(1, fw - 1)
        d.line(
            (x, 0, x, fh),
            fill=(
                min(255, int(c1[0] * 0.18 * (1.0 - t) + c2[0] * 0.18 * t + 10)),
                min(255, int(c1[1] * 0.18 * (1.0 - t) + c2[1] * 0.18 * t + 12)),
                min(255, int(c1[2] * 0.22 * (1.0 - t) + c2[2] * 0.22 * t + 20)),
                255,
            ),
        )
    _draw_anime_speedlines(canvas, c1, c2, progress, radial=('final' in low or 'pt3' in low))
    gy = int(round(fh * 0.88))
    _draw_ground_debris(canvas, gy, c1, progress)
    cx = fw * 0.5
    s_fit = _fit_sprite(hero_im, max(12, int(fw * 0.62)), max(14, int(fh * 0.88)))
    lx = (fw - s_fit.width) // 2
    ly = max(0, gy - s_fit.height)
    r_glow = max(10, int(round(min(fw, fh) * (0.36 + 0.08 * progress))))
    d.ellipse((cx - r_glow, ly + s_fit.height * 0.45 - r_glow, cx, ly + s_fit.height * 0.45 + r_glow), fill=(*c1, 88))
    d.ellipse((cx, ly + s_fit.height * 0.45 - r_glow, cx + r_glow, ly + s_fit.height * 0.45 + r_glow), fill=(*c2, 88))
    if with_ssj5_mane:
        _draw_ssj5_mane_behind(canvas, cx, ly + s_fit.height * 0.26, max(0.65, min(fw, fh) / 88.0), progress)
    if 'pt1' in low and progress < 0.30:
        _draw_fusion_burst(canvas, 0.52 * (1.0 - progress / 0.30))
    canvas.alpha_composite(s_fit, (lx, ly))
    return canvas


def _is_start_cutscene_anim(name: str, prefixes: tuple[str, ...]) -> bool:
    """Replace ALL t267 cutscenes belonging to a spotlight modded fighter — Intro,
    Victory, WinPose, Dramatic, Special, Ultimate, bare GokuUi / VegetaEgo_Intro, etc."""
    for pf in prefixes:
        if pf.endswith('_'):
            if name.startswith(pf):
                return True
        elif name == pf or name.startswith(pf + '_'):
            return True
    return False


def _bake_spotlight_start_cutscenes(
    root: Path,
    p1_root: Path,
    baked_cutscenes: dict[str, dict[str, str]],
    scale_map: dict[str, int] | None = None,
) -> dict[str, dict]:
    """Bake custom battle-start cutscene frames directly into pre-baked t267 PNGs for all
    remaining spotlight forms (f1-m1, f2-m2, f3-m1, f3-m3, f4-m2, f15-m1, f35-m1)."""
    data_path = root / 'data.js'
    if not data_path.is_file():
        return {}
    try:
        doc = json.loads(data_path.read_text(encoding='utf-8-sig'))
        types_arr = doc['project'][3]
    except Exception:
        return {}
    t267 = _find_c2_type(types_arr, 't267')
    if not t267 or len(t267) < 8 or not isinstance(t267[7], list):
        return {}
    results: dict[str, dict] = {}
    for form_key, spec in _SPOTLIGHT_START_SPEC.items():
        cmap = baked_cutscenes.get(form_key)
        if not cmap:
            continue
        prefixes = spec['anim_prefixes']
        matched = []
        other_rects: set[tuple[str, int, int, int, int]] = set()
        for anim in t267[7]:
            if not isinstance(anim, list) or len(anim) < 8 or not isinstance(anim[0], str) or not isinstance(anim[7], list):
                continue
            if _is_start_cutscene_anim(anim[0], prefixes):
                matched.append(anim)
            else:
                for fr in anim[7]:
                    if isinstance(fr, list) and len(fr) >= 6 and isinstance(fr[0], str):
                        other_rects.add((fr[0], int(fr[2]), int(fr[3]), int(fr[4]), int(fr[5])))
        if not matched:
            continue
        matched.sort(key=lambda a: _gogito_intro_sort_key(a[0]))
        portrait_im = None
        hero_im = None
        splash_im = None
        charge_im = None
        if spec['mode'] in ('splash', 'ssj5_splash') and spec.get('splash'):
            splash_im = _load_custom_cutscene_art(spec['splash'])
            if spec.get('charge'):
                charge_im = _load_custom_cutscene_art(spec['charge'])
        if spec.get('portrait'):
            portrait_im = _load_custom_portrait(spec['portrait'][0], spec['portrait'][1], root=root)
        if spec['mode'] in ('hero', 'ssj5'):
            picked, _ = _pick_source_sprites(
                root, types_arr, spec['hero_type'], (r'^Idle$', r'^Parado$', r'^Stand$', r'^Default$'),
                spec['hero_sheet_prefix'], scale_map, max_count=1,
            )
            if picked:
                raw_hero = picked[0]
                hero_im = remap_sheet_image(
                    raw_hero,
                    spec['palette_mode'],
                    base_hair=spec['base_hair'],
                    frame_rects=[(0, 0, raw_hero.width, raw_hero.height)],
                )
        if portrait_im is None and hero_im is None and splash_im is None:
            continue
        opened: dict[Path, Image.Image] = {}
        done_rects: set[tuple[str, int, int, int, int]] = set()
        patched_cells = 0
        for anim in matched:
            aname = anim[0]
            frames = anim[7]
            n = max(1, len(frames))
            for idx, fr in enumerate(frames):
                if not isinstance(fr, list) or len(fr) < 6 or not isinstance(fr[0], str):
                    continue
                rel, fx, fy, fw, fh = fr[0], int(fr[2]), int(fr[3]), int(fr[4]), int(fr[5])
                if fw <= 0 or fh <= 0 or not Path(rel).name.lower().startswith('cutscenes_sprite-'):
                    continue
                raw_key = (rel, fx, fy, fw, fh)
                if raw_key in other_rects or raw_key in done_rects:
                    continue
                dst_rel = cmap.get(rel)
                if not dst_rel:
                    continue
                dst_path = root / dst_rel
                if not dst_path.is_file():
                    continue
                sheet_im = opened.get(dst_path)
                if sheet_im is None:
                    with Image.open(dst_path) as im:
                        sheet_im = im.convert('RGBA')
                    opened[dst_path] = sheet_im
                sc = float((scale_map or {}).get(rel, 1.0) or 1.0)
                sx, sy = int(round(fx * sc)), int(round(fy * sc))
                sw, sh = max(1, int(round(fw * sc))), max(1, int(round(fh * sc)))
                if sx < 0 or sy < 0 or sx >= sheet_im.width or sy >= sheet_im.height:
                    continue
                cw, ch = min(sw, sheet_im.width - sx), min(sh, sheet_im.height - sy)
                progress = idx / max(1, n - 1) if n > 1 else 1.0
                if spec['mode'] == 'ssj5_splash' and splash_im is not None:
                    low_a = aname.lower()
                    src_art = charge_im if (charge_im is not None and ('pt1' in low_a or 'pt2' in low_a)) else splash_im
                    cell = _render_splash_cutscene_frame(
                        cw, ch, src_art, spec['c1'], spec['c2'], progress, flash_start=(0.24 if 'pt1' in low_a or 'final' in low_a else 0.0),
                    )
                elif splash_im is not None:
                    cell = _render_splash_cutscene_frame(
                        cw, ch, splash_im, spec['c1'], spec['c2'], progress, flash_start=0.18,
                    )
                elif hero_im is not None:
                    cell = _render_hero_start_cutscene_frame(
                        cw, ch, hero_im, spec['c1'], spec['c2'], progress, stage=aname,
                        with_ssj5_mane=(spec['mode'] == 'ssj5'),
                    )
                else:
                    cell = _render_anime_portrait_cutscene_frame(
                        cw, ch, portrait_im, spec['c1'], spec['c2'], progress, stage=aname,
                    )
                sheet_im.paste(cell, (sx, sy))
                done_rects.add(raw_key)
                patched_cells += 1
        for dst_path, sheet_im in opened.items():
            sheet_im.save(dst_path, format='PNG', compress_level=6)
        if patched_cells:
            results[form_key] = {
                'patched_cells': patched_cells,
                'sheets_touched': len(opened),
                'intro_sheets': sorted(str(p.relative_to(root)).replace('\\', '/') for p in opened.keys())[:3],
            }
    return results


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
        total_forms = int(roster.get('formCount', len(placed_frames)))
        print(
            f"Patched images/personagem_select_sprite-sheet0.png: "
            f"slots 1..45 kept 100% original vanilla, slots 46..{45 + len(placed_frames)}=all {total_forms} DBZ mods "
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

                    for alt_idx in sorted(forms_by_idx.keys()):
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
                            form_name=fm.get('name', ''),
                            fx=fm.get('fx', ''),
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
            f"Pre-baked per-fighter spritesheets into images/ml3-p1/: "
            f"{alt_count} sheets ({extra_bytes / (1024 * 1024):.1f} MB) across {roster.get('formCount', 135)} forms — ALL original game sheets kept vanilla!",
            flush=True,
        )

    gogito_intro_stats = _bake_gogito_intro_into_sheets(root, p1_root, scale_map)
    vegito_gogito_intro_stats = _bake_vegito_gogito_intro_into_sheets(root, p1_root, scale_map)
    baked_cutscenes, cutscene_stats = _bake_spotlight_cutscenes(root, p1_root, roster, scale_map)
    gogito_cutscene_stats = _bake_gogito_cutscenes_into_sheets(root, p1_root, baked_cutscenes, scale_map)
    vegito_gogito_cutscene_stats = _bake_vegito_gogito_cutscenes_into_sheets(root, p1_root, baked_cutscenes, scale_map)
    ssj5_gokugt_stats = _bake_ssj5_gokugt_intro_and_cutscenes(root, p1_root, baked_cutscenes, scale_map)
    spotlight_start_stats = _bake_spotlight_start_cutscenes(root, p1_root, baked_cutscenes, scale_map)

    intro_cutscene_sheets = {
        k: v[:3] for k, v in (
            ('f2-m1', gogito_cutscene_stats.get('intro_sheets', [])),
            ('f3-m2', vegito_gogito_cutscene_stats.get('intro_sheets', [])),
            ('f45-m1', ssj5_gokugt_stats.get('intro_sheets', [])),
            *((fk, st.get('intro_sheets', [])) for fk, st in sorted(spotlight_start_stats.items())),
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
        f"f45-m1:{ssj5_gokugt_stats.get('cutscene_cells', 0)}/"
        f"spotlight:{sum(s.get('patched_cells', 0) for s in spotlight_start_stats.values())}.",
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
        'spotlight_start_cutscenes': spotlight_start_stats,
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
