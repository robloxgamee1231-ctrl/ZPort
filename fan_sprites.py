"""Generate 180 real-art modded fighter portraits (45 base + 135 modded forms) + mod-roster.json.

Transforms the game's REAL hand-drawn 40x56 pixel portraits from personagem_select_sprite-sheet0.png
using 4-zone Hair / Gi / Trim / Skin material remapping (matching pixel-fx.js identically!), sel-out
dark outlines, specular hair-top sheen, layered ki aura crown flames, rim lighting, halos,
lightning arcs, and energy sparks — preserving 100% of the original artist's linework & anatomy."""
from __future__ import annotations

import json
from pathlib import Path
from PIL import Image, ImageChops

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


def _sample_ramp(stops, lum_byte: int):
    dark, mid, lit = stops[0], stops[1], stops[2]
    lum = lum_byte / 255.0
    if lum < 0.55:
        return _lerp_rgb(dark, mid, lum / 0.55)
    return _lerp_rgb(mid, lit, (lum - 0.55) / 0.45)


def _is_skin_rgb(r: int, g: int, b: int) -> bool:
    mx = max(r, g, b)
    mn = min(r, g, b)
    if mx < 100 or g < 68 or mx - mn < 20:
        return False
    if r <= g or g <= b:
        return False
    return b >= 58 and 24 <= (r - b) <= 128 and 8 <= (r - g) <= 92 and (g - b) <= 78


def _is_hair_pixel(r: int, g: int, b: int, lum_byte: int, mx: int, mn: int, base_hair: str, y_frac: float) -> bool:
    if not base_hair or base_hair in ('bald', 'horn'):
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
        return y_frac <= 0.56 and mx > 28 and lum_byte <= 96 and sat <= 0.44
    return False


def _is_trim_pixel(r: int, g: int, b: int, mx: int, mn: int, base_hair: str) -> bool:
    sat = (mx - mn) / mx if mx > 0 else 0.0
    if sat < 0.38:
        return False
    if base_hair not in ('gold', 'red') and (r - b) > 38 and r > 90:
        return True
    if base_hair != 'blue' and (b - r) > 42 and b > 95:
        return True
    if base_hair not in ('pink', 'purple') and r > 110 and b > 90 and g < 85:
        return True
    return False


def remap_portrait_pixels(tile: Image.Image, mode_name: str, base_hair: str = 'black') -> Image.Image:
    """4-zone material remapper (HAIR / GI / TRIM / SKIN / EYE-WHITE / SEL-OUT) matching pixel-fx.js."""
    pal = PALETTE_MODES[mode_name]
    gi_stops = pal.get('gi') or [pal['dark'], pal['mid'], pal['lit']]
    hair_stops = pal.get('hair') or [pal['dark'], pal['lit'], pal.get('rim', pal['lit'])]
    trim_stops = pal.get('trim_ramp') or [pal['dark'], pal['trim'], pal['lit']]
    hair_glow = tuple(pal.get('hair_glow') or pal['rim'])
    outline = tuple(pal['outline'])
    keep_skin = bool(pal.get('keep_skin', True))
    split_r = pal.get('split_right')

    w, h = tile.size
    src = tile.convert('RGBA')
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    sp = src.load()
    op = out.load()

    for y in range(h):
        y_frac = y / max(1, h)
        for x in range(w):
            r, g, b, a = sp[x, y]
            if a < 16:
                op[x, y] = (0, 0, 0, 0)
                continue
            mx = max(r, g, b)
            mn = min(r, g, b)
            lum_byte = (r * 77 + g * 150 + b * 29) >> 8
            sat = (mx - mn) / mx if mx > 0 else 0.0

            # 1) Crisp sel-out dark outlines
            if mx <= 30:
                op[x, y] = (*outline, a)
                continue
            # 2) Preserve bright sclera / teeth / specular flashes
            if lum_byte >= 232 and (mx - mn) <= 30:
                op[x, y] = (r, g, b, a)
                continue
            # 3) Natural warm peach anime skin preserved on keep_skin forms
            if keep_skin and _is_skin_rgb(r, g, b):
                op[x, y] = (r, g, b, a)
                continue

            if split_r and x >= w // 2:
                rgb = _sample_ramp([pal['dark'], split_r['mid'], split_r['lit']], lum_byte)
            elif _is_hair_pixel(r, g, b, lum_byte, mx, mn, base_hair, y_frac):
                h_lum = min(255, lum_byte * 2 + 64) if base_hair == 'black' else lum_byte
                rgb = _sample_ramp(hair_stops, h_lum)
                # Subtle specular hair-strand highlight along top edge of real sprite hair pixels
                if y > 0 and sp[x, y - 1][3] < 120:
                    rgb = _lerp_rgb(rgb, hair_glow, 0.38)
            elif _is_trim_pixel(r, g, b, mx, mn, base_hair):
                rgb = _sample_ramp(trim_stops, lum_byte)
            else:
                rgb = _sample_ramp(gi_stops, lum_byte)

            op[x, y] = (max(0, min(255, rgb[0])), max(0, min(255, rgb[1])), max(0, min(255, rgb[2])), a)
    return out


def _apply_rim_and_aura(portrait: Image.Image, mode_name: str, aura1, aura2, fx: str, form_idx: int) -> Image.Image:
    """Stamp layered rising ki flame crown, 1px sel-out aura glow, top-left rim light, halo/lightning/sparks."""
    pal = PALETTE_MODES[mode_name]
    rim_rgb = tuple(pal['rim'])
    c1 = tuple(aura1)
    c2 = tuple(aura2)
    w, h = portrait.size

    r, g, b, alpha = portrait.split()
    opaque = alpha.point([255 if v >= 180 else 0 for v in range(256)])
    n = ImageChops.offset(opaque, 0, -1); n.paste(0, (0, h - 1, w, h))
    s = ImageChops.offset(opaque, 0, 1);  s.paste(0, (0, 0, w, 1))
    e = ImageChops.offset(opaque, 1, 0);  e.paste(0, (0, 0, 1, h))
    w_sh = ImageChops.offset(opaque, -1, 0); w_sh.paste(0, (w - 1, 0, w, h))
    ring1 = ImageChops.subtract(
        ImageChops.lighter(ImageChops.lighter(n, s), ImageChops.lighter(e, w_sh)),
        opaque,
    )
    # 2nd soft outer flame halo around real character silhouette
    n2 = ImageChops.offset(ring1, 0, -1); n2.paste(0, (0, h - 1, w, h))
    e2 = ImageChops.offset(ring1, 1, 0);  e2.paste(0, (0, 0, 1, h))
    w2 = ImageChops.offset(ring1, -1, 0); w2.paste(0, (w - 1, 0, w, h))
    ring2 = ImageChops.subtract(
        ImageChops.lighter(ImageChops.lighter(n2, e2), w2),
        ImageChops.lighter(opaque, ring1),
    )

    ul = ImageChops.lighter(
        ImageChops.subtract(opaque, ImageChops.offset(opaque, 1, 0)),
        ImageChops.subtract(opaque, ImageChops.offset(opaque, 0, 1)),
    )
    rgb = Image.merge('RGB', (r, g, b))
    rgb = Image.composite(Image.blend(rgb, Image.new('RGB', (w, h), rim_rgb), 0.34), rgb, ul)
    fg = rgb.convert('RGBA')
    fg.putalpha(alpha)

    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    bp = out.load()
    for yy in range(h):
        t = yy / max(1, h - 1)
        bg_c = _lerp_rgb((8, 12, 22), _lerp_rgb(c2, (10, 10, 22), 0.56), t)
        for xx in range(w):
            bp[xx, yy] = (*bg_c, 225)
    # Rising ki flame streaks behind the real fighter bust
    for k in range(-1, 5):
        for step in range(h):
            sx = k * 9 + int(step * 0.25)
            sy = h - 1 - step
            if 0 <= sx < w and 0 <= sy < h:
                cur = bp[sx, sy]
                bp[sx, sy] = (*_lerp_rgb(cur[:3], c1 if k % 2 == 0 else c2, 0.26), 238)

    aura_outer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    aura_outer.paste((*c2, 130), mask=ring2)
    aura_inner = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    aura_inner.paste((*c1, 220), mask=ring1)
    out = Image.alpha_composite(out, aura_outer)
    out = Image.alpha_composite(out, aura_inner)
    out = Image.alpha_composite(out, fg)

    op = out.load()
    if fx == 'halo':
        for xx in range(w // 2 - 7, w // 2 + 8):
            if 0 <= xx < w:
                op[xx, 2] = (255, 232, 92, 245)
                if xx in (w // 2 - 7, w // 2 + 7):
                    op[xx, 3] = (255, 232, 92, 235)
                op[xx, 4] = (255, 214, 62, 215)
    elif fx == 'lightning':
        for lx, ly in (
            (3, 8), (4, 9), (3, 10), (4, 11), (5, 12),
            (w - 4, 14), (w - 5, 15), (w - 4, 16), (w - 5, 17),
            (5, 34), (4, 35), (5, 36), (w - 5, 32), (w - 6, 33), (w - 5, 34),
        ):
            if 0 <= lx < w and 0 <= ly < h:
                op[lx, ly] = (255, 255, 255, 245) if (lx + ly) % 2 == 0 else (*c1, 235)
    for sx, sy, col in (
        (2, 6, c1), (3, 18, c2), (w - 3, 7, c2), (w - 4, 21, c1),
        (3, 42, c1), (w - 4, 44, c2),
    ):
        if 0 <= sx < w and 0 <= sy < h:
            op[sx, sy] = (*col, 240)

    bracket = c1 if form_idx == 1 else (c2 if form_idx == 2 else (255, 224, 92))
    for px, py in (
        (0, 0), (1, 0), (0, 1),
        (w - 1, 0), (w - 2, 0), (w - 1, 1),
        (0, h - 1), (1, h - 1), (0, h - 2),
        (w - 1, h - 1), (w - 2, h - 1), (w - 1, h - 2),
    ):
        op[px, py] = (*bracket, 255)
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
    return _apply_rim_and_aura(remapped, form['paletteMode'], form['aura1'], form['aura2'], form['fx'], form['formIdx'])


def build_form_portrait(atlas: Image.Image, fighter_id: int, form: dict, base_hair: str = 'black') -> Image.Image:
    return build_form_portrait_from_tile(crop_select_tile(atlas, fighter_id), form, base_hair=base_hair)


def _build_ramp_lut_np(np_mod, stops):
    dark, mid, lit = stops[0], stops[1], stops[2]
    v = np_mod.arange(256, dtype=np_mod.float32) / 255.0
    lut = np_mod.empty((256, 3), dtype=np_mod.uint8)
    lo = v < 0.55
    t_lo = np_mod.clip(v[lo] / 0.55, 0.0, 1.0)[:, None]
    t_hi = np_mod.clip((v[~lo] - 0.55) / 0.45, 0.0, 1.0)[:, None]
    d = np_mod.array(dark, dtype=np_mod.float32)
    m = np_mod.array(mid, dtype=np_mod.float32)
    l = np_mod.array(lit, dtype=np_mod.float32)
    lut[lo] = np_mod.clip(np_mod.rint(d + (m - d) * t_lo), 0, 255).astype(np_mod.uint8)
    lut[~lo] = np_mod.clip(np_mod.rint(m + (l - m) * t_hi), 0, 255).astype(np_mod.uint8)
    return lut


def remap_sheet_image(sheet: Image.Image, mode_name: str, base_hair: str = 'black') -> Image.Image:
    """Directly bake 4-zone Hair/Gi/Trim/Skin/Eye-White/Sel-Out pixel art into a full Construct 2
    fighter spritesheet (identical dimensions, preserving 100% of original UVs, hitboxes & linework).
    Uses vectorized NumPy when available (~0.05s per 2048x2048 sheet), with pure-Pillow fallback."""
    pal = PALETTE_MODES[mode_name]
    gi_stops = pal.get('gi') or [pal['dark'], pal['mid'], pal['lit']]
    hair_stops = pal.get('hair') or [pal['dark'], pal['lit'], pal.get('rim', pal['lit'])]
    trim_stops = pal.get('trim_ramp') or [pal['dark'], pal['trim'], pal['lit']]
    outline = pal['outline']
    rim = pal['rim']
    hair_glow = pal.get('hair_glow') or rim
    keep_skin = bool(pal.get('keep_skin', True))

    rgba = sheet.convert('RGBA')
    try:
        import numpy as np
    except ImportError:
        # Pure-Python fallback (used only for small unit tests without NumPy).
        w, h = rgba.size
        out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        sp = rgba.load()
        op = out.load()
        for y in range(h):
            for x in range(w):
                r, g, b, a = sp[x, y]
                if a < 16:
                    continue
                mx = max(r, g, b)
                mn = min(r, g, b)
                lum = (r * 77 + g * 150 + b * 29) >> 8
                if mx <= 30:
                    op[x, y] = (*outline, a)
                elif lum >= 232 and (mx - mn) <= 30:
                    op[x, y] = (r, g, b, a)
                elif keep_skin and _is_skin_rgb(r, g, b):
                    op[x, y] = (r, g, b, a)
                elif _is_hair_pixel(r, g, b, lum, mx, mn, base_hair, 0.25):
                    h_lum = min(255, lum * 2 + 64) if base_hair == 'black' else lum
                    op[x, y] = (*_sample_ramp(hair_stops, h_lum), a)
                elif _is_trim_pixel(r, g, b, mx, mn, base_hair):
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

    is_ol = vis & (mx <= 30)
    is_eye = vis & (~is_ol) & (lum >= 232) & ((mx - mn) <= 30)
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

    # 4-zone Hair mask (matching pixel-fx.js identically on full spritesheets: no y_frac cutoff!)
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
        is_hair = remap_mask & (mx > 28) & (lum <= 96) & (sat <= 0.44)
    else:
        is_hair = np.zeros_like(vis)

    # Trim mask (belt/sash/wristbands/boots)
    trim_base = remap_mask & (~is_hair) & (sat >= 0.38)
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
    if np.any(is_ol):
        out[is_ol, :3] = np.array(outline, dtype=np.uint8)
    if np.any(is_gi):
        out[is_gi, :3] = gi_lut[lum[is_gi]]
    if np.any(is_trim):
        out[is_trim, :3] = trim_lut[lum[is_trim]]
    if np.any(is_hair):
        h_lum = np.minimum(255, lum[is_hair].astype(np.int16) * 2 + 64).astype(np.uint8) if base_hair == 'black' else lum[is_hair]
        out[is_hair, :3] = hair_lut[h_lum]

    # Subtle crisp 1px top-left rim light on opaque silhouette edges
    opaque = a >= 190
    edge = np.zeros_like(opaque)
    edge[:, 1:] |= opaque[:, 1:] & (a[:, :-1] < 120)
    edge[1:, :] |= opaque[1:, :] & (a[:-1, :] < 120)
    rim_gi = edge & (is_gi | is_trim)
    rim_hair = edge & is_hair
    if np.any(rim_gi):
        rc = np.array(rim, dtype=np.int16)
        out[rim_gi, :3] = ((out[rim_gi, :3].astype(np.int16) * 172 + rc * 84) >> 8).astype(np.uint8)
    if np.any(rim_hair):
        hc = np.array(hair_glow, dtype=np.int16)
        out[rim_hair, :3] = ((out[rim_hair, :3].astype(np.int16) * 168 + hc * 88) >> 8).astype(np.uint8)

    return Image.fromarray(out, mode='RGBA')


FIRST_BASE_BACKUP_FRAME = 181
MAX_ALT_SHEETS_MB = 320.0


def build_fan_sprites(root: Path, scale_map: dict[str, int] | None = None) -> tuple[dict[str, int], list[dict]]:
    """Build-time Construct 2 sprite & atlas modder (pure 45x3 DBZ Overdrive):
      1. DIRECTLY bakes modded 4-zone Hair/Gi/Trim/Skin/Sel-Out pixel art for ALL 45 fighters x 3 forms
         across BOTH images/{prefix}jogador-sheet*.png AND Player 1 copies of images/{prefix}inimigo-sheet*.png!
         (In Z Legends 3, Player 1 t55..t99 actually reuse *_inimigo-sheet*.png for ~90%+ of their animations,
          so native_mod.py repoints t55..t99 to images/ml3-p1/f{fid}-m1/* while keeping t0..t44 CPU vanilla!)
      2. Saves unmodified Base copies to images/mod-sheets/base/ and pre-bakes Form 1/2/3 into
         images/ml3-p1/f{fid}-m{1,2,3}/ (exact dimensions, UVs, hotspots, collision boxes preserved!).
      3. Stamps personagem_select_sprite-sheet0.png:
           - cells 1..45    = signature Form 1 modded portraits (matches baked Form 1 sheets out of the box!)
           - cells 46..180  = all 135 modded DBZ portraits (45 x 3)
           - cells 181..225 = original Base portraits (for instant Base switching)
      4. Installs assets/mod-art/modded-legends-3-logo.png into images/ for the dedicated Main Menu logo sprite
         (NEVER overwrites t229[0] FREE BATTLE button!).
      5. Emits mod-roster.json (with bakedSheets map, sheet audit, atlasFrame/hudFrame, baseAtlasFrame/baseHudFrame)
         and mod-portraits/ PNGs."""
    import shutil

    roster = build_roster_dict()
    img_dir = root / 'images'
    atlas_path = img_dir / 'personagem_select_sprite-sheet0.png'
    out_dir = root / 'mod-portraits'
    out_dir.mkdir(parents=True, exist_ok=True)
    placed_frames: list[dict] = []

    repo_root = Path(__file__).resolve().parent
    custom_port_dir = repo_root / 'assets' / 'mod-art' / 'portraits'
    logo_src = repo_root / 'assets' / 'mod-art' / 'modded-legends-3-logo.png'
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

            base_cell = FIRST_BASE_BACKUP_FRAME + (fid - 1)
            bx, by = portrait_cell_pos(base_cell)
            if bx + CELL_W <= patched_atlas.width and by + CELL_H <= patched_atlas.height:
                patched_atlas.paste(base_tile, (bx, by))
                fighter['baseAtlasFrame'] = base_cell
                fighter['baseHudFrame'] = base_cell - 1
                placed_frames.append({
                    'kind': 'base-backup',
                    'id': f'f{fid}-base',
                    'fighterId': fid,
                    'formIdx': 0,
                    'frame': base_cell,
                    'x': bx, 'y': by, 'w': CELL_W, 'h': CELL_H,
                })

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

                if form['formIdx'] == 1:
                    sx, sy = portrait_cell_pos(fid)
                    if sx + CELL_W <= patched_atlas.width and sy + CELL_H <= patched_atlas.height:
                        patched_atlas.paste(p, (sx, sy))
                        form['defaultSlotPatched'] = True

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
            f"Patched images/personagem_select_sprite-sheet0.png in-place: "
            f"slots 1..45=Form 1, 46..180=all 135 DBZ mods, 181..225=Base backups "
            f"(custom_art={custom_used}, exact_rects={len(rects)}, total_placed={len(placed_frames)}).",
            flush=True,
        )
    else:
        print('Skipping mod portraits: personagem_select_sprite-sheet0.png not found.', flush=True)

    # Bake BOTH *_jogador-sheet*.png AND Player 1 dedicated copies of *_inimigo-sheet*.png!
    # In Z Legends 3, t55..t99 (Player 1) draw most of their combat animations from *_inimigo-sheet*.png,
    # so native_mod.py repoints t55..t99's frames from images/{prefix}inimigo-sheet*.png -> images/ml3-p1/f{fid}-m1/*
    # while leaving images/{prefix}inimigo-sheet*.png 100% vanilla for CPU opponents (t0..t44)!
    baked_map: dict[str, dict[str, str]] = {}
    p1_repoint_map: dict[str, dict[str, str]] = {}  # type_name -> { orig_rel -> m1_rel }
    overwritten_sheets: list[str] = []
    sheet_audit: list[dict] = []
    extra_bytes = 0
    alt_count = 0
    budget_bytes = int(MAX_ALT_SHEETS_MB * 1024 * 1024)
    p1_root = img_dir / 'ml3-p1'
    base_backup_dir = img_dir / 'mod-sheets' / 'base'

    if img_dir.is_dir():
        for fighter in roster['fighters']:
            fid = fighter['fighterId']
            tname = fighter['type']
            prefix = fighter['prefix']
            base_hair = fighter.get('baseHair', 'black')
            forms_by_idx = {fm['formIdx']: fm for fm in fighter['forms']}
            f1 = forms_by_idx.get(1)
            if not f1:
                continue
            p1_repoint_map[tname] = {}

            # 1) Direct in-place overwrite of Player 1 *_jogador-sheet*.png (with Base backup + Form 2/3 copies)
            for spath in sorted(img_dir.glob(f'{prefix}jogador-sheet*.png')):
                rel = f'images/{spath.name}'
                orig_kb = round(spath.stat().st_size / 1024, 1)
                with Image.open(spath) as orig_im:
                    orig_rgba = orig_im.convert('RGBA')
                w, h = orig_rgba.size
                entry: dict[str, str] = {}
                if extra_bytes < budget_bytes:
                    base_backup_dir.mkdir(parents=True, exist_ok=True)
                    base_dst = base_backup_dir / spath.name
                    shutil.copyfile(spath, base_dst)
                    entry['0'] = f'images/mod-sheets/base/{spath.name}'
                    extra_bytes += base_dst.stat().st_size
                    alt_count += 1
                mod1 = remap_sheet_image(orig_rgba, f1['paletteMode'], base_hair=base_hair)
                mod1.save(spath, format='PNG', compress_level=6)
                entry['1'] = rel
                overwritten_sheets.append(rel)
                for alt_idx in (2, 3):
                    fm = forms_by_idx.get(alt_idx)
                    if not fm or extra_bytes >= budget_bytes:
                        continue
                    alt_dir = p1_root / f'f{fid}-m{alt_idx}'
                    alt_dir.mkdir(parents=True, exist_ok=True)
                    alt_dst = alt_dir / spath.name
                    remap_sheet_image(orig_rgba, fm['paletteMode'], base_hair=base_hair).save(alt_dst, format='PNG', compress_level=6)
                    entry[str(alt_idx)] = f'images/ml3-p1/f{fid}-m{alt_idx}/{spath.name}'
                    extra_bytes += alt_dst.stat().st_size
                    alt_count += 1
                baked_map[rel] = entry
                sheet_audit.append({'fighter': fighter['label'], 'type': tname, 'kind': 'jogador', 'sheet': rel, 'size': [w, h], 'orig_kb': orig_kb, 'mod1_kb': round(spath.stat().st_size / 1024, 1)})

            # 2) Player 1 modded copies of *_inimigo-sheet*.png (CPU t0..t44 keeps the vanilla originals!)
            for spath in sorted(img_dir.glob(f'{prefix}inimigo-sheet*.png')):
                orig_rel = f'images/{spath.name}'
                orig_kb = round(spath.stat().st_size / 1024, 1)
                with Image.open(spath) as orig_im:
                    orig_rgba = orig_im.convert('RGBA')
                w, h = orig_rgba.size
                entry_in: dict[str, str] = {'0': orig_rel}

                # Always bake Form 1 so EVERY fighter's Player 1 animations are 100% modded!
                m1_dir = p1_root / f'f{fid}-m1'
                m1_dir.mkdir(parents=True, exist_ok=True)
                m1_dst = m1_dir / spath.name
                m1_rel = f'images/ml3-p1/f{fid}-m1/{spath.name}'
                remap_sheet_image(orig_rgba, f1['paletteMode'], base_hair=base_hair).save(m1_dst, format='PNG', compress_level=6)
                m1_size = m1_dst.stat().st_size
                extra_bytes += m1_size
                alt_count += 1
                entry_in['1'] = m1_rel
                p1_repoint_map[tname][orig_rel] = m1_rel

                for alt_idx in (2, 3):
                    fm = forms_by_idx.get(alt_idx)
                    if not fm or extra_bytes >= budget_bytes:
                        continue
                    alt_dir = p1_root / f'f{fid}-m{alt_idx}'
                    alt_dir.mkdir(parents=True, exist_ok=True)
                    alt_dst = alt_dir / spath.name
                    alt_rel = f'images/ml3-p1/f{fid}-m{alt_idx}/{spath.name}'
                    remap_sheet_image(orig_rgba, fm['paletteMode'], base_hair=base_hair).save(alt_dst, format='PNG', compress_level=6)
                    extra_bytes += alt_dst.stat().st_size
                    alt_count += 1
                    entry_in[str(alt_idx)] = alt_rel

                # Register under BOTH orig_rel (t236 preview / Base switch) AND m1_rel (repointed Player 1 t55..t99!)
                baked_map[orig_rel] = entry_in
                baked_map[m1_rel] = entry_in
                sheet_audit.append({'fighter': fighter['label'], 'type': tname, 'kind': 'inimigo->p1', 'sheet': orig_rel, 'p1_m1': m1_rel, 'size': [w, h], 'orig_kb': orig_kb, 'mod1_kb': round(m1_size / 1024, 1)})

        print(
            f"Baked 45x3 modded fighter spritesheets: {len(overwritten_sheets)} jogador sheets overwritten, "
            f"{sum(len(v) for v in p1_repoint_map.values())} inimigo->p1 Form 1 sheets created, "
            f"{alt_count} total extra sheets ({extra_bytes / (1024 * 1024):.1f} MB).",
            flush=True,
        )

    roster['bakedSheets'] = baked_map
    roster['p1RepointMap'] = p1_repoint_map
    roster['bakedStats'] = {
        'form1_overwritten': len(overwritten_sheets),
        'p1_inimigo_copies': sum(len(v) for v in p1_repoint_map.values()),
        'alt_sheets': alt_count,
        'alt_mb': round(extra_bytes / (1024 * 1024), 2),
        'default_form': 1,
        'overwritten_files': overwritten_sheets,
    }
    (root / 'sheet-audit.json').write_text(json.dumps(sheet_audit, indent=2) + '\n', encoding='utf-8')

    if logo_src.is_file():
        img_dir.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(logo_src, img_dir / 'modded_legends_3_logo.png')
        print('Installed images/modded_legends_3_logo.png.', flush=True)

    (root / 'mod-roster.json').write_text(json.dumps(roster, separators=(',', ':')) + '\n', encoding='utf-8')
    return counts, placed_frames
