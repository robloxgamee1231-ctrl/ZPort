"""Generate 135 real-art modded fighter portraits (45 fighters x 3 forms) + mod-roster.json.

Transforms the game's REAL hand-drawn 40x56 pixel portraits from personagem_select_sprite-sheet0.png
using targeted multi-stop material remapping, sel-out dark outlines, rim lighting, pixel aura
contours, floating angel halos, lightning arcs, and energy flare sparks — preserving 100% of the
original artist's linework, expressions, hair strands, shading, and Dragon Ball anatomy."""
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

# Kept for backward compatibility with older tooling checks.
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


def _is_skin_rgb(r: int, g: int, b: int) -> bool:
    mx = max(r, g, b)
    mn = min(r, g, b)
    if mx < 105 or mx - mn < 22:
        return False
    if r <= g or g <= b:
        return False
    # Typical warm anime peach skin tone band (excludes bright yellow/gold/orange armor where b is low).
    return b >= 92 and 28 <= (r - b) <= 118 and 10 <= (r - g) <= 95


def remap_portrait_pixels(tile: Image.Image, mode_name: str) -> Image.Image:
    """Targeted material-zone pixel remapper preserving real Z Legends 3 linework & skin."""
    pal = PALETTE_MODES[mode_name]
    dark = tuple(pal['dark'])
    mid = tuple(pal['mid'])
    lit = tuple(pal['lit'])
    trim = tuple(pal['trim'])
    outline = tuple(pal['outline'])
    keep_skin = bool(pal.get('keep_skin', True))
    split_r = pal.get('split_right')

    w, h = tile.size
    src = tile.convert('RGBA')
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    sp = src.load()
    op = out.load()

    for y in range(h):
        for x in range(w):
            r, g, b, a = sp[x, y]
            if a < 16:
                op[x, y] = (0, 0, 0, 0)
                continue
            lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
            mx = max(r, g, b)
            mn = min(r, g, b)
            sat = (mx - mn) / mx if mx > 0 else 0.0

            # 1) Rich tinted sel-out dark outlines (never blown out, never dead #000).
            if mx <= 34:
                op[x, y] = (*outline, a)
                continue
            # 2) Crisp bright sclera/teeth/eye-whites preserved!
            if lum > 0.90 and sat < 0.12:
                op[x, y] = (r, g, b, a)
                continue
            # 3) Natural warm peach human skin preserved when keep_skin=True.
            if keep_skin and _is_skin_rgb(r, g, b):
                op[x, y] = (r, g, b, a)
                continue

            # 4) Select fusion right half if split_right palette exists (GOGITO cyan/gold split!).
            m_col = mid
            l_col = lit
            if split_r and x >= w // 2:
                m_col = tuple(split_r['mid'])
                l_col = tuple(split_r['lit'])

            # 5) Remap vibrant accent/trim hues (high saturation warm gold/orange/red/pink) vs body/hair.
            if sat >= 0.45 and (r > b + 35) and not split_r:
                # Secondary accent trim ramp
                rgb = _lerp_rgb(dark, trim, lum * 1.15) if lum < 0.6 else _lerp_rgb(trim, l_col, (lum - 0.6) * 1.4)
            else:
                rgb = _lerp_rgb(dark, m_col, lum / 0.55) if lum < 0.55 else _lerp_rgb(m_col, l_col, (lum - 0.55) / 0.45)

            # Subtle contrast lift on real cel-shading bands
            op[x, y] = (max(0, min(255, rgb[0])), max(0, min(255, rgb[1])), max(0, min(255, rgb[2])), a)
    return out


def _apply_rim_and_aura(portrait: Image.Image, mode_name: str, aura1, aura2, fx: str, form_idx: int) -> Image.Image:
    """Stamp crisp 1px sel-out aura glow, top-left rim light, halo/lightning/sparks & corner brackets."""
    pal = PALETTE_MODES[mode_name]
    rim_rgb = tuple(pal['rim'])
    c1 = tuple(aura1)
    c2 = tuple(aura2)
    w, h = portrait.size

    r, g, b, alpha = portrait.split()
    opaque = alpha.point([255 if v >= 180 else 0 for v in range(256)])
    # 1px outer aura ring around real sprite silhouette
    n = ImageChops.offset(opaque, 0, -1); n.paste(0, (0, h - 1, w, h))
    s = ImageChops.offset(opaque, 0, 1);  s.paste(0, (0, 0, w, 1))
    e = ImageChops.offset(opaque, 1, 0);  e.paste(0, (0, 0, 1, h))
    w_sh = ImageChops.offset(opaque, -1, 0); w_sh.paste(0, (w - 1, 0, w, h))
    ring = ImageChops.subtract(
        ImageChops.lighter(ImageChops.lighter(n, s), ImageChops.lighter(e, w_sh)),
        opaque,
    )
    # 1px top-left inner rim light
    ul = ImageChops.lighter(
        ImageChops.subtract(opaque, ImageChops.offset(opaque, 1, 0)),
        ImageChops.subtract(opaque, ImageChops.offset(opaque, 0, 1)),
    )
    rgb = Image.merge('RGB', (r, g, b))
    rgb = Image.composite(Image.blend(rgb, Image.new('RGB', (w, h), rim_rgb), 0.30), rgb, ul)
    fg = rgb.convert('RGBA')
    fg.putalpha(alpha)

    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    # Subtle gradient energy backdrop behind the real fighter bust
    bp = out.load()
    for yy in range(h):
        t = yy / max(1, h - 1)
        bg_c = _lerp_rgb((8, 12, 22), _lerp_rgb(c2, (10, 10, 22), 0.62), t)
        for xx in range(w):
            bp[xx, yy] = (*bg_c, 225)
    # Diagonal subtle ki streaks
    for k in range(-1, 4):
        for step in range(h):
            sx = k * 11 + int(step * 0.35)
            sy = h - 1 - step
            if 0 <= sx < w and 0 <= sy < h:
                cur = bp[sx, sy]
                bp[sx, sy] = (*_lerp_rgb(cur[:3], c1, 0.22), 235)

    # Composite outer aura ring + real fighter portrait!
    aura_layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    aura_layer.paste((*c1, 210), mask=ring)
    out = Image.alpha_composite(out, aura_layer)
    out = Image.alpha_composite(out, fg)

    op = out.load()
    # Special VFX stamps by form type
    if fx == 'halo':
        for xx in range(w // 2 - 7, w // 2 + 8):
            if 0 <= xx < w:
                op[xx, 2] = (255, 232, 92, 240)
                if xx in (w // 2 - 7, w // 2 + 7):
                    op[xx, 3] = (255, 232, 92, 235)
                op[xx, 4] = (255, 214, 62, 210)
    elif fx == 'lightning':
        for lx, ly in (
            (3, 8), (4, 9), (3, 10), (4, 11), (5, 12),
            (w - 4, 14), (w - 5, 15), (w - 4, 16), (w - 5, 17),
            (5, 34), (4, 35), (5, 36), (w - 5, 32), (w - 6, 33), (w - 5, 34),
        ):
            if 0 <= lx < w and 0 <= ly < h:
                op[lx, ly] = (255, 255, 255, 245) if (lx + ly) % 2 == 0 else (*c1, 235)
    # Energy ki sparks on edges
    for sx, sy, col in (
        (2, 6, c1), (3, 18, c2), (w - 3, 7, c2), (w - 4, 21, c1),
        (3, 42, c1), (w - 4, 44, c2),
    ):
        if 0 <= sx < w and 0 <= sy < h:
            op[sx, sy] = (*col, 235)

    # Crisp corner rarity brackets (color-coded by form tier 1=cyan/accent, 2=c2, 3=gold)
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
    """Read exact (texture_rel_path, offx, offy, width, height) for t240 frames 0..45 straight from data.js."""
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


def build_form_portrait_from_tile(base: Image.Image, form: dict) -> Image.Image:
    remapped = remap_portrait_pixels(base, form['paletteMode'])
    return _apply_rim_and_aura(remapped, form['paletteMode'], form['aura1'], form['aura2'], form['fx'], form['formIdx'])


def build_form_portrait(atlas: Image.Image, fighter_id: int, form: dict) -> Image.Image:
    return build_form_portrait_from_tile(crop_select_tile(atlas, fighter_id), form)


def build_fan_sprites(root: Path, scale_map: dict[str, int] | None = None) -> tuple[dict[str, int], list[dict]]:
    """Generate mod-roster.json and all 135 real-art modded portraits (45 fighters x 3 forms)."""
    roster = build_roster_dict()
    (root / 'mod-roster.json').write_text(json.dumps(roster, separators=(',', ':')) + '\n', encoding='utf-8')

    atlas_path = root / 'images' / 'personagem_select_sprite-sheet0.png'
    out_dir = root / 'mod-portraits'
    out_dir.mkdir(parents=True, exist_ok=True)

    counts: dict[str, int] = {}
    if atlas_path.is_file():
        rects = _load_t240_rects(root)
        atlas_cache: dict[str, Image.Image] = {}
        with Image.open(atlas_path) as atlas:
            atlas_cache['images/personagem_select_sprite-sheet0.png'] = atlas.convert('RGBA')
        # Export original 45 portraits (form 0) + 135 modded portraits (forms 1..3) straight from real t240 rects!
        for fighter in roster['fighters']:
            fid = fighter['fighterId']
            base_tile = _crop_exact_tile(root, atlas_cache, rects, fid)
            base_tile.save(out_dir / f'{fid}-0.png', optimize=False)
            for form in fighter['forms']:
                p = build_form_portrait_from_tile(base_tile, form)
                p.save(out_dir / f"{fid}-{form['formIdx']}.png", optimize=False)
            counts[fighter['type']] = len(fighter['forms'])
        print(f"Generated {roster['fighterCount']} base + {roster['formCount']} real-art modded portraits in mod-portraits/ (exact_rects={len(rects)}).", flush=True)
    else:
        print('Skipping mod portraits: personagem_select_sprite-sheet0.png not found.', flush=True)

    return counts, []
