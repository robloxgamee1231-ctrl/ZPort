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


def build_fan_sprites(root: Path, scale_map: dict[str, int] | None = None) -> tuple[dict[str, int], list[dict]]:
    """Build-time Construct 2 atlas modder:
      1. Keeps personagem_select_sprite-sheet0.png cells 0..45 intact (Base 45 DBZ fighters).
      2. Bakes ALL 135 modded DBZ form portraits (45x3) directly into empty cells 46..180.
      3. Bakes ALL 24 JUS crossover portraits (6x4) from assets/jus/portraits/ into cells 181..204.
      4. Copies crossover_previews-sheet0.png & crossover_fighters-sheet0.png into images/.
      5. Emits mod-roster.json (with exact atlasFrame per form) and mod-portraits/ PNGs."""
    import shutil

    roster = build_roster_dict()
    atlas_path = root / 'images' / 'personagem_select_sprite-sheet0.png'
    out_dir = root / 'mod-portraits'
    out_dir.mkdir(parents=True, exist_ok=True)
    placed_frames: list[dict] = []

    repo_root = Path(__file__).resolve().parent
    jus_dir = repo_root / 'assets' / 'jus'
    jus_manifest_path = jus_dir / 'manifest.json'
    jus_manifest = json.loads(jus_manifest_path.read_text(encoding='utf-8')) if jus_manifest_path.is_file() else None

    counts: dict[str, int] = {}
    if atlas_path.is_file():
        rects = _load_t240_rects(root)
        atlas_cache: dict[str, Image.Image] = {}
        with Image.open(atlas_path) as atlas_im:
            base_atlas = atlas_im.convert('RGBA')
            atlas_cache['images/personagem_select_sprite-sheet0.png'] = base_atlas
            patched_atlas = base_atlas.copy()

        # 1) Bake all 135 modded DBZ portraits directly into cells 46..180 of personagem_select_sprite-sheet0.png!
        next_cell = FIRST_MOD_FRAME
        for fighter in roster['fighters']:
            fid = fighter['fighterId']
            base_hair = fighter.get('baseHair', 'black')
            base_tile = _crop_exact_tile(root, atlas_cache, rects, fid)
            base_tile.save(out_dir / f'{fid}-0.png', optimize=False)
            for form in fighter['forms']:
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

        # 2) Bake all 24 JUS crossover portraits (6 fighters x 4 forms) into empty cells 181..204!
        xo_placed = 0
        if jus_manifest and isinstance(jus_manifest.get('fighters'), list):
            for cf in jus_manifest['fighters']:
                for fm in cf.get('forms', []):
                    rel_p = fm.get('portrait', '')
                    src_p = repo_root / rel_p if rel_p else None
                    if not src_p or not src_p.is_file():
                        continue
                    cell = int(fm.get('atlasFrame', next_cell))
                    px, py = portrait_cell_pos(cell)
                    if px + CELL_W <= patched_atlas.width and py + CELL_H <= patched_atlas.height:
                        with Image.open(src_p) as pim:
                            tile = pim.convert('RGBA')
                            if tile.size != (CELL_W, CELL_H):
                                tile = tile.resize((CELL_W, CELL_H), Image.NEAREST)
                            patched_atlas.paste(tile, (px, py))
                        placed_frames.append({
                            'kind': 'crossover',
                            'id': fm['id'],
                            'crossoverId': cf['id'],
                            'formIdx': fm['formIdx'],
                            'frame': cell,
                            't414Frame': fm.get('t414Frame', xo_placed),
                            'x': px, 'y': py, 'w': CELL_W, 'h': CELL_H,
                        })
                        xo_placed += 1
                        next_cell = max(next_cell, cell + 1)

        # Write the REAL patched atlas back in-place (exact filename, exact 1024x1024 dimensions!).
        patched_atlas.save(atlas_path, optimize=True)
        print(
            f"Patched images/personagem_select_sprite-sheet0.png in-place: "
            f"{roster['fighterCount']} base + {roster['formCount']} DBZ mod frames + {xo_placed} JUS crossover frames "
            f"(exact_rects={len(rects)}, total_placed={len(placed_frames)}).",
            flush=True,
        )
    else:
        print('Skipping mod portraits: personagem_select_sprite-sheet0.png not found.', flush=True)

    # 3) Copy JUS animated preview & fighter sprite sheets directly into staging/images/!
    if jus_manifest:
        img_dir = root / 'images'
        img_dir.mkdir(parents=True, exist_ok=True)
        for sheet_name in ('crossover_previews-sheet0.png', 'crossover_fighters-sheet0.png'):
            src_sheet = jus_dir / sheet_name
            if src_sheet.is_file():
                shutil.copyfile(src_sheet, img_dir / sheet_name)
        dst_jus = root / 'assets' / 'jus'
        dst_jus.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(jus_manifest_path, dst_jus / 'manifest.json')
        print('Installed crossover_previews-sheet0.png, crossover_fighters-sheet0.png, and assets/jus/manifest.json.', flush=True)

    (root / 'mod-roster.json').write_text(json.dumps(roster, separators=(',', ':')) + '\n', encoding='utf-8')
    return counts, placed_frames
