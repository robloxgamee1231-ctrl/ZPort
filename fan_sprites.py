"""Create real pixel-art modded fighter sprite sheets and portraits from the game's own assets."""
from pathlib import Path
from PIL import Image, ImageChops

LEGACY_PREFIXES = ('gogetassjblue_', 'vegettossjblue_')

# Exact personagem_select_sprite-sheet0.png cell geometry (1024x1024 atlas, verified from select-layout.json).
CELL_W = 40
CELL_H = 56
STEP_X = 42
STEP_Y = 58
COLS = 24


def _range_mask(band: Image.Image, lo: int, hi: int) -> Image.Image:
    lut = [255 if lo <= x <= hi else 0 for x in range(256)]
    return band.point(lut)


def _hue_ranges_mask(h: Image.Image, ranges) -> Image.Image:
    lut = [0] * 256
    for lo, hi in ranges:
        for x in range(max(0, lo), min(255, hi) + 1):
            lut[x] = 255
    return h.point(lut)


def _build_zone_mask(h, s, v, h_ranges=None, s_range=(0, 255), v_range=(0, 255)):
    mask = _range_mask(s, s_range[0], s_range[1])
    mask = ImageChops.multiply(mask, _range_mask(v, v_range[0], v_range[1]))
    if h_ranges is not None:
        mask = ImageChops.multiply(mask, _hue_ranges_mask(h, h_ranges))
    return mask


def _remap_band(band: Image.Image, fn) -> Image.Image:
    return band.point([max(0, min(255, int(round(fn(x))))) for x in range(256)])


def _apply_zones(image: Image.Image, zones, protect_skin=True, protect_outline=True) -> Image.Image:
    """Apply ordered HSV pixel-art palette zones via C-level Pillow LUTs, preserving alpha & outlines."""
    rgba = image.convert('RGBA')
    r, g, b, alpha = rgba.split()
    rgb = Image.merge('RGB', (r, g, b))
    h, s, v = rgb.convert('HSV').split()

    # Keep pure dark pixel-art outlines untouched.
    blocked = _range_mask(v, 0, 36) if protect_outline else Image.new('L', image.size, 0)
    # Keep natural human/Saiyan warm peach skin tones untouched when requested.
    if protect_skin:
        skin = _build_zone_mask(h, s, v, h_ranges=[(6, 30)], s_range=(35, 178), v_range=(95, 255))
        blocked = ImageChops.lighter(blocked, skin)

    h_out = h.copy()
    s_out = s.copy()
    v_out = v.copy()
    changed = Image.new('L', image.size, 0)
    claimed = blocked.copy()

    for zone in zones:
        raw_mask = _build_zone_mask(
            h, s, v,
            h_ranges=zone.get('h_ranges'),
            s_range=zone.get('s_range', (0, 255)),
            v_range=zone.get('v_range', (0, 255)),
        )
        # First matching zone claims the pixel so zones never fight or bleed over each other.
        mask = ImageChops.subtract(raw_mask, claimed)
        if 'h_fn' in zone:
            h_out.paste(_remap_band(h, zone['h_fn']), (0, 0), mask)
        elif 'h_set' in zone:
            val = zone['h_set'] % 256
            h_out.paste(Image.new('L', image.size, val), (0, 0), mask)
        if 's_fn' in zone:
            s_out.paste(_remap_band(s, zone['s_fn']), (0, 0), mask)
        elif 's_set' in zone:
            s_out.paste(Image.new('L', image.size, max(0, min(255, int(zone['s_set'])))), (0, 0), mask)
        if 'v_fn' in zone:
            v_out.paste(_remap_band(v, zone['v_fn']), (0, 0), mask)
        elif 'v_set' in zone:
            v_out.paste(Image.new('L', image.size, max(0, min(255, int(zone['v_set'])))), (0, 0), mask)
        claimed = ImageChops.lighter(claimed, mask)
        changed = ImageChops.lighter(changed, mask)

    recolored = Image.merge('HSV', (h_out, s_out, v_out)).convert('RGB')
    result = Image.composite(recolored, rgb, changed).convert('RGBA')
    result.putalpha(alpha)
    return result


def tint_purple(image: Image.Image) -> Image.Image:
    """Recolor saturated cyan/blue pixels only (Lol & Ndx fan costumes)."""
    return _apply_zones(image, [
        {
            'h_ranges': [(115, 175)],
            's_range': (70, 255),
            'v_range': (0, 255),
            'h_fn': lambda x: 188 + (x - 115) * 0.30,
        }
    ], protect_skin=False, protect_outline=False)


def tint_gogito(image: Image.Image) -> Image.Image:
    """Gogito fusion palette: cosmic royal violet-navy clothes, electric cyan-gold hair & aura, 24K gold trim."""
    return _apply_zones(image, [
        # Deep blue clothing/gi/gloves -> cosmic royal violet-navy.
        {
            'h_ranges': [(140, 178)],
            's_range': (60, 255),
            'v_range': (37, 175),
            'h_fn': lambda x: 196 + (x - 140) * 0.28,
            's_fn': lambda x: x * 1.08,
        },
        # Bright cyan/blue SSJ Blue hair & energy aura -> electric cosmic cyan-turquoise highlights.
        {
            'h_ranges': [(112, 148)],
            's_range': (60, 255),
            'v_range': (176, 255),
            'h_fn': lambda x: 122 + (x - 112) * 0.48,
            's_fn': lambda x: x * 1.12,
            'v_fn': lambda x: x * 1.10,
        },
        # Saturated orange/amber vest trim & sash -> richer metallic 24K gold (skin protected).
        {
            'h_ranges': [(20, 42)],
            's_range': (190, 255),
            'v_range': (60, 255),
            'h_fn': lambda x: 32 + (x - 20) * 0.35,
            'v_fn': lambda x: x * 1.10,
        },
    ], protect_skin=True, protect_outline=True)


def tint_ue_vegito(image: Image.Image) -> Image.Image:
    """Ultra Ego Vegito: royal magenta-purple Destruction hair/aura, obsidian-violet gi, bright gold trim."""
    return _apply_zones(image, [
        # Bright cyan/blue hair & aura -> Destruction purple-magenta.
        {
            'h_ranges': [(110, 178)],
            's_range': (60, 255),
            'v_range': (135, 255),
            'h_fn': lambda x: 202 + (x - 110) * 0.22,
            's_fn': lambda x: x * 1.18,
            'v_fn': lambda x: x * 1.02,
        },
        # Dark blue gi/pants -> deep obsidian-indigo.
        {
            'h_ranges': [(135, 185)],
            's_range': (55, 255),
            'v_range': (37, 134),
            'h_set': 198,
            's_fn': lambda x: x * 0.72,
            'v_fn': lambda x: x * 0.72,
        },
        # Gold/amber belt & trim -> pale platinum-gold.
        {
            'h_ranges': [(18, 45)],
            's_range': (185, 255),
            'h_set': 34,
            's_fn': lambda x: x * 0.85,
            'v_fn': lambda x: x * 1.12,
        },
    ], protect_skin=True, protect_outline=True)


def tint_ue_gogeta(image: Image.Image) -> Image.Image:
    """Ultra Ego Gogeta: vivid Destruction magenta-violet hair, obsidian plum vest, crimson-gold pads."""
    return _apply_zones(image, [
        {
            'h_ranges': [(110, 178)],
            's_range': (60, 255),
            'v_range': (125, 255),
            'h_fn': lambda x: 208 + (x - 110) * 0.24,
            's_fn': lambda x: x * 1.24,
            'v_fn': lambda x: x * 1.02,
        },
        {
            'h_ranges': [(135, 185)],
            's_range': (50, 255),
            'v_range': (37, 124),
            'h_set': 205,
            's_fn': lambda x: x * 0.80,
            'v_fn': lambda x: x * 0.66,
        },
        {
            'h_ranges': [(18, 45)],
            's_range': (185, 255),
            'h_set': 18,
            's_fn': lambda x: x * 1.10,
            'v_fn': lambda x: x * 1.05,
        },
    ], protect_skin=True, protect_outline=True)


def tint_black_frieza(image: Image.Image) -> Image.Image:
    """Black Frieza: metallic jet-black/charcoal bio-body with dark imperial chrome-violet armor gems."""
    return _apply_zones(image, [
        # White/silver body plating -> glossy obsidian charcoal (preserve shading contrast).
        {
            's_range': (0, 48),
            'v_range': (135, 255),
            'h_set': 194,
            's_set': 18,
            'v_fn': lambda x: 26 + (x - 135) * 0.42,
        },
        # Mid-gray body shading -> deep gunmetal black.
        {
            's_range': (0, 52),
            'v_range': (50, 134),
            'h_set': 194,
            's_set': 22,
            'v_fn': lambda x: 18 + (x - 50) * 0.30,
        },
        # Purple bio-gems/dome -> dark chrome-violet.
        {
            'h_ranges': [(175, 228)],
            's_range': (45, 255),
            'h_fn': lambda x: 198 + (x - 175) * 0.25,
            's_fn': lambda x: x * 0.82,
            'v_fn': lambda x: x * 0.62,
        },
    ], protect_skin=False, protect_outline=True)


def tint_golden_cooler(image: Image.Image) -> Image.Image:
    """Golden Cooler: 24K metallic gold armor plates & deep royal bronze-gold body, preserving red eyes."""
    return _apply_zones(image, [
        # Keep crimson eyes crisp by putting them first with identity transform.
        {
            'h_ranges': [(0, 10), (242, 255)],
            's_range': (150, 255),
            'v_range': (120, 255),
            's_fn': lambda x: x * 1.15,
            'v_fn': lambda x: x * 1.08,
        },
        # White/silver armor mask & plates (including shaded mid-tones) -> rich 24K metallic gold.
        {
            's_range': (0, 50),
            'v_range': (60, 255),
            'h_set': 33,
            's_set': 190,
            'v_fn': lambda x: x * 1.02,
        },
        # Purple body -> royal amber-bronze.
        {
            'h_ranges': [(168, 236)],
            's_range': (38, 255),
            'h_fn': lambda x: 22 + (x - 168) * 0.16,
            's_fn': lambda x: x * 1.15,
            'v_fn': lambda x: x * 0.96,
        },
    ], protect_skin=False, protect_outline=True)


def tint_shadow_ui_goku(image: Image.Image) -> Image.Image:
    """Shadow UI Goku: icy spectral cyan-silver hair, midnight slate-black gi, cobalt shadow boots/belt."""
    return _apply_zones(image, [
        # Orange gi -> midnight shadow slate.
        {
            'h_ranges': [(8, 34)],
            's_range': (180, 255),
            'h_set': 156,
            's_fn': lambda x: x * 0.36,
            'v_fn': lambda x: x * 0.44,
        },
        # Blue undershirt/sash/boots -> electric shadow cobalt.
        {
            'h_ranges': [(130, 180)],
            's_range': (60, 255),
            'h_set': 158,
            's_fn': lambda x: x * 1.22,
            'v_fn': lambda x: x * 0.86,
        },
        # Silver/white UI hair & aura -> spectral cyan-silver.
        {
            's_range': (0, 46),
            'v_range': (165, 255),
            'h_set': 134,
            's_set': 88,
            'v_fn': lambda x: x * 1.04,
        },
    ], protect_skin=True, protect_outline=True)


def tint_ssj5_goku(image: Image.Image) -> Image.Image:
    """SSJ5 Goku: radiant silver-platinum fur & hair, steel-slate gi, natural skin & vivid red eyes."""
    return _apply_zones(image, [
        # Red/crimson/orange fur, tail & warm aura -> platinum silver.
        {
            'h_ranges': [(0, 32), (234, 255)],
            's_range': (95, 255),
            's_fn': lambda x: x * 0.14,
            'v_fn': lambda x: min(255, x * 1.18 + 20),
        },
        # Gold/yellow hair & sash -> moonlight white-silver.
        {
            'h_ranges': [(25, 50)],
            's_range': (145, 255),
            's_fn': lambda x: x * 0.16,
            'v_fn': lambda x: min(255, x * 1.15 + 14),
        },
        # Blue gi/pants -> gunmetal silver-slate.
        {
            'h_ranges': [(128, 182)],
            's_range': (55, 255),
            'h_set': 152,
            's_fn': lambda x: x * 0.30,
            'v_fn': lambda x: x * 0.88,
        },
    ], protect_skin=True, protect_outline=True)


def tint_broly_berserk(image: Image.Image) -> Image.Image:
    """Broly Berserk: furious crimson-red hair & aura, obsidian-red sash, molten bronze-gold armor."""
    return _apply_zones(image, [
        # Lime/green hair & berserk aura -> blazing crimson red.
        {
            'h_ranges': [(46, 114)],
            's_range': (62, 255),
            'h_fn': lambda x: 2 + (x - 46) * 0.14,
            's_fn': lambda x: x * 1.24,
            'v_fn': lambda x: x * 1.06,
        },
        # Red sash/cape -> charred obsidian crimson.
        {
            'h_ranges': [(0, 14), (234, 255)],
            's_range': (100, 255),
            'h_set': 248,
            's_fn': lambda x: x * 0.92,
            'v_fn': lambda x: x * 0.62,
        },
        # Gold/amber hair & trim -> molten dark bronze. (Note: red/purple/gray checks stay crisp.)
        {
            'h_ranges': [(22, 46)],
            's_range': (178, 255),
            'h_set': 26,
            's_fn': lambda x: x * 1.12,
            'v_fn': lambda x: x * 0.90,
        },
    ], protect_skin=True, protect_outline=True)


def tint_xeno_goku_black(image: Image.Image) -> Image.Image:
    """Xeno Goku Black: neon scarlet-crimson hair & energy, blood-black gi, vivid crimson sash."""
    return _apply_zones(image, [
        # Pink Rosé hair & blade -> neon crimson-scarlet.
        {
            'h_ranges': [(204, 252)],
            's_range': (55, 255),
            'h_set': 246,
            's_fn': lambda x: x * 1.30,
            'v_fn': lambda x: x * 1.06,
        },
        # Charcoal/gray gi -> blood-black obsidian.
        {
            's_range': (0, 56),
            'v_range': (40, 145),
            'h_set': 246,
            's_set': 52,
            'v_fn': lambda x: x * 0.62,
        },
        # Sash/red accents -> blazing scarlet.
        {
            'h_ranges': [(0, 18), (234, 255)],
            's_range': (120, 255),
            's_fn': lambda x: x * 1.24,
            'v_fn': lambda x: x * 1.08,
        },
    ], protect_skin=True, protect_outline=True)


def tint_gohan_beast_max(image: Image.Image) -> Image.Image:
    """Gohan Beast Max: platinum-crimson hair glow, royal midnight violet gi, electric scarlet accents."""
    return _apply_zones(image, [
        # Silver/white Beast hair -> blinding platinum with crimson hint.
        {
            's_range': (0, 44),
            'v_range': (172, 255),
            'h_set': 248,
            's_set': 34,
            'v_fn': lambda x: min(255, x * 1.08),
        },
        # Purple gi -> deep royal midnight violet.
        {
            'h_ranges': [(174, 222)],
            's_range': (44, 255),
            'h_set': 198,
            's_fn': lambda x: x * 1.20,
            'v_fn': lambda x: x * 0.64,
        },
        # Red sash/eyes -> blazing scarlet.
        {
            'h_ranges': [(0, 16), (234, 255)],
            's_range': (95, 255),
            'h_set': 250,
            's_fn': lambda x: x * 1.28,
            'v_fn': lambda x: x * 1.15,
        },
    ], protect_skin=True, protect_outline=True)


def tint_kaioken_100(image: Image.Image) -> Image.Image:
    """Kaioken x100 Goku: fiery crimson-amber hair/aura, deep scarlet gi, blood-navy boots & belt."""
    return _apply_zones(image, [
        # Yellow/gold SSJ hair -> fiery crimson-amber Kaioken aura.
        {
            'h_ranges': [(26, 58)],
            's_range': (108, 255),
            'h_fn': lambda x: 3 + (x - 26) * 0.35,
            's_fn': lambda x: x * 1.26,
            'v_fn': lambda x: x * 1.08,
        },
        # Orange gi -> deep Kaioken scarlet.
        {
            'h_ranges': [(8, 28)],
            's_range': (184, 255),
            'h_set': 253,
            's_fn': lambda x: x * 1.20,
            'v_fn': lambda x: x * 0.78,
        },
        # Blue sash/undershirt/boots -> dark blood-navy.
        {
            'h_ranges': [(128, 182)],
            's_range': (58, 255),
            'h_set': 228,
            's_fn': lambda x: x * 0.78,
            'v_fn': lambda x: x * 0.58,
        },
    ], protect_skin=True, protect_outline=True)


def tint_void_jiren(image: Image.Image) -> Image.Image:
    """Void Jiren: void obsidian-indigo suit with cool slate-silver skin shading."""
    return _apply_zones(image, [
        # Red Pride Trooper suit -> void obsidian-indigo.
        {
            'h_ranges': [(0, 18), (228, 255)],
            's_range': (88, 255),
            'h_set': 194,
            's_fn': lambda x: x * 0.88,
            'v_fn': lambda x: x * 0.44,
        },
        # Gray alien skin -> cool cosmic slate-silver.
        {
            's_range': (0, 44),
            'v_range': (72, 225),
            'h_set': 162,
            's_set': 42,
            'v_fn': lambda x: x * 0.96,
        },
    ], protect_skin=False, protect_outline=True)


def tint_shadow_trunks(image: Image.Image) -> Image.Image:
    """Shadow Trunks: spectral Spirit-Sword cyan hair & shadow onyx-charcoal jacket."""
    return _apply_zones(image, [
        # Yellow/gold SSJ hair -> spectral electric cyan-blue.
        {
            'h_ranges': [(26, 58)],
            's_range': (108, 255),
            'h_fn': lambda x: 128 + (x - 26) * 0.45,
            's_fn': lambda x: x * 1.22,
            'v_fn': lambda x: x * 1.08,
        },
        # Blue Capsule Corp jacket -> shadow onyx-charcoal.
        {
            'h_ranges': [(130, 184)],
            's_range': (50, 255),
            'h_set': 155,
            's_fn': lambda x: x * 0.28,
            'v_fn': lambda x: x * 0.44,
        },
        # Lavender/purple hair variant -> deep midnight ice-blue.
        {
            'h_ranges': [(174, 222)],
            's_range': (35, 255),
            'h_set': 156,
            's_fn': lambda x: x * 1.12,
            'v_fn': lambda x: x * 0.72,
        },
    ], protect_skin=True, protect_outline=True)


TINT_FUNCS = {
    'gogito-fusion': tint_gogito,
    'purple': tint_purple,
    'ue-vegito': tint_ue_vegito,
    'ue-gogeta': tint_ue_gogeta,
    'black-frieza': tint_black_frieza,
    'golden-cooler': tint_golden_cooler,
    'shadow-ui-goku': tint_shadow_ui_goku,
    'ssj5-goku': tint_ssj5_goku,
    'broly-ssj4-berserk': tint_broly_berserk,
    'xeno-goku-black': tint_xeno_goku_black,
    'gohan-beast-max': tint_gohan_beast_max,
    'kaioken-100': tint_kaioken_100,
    'void-jiren': tint_void_jiren,
    'shadow-trunks': tint_shadow_trunks,
}

# (mod_id, base_fighter_id, mode, out_subdir, prefixes, spark_rgb_pair, corner_rgb)
MOD_FIGHTERS = [
    ('gogito', 2, 'gogito-fusion', 'gogito', ('gogetassjblue_', 'vegettossjblue_'), ((110, 242, 255), (255, 210, 77)), (110, 242, 255)),
    ('lol', 3, 'purple', '', ('vegettossjblue_',), ((198, 128, 255), (150, 92, 255)), (192, 107, 255)),
    ('ndx', 2, 'purple', '', ('gogetassjblue_',), ((198, 128, 255), (150, 92, 255)), (192, 107, 255)),
    ('ue-vegito', 3, 'ue-vegito', 'ue-vegito', ('vegettossjblue_',), ((210, 98, 255), (160, 62, 235)), (192, 107, 255)),
    ('ue-gogeta', 2, 'ue-gogeta', 'ue-gogeta', ('gogetassjblue_',), ((226, 86, 255), (255, 198, 92)), (184, 92, 255)),
    ('black-frieza', 35, 'black-frieza', 'black-frieza', ('freeza_',), ((170, 140, 255), (96, 82, 138)), (163, 137, 255)),
    ('golden-cooler', 41, 'golden-cooler', 'golden-cooler', ('cooler_',), ((255, 218, 88), (255, 174, 42)), (255, 210, 77)),
    ('shadow-ui-goku', 1, 'shadow-ui-goku', 'shadow-ui-goku', ('gokuui_',), ((148, 218, 255), (92, 132, 255)), (153, 184, 255)),
    ('ssj5-goku', 45, 'ssj5-goku', 'ssj5-goku', ('gokugt_',), ((242, 246, 255), (176, 194, 224)), (232, 237, 247)),
    ('broly-ssj4-berserk', 9, 'broly-ssj4-berserk', 'broly-ssj4-berserk', ('brolyz_',), ((255, 76, 76), (255, 152, 62)), (255, 82, 82)),
    ('xeno-goku-black', 19, 'xeno-goku-black', 'xeno-goku-black', ('gokublackrose_',), ((255, 82, 178), (255, 42, 92)), (255, 110, 199)),
    ('gohan-beast-max', 15, 'gohan-beast-max', 'gohan-beast-max', ('gohanbeast_',), ((255, 108, 128), (242, 240, 255)), (255, 122, 122)),
    ('kaioken-100', 18, 'kaioken-100', 'kaioken-100', ('gokussj_',), ((255, 58, 58), (255, 184, 64)), (255, 59, 59)),
    ('void-jiren', 22, 'void-jiren', 'void-jiren', ('jiren_',), ((255, 92, 132), (144, 102, 255)), (255, 107, 107)),
    ('shadow-trunks', 20, 'shadow-trunks', 'shadow-trunks', ('miraitrunks_',), ((84, 230, 255), (168, 248, 255)), (84, 230, 255)),
]

# Backward-compatible tuple view for tests and cross-checks.
MOD_PORTRAITS = [(m[0], m[1], m[2], 0, 100, 100, 100) for m in MOD_FIGHTERS]


def crop_select_tile(atlas: Image.Image, fighter_id: int) -> Image.Image:
    """Crop one 40x56 pixel portrait cell from personagem_select_sprite-sheet0.png."""
    x = (fighter_id % COLS) * STEP_X + 1
    y = (fighter_id // COLS) * STEP_Y + 1
    return atlas.crop((x, y, x + CELL_W, y + CELL_H)).convert('RGBA')


def _add_pixel_aura(portrait: Image.Image, sparks, corner_rgb) -> Image.Image:
    """Stamp crisp 1-pixel arcade ki sparks on transparent pixels, inner rim shadow, and 2px corner ticks."""
    out = portrait.copy()
    w, h = out.size
    c1, c2 = sparks
    spark_coords = [
        (3, 5, c1, 235), (4, 6, c2, 195), (w - 4, 5, c2, 235), (w - 5, 7, c1, 195),
        (2, 18, c2, 210), (w - 3, 21, c1, 210), (5, 11, c1, 200), (w - 6, 13, c2, 200),
        (3, 33, c1, 190), (w - 4, 36, c2, 190), (7, 3, c2, 220), (w - 8, 3, c1, 220),
        (6, 2, c1, 175), (w - 7, 2, c2, 175),
    ]
    for sx, sy, rgb, a in spark_coords:
        if 0 <= sx < w and 0 <= sy < h and out.getpixel((sx, sy))[3] == 0:
            out.putpixel((sx, sy), (*rgb, a))
    # Subtle 1px top accent shimmer on empty top edge pixels + dark bottom rim for crisp arcade slot contrast.
    for x in range(3, w - 3):
        if out.getpixel((x, 0))[3] == 0:
            out.putpixel((x, 0), (*(c1 if x < w // 2 else c2), 140))
        if out.getpixel((x, h - 1))[3] == 0:
            out.putpixel((x, h - 1), (8, 12, 22, 175))
    # Crisp 2px arcade pixel corner brackets (non-destructive border framing).
    corner = (*corner_rgb, 235)
    for cx, cy in (
        (0, 0), (1, 0), (0, 1),
        (w - 1, 0), (w - 2, 0), (w - 1, 1),
        (0, h - 1), (1, h - 1), (0, h - 2),
        (w - 1, h - 1), (w - 2, h - 1), (w - 1, h - 2),
    ):
        out.putpixel((cx, cy), corner)
    return out


def build_mod_portrait(
    atlas: Image.Image,
    mode: str,
    fighter_id: int,
    sparks=((110, 242, 255), (255, 210, 77)),
    corner_rgb=(110, 242, 255),
) -> Image.Image:
    tint_fn = TINT_FUNCS[mode]
    if mode == 'gogito-fusion':
        # Real pixel-art split fusion: left half Gogeta Blue (2), right half Vegito Blue (3).
        left = tint_fn(crop_select_tile(atlas, 2)).crop((0, 0, CELL_W // 2, CELL_H))
        right = tint_fn(crop_select_tile(atlas, 3)).crop((CELL_W // 2, 0, CELL_W, CELL_H))
        out = Image.new('RGBA', (CELL_W, CELL_H), (0, 0, 0, 0))
        out.paste(left, (0, 0))
        out.paste(right, (CELL_W // 2, 0))
        # Crisp 1px cosmic cyan-gold fusion seam down the center.
        for y in range(CELL_H):
            seam_color = (110, 242, 255, 210) if y % 2 == 0 else (255, 210, 77, 195)
            out.putpixel((CELL_W // 2, y), seam_color)
        return _add_pixel_aura(out, sparks, corner_rgb)
    base = tint_fn(crop_select_tile(atlas, fighter_id))
    return _add_pixel_aura(base, sparks, corner_rgb)


FIRST_MOD_FRAME = 46


def portrait_cell_pos(frame_id: int) -> tuple[int, int]:
    """Return (x, y) top-left coordinate of a 40x56 frame inside personagem_select_sprite-sheet0.png."""
    return ((frame_id % COLS) * STEP_X + 1, (frame_id // COLS) * STEP_Y + 1)


def patch_select_atlas(atlas: Image.Image, portraits: list[tuple[str, Image.Image]]) -> tuple[Image.Image, list[dict]]:
    """Paste modded pixel-art portraits into unused frames 46..60 of the real 1024x1024 Character Select atlas."""
    out = atlas.convert('RGBA').copy()
    w, h = out.size
    placed = []
    for idx, (mod_id, portrait) in enumerate(portraits):
        frame_id = FIRST_MOD_FRAME + idx
        x, y = portrait_cell_pos(frame_id)
        if x + CELL_W > w or y + CELL_H > h:
            raise ValueError(f'Mod portrait frame {frame_id} ({mod_id}) exceeds atlas bounds {w}x{h}')
        tile = portrait.convert('RGBA')
        if tile.size != (CELL_W, CELL_H):
            raise ValueError(f'Mod portrait {mod_id} has size {tile.size}, expected {(CELL_W, CELL_H)}')
        # Clear cell first so stale alpha never bleeds behind, then write exact pixels.
        out.paste(Image.new('RGBA', (CELL_W, CELL_H), (0, 0, 0, 0)), (x, y))
        out.paste(tile, (x, y))
        placed.append({'frame': frame_id, 'id': mod_id, 'x': x, 'y': y, 'w': CELL_W, 'h': CELL_H})
    return out, placed


def build_mod_portraits(root: Path, patch_atlas: bool = True) -> tuple[int, list[dict]]:
    atlas_path = root / 'images' / 'personagem_select_sprite-sheet0.png'
    if not atlas_path.is_file():
        print('Skipping mod portraits: personagem_select_sprite-sheet0.png not found.', flush=True)
        return 0, []
    out_dir = root / 'mod-portraits'
    out_dir.mkdir(exist_ok=True)
    rendered: list[tuple[str, Image.Image]] = []
    with Image.open(atlas_path) as atlas:
        atlas_rgba = atlas.convert('RGBA')
        for mod_id, fighter_id, mode, _, _, sparks, corner_rgb in MOD_FIGHTERS:
            portrait = build_mod_portrait(atlas_rgba, mode, fighter_id, sparks=sparks, corner_rgb=corner_rgb)
            portrait.save(out_dir / f'{mod_id}.png', optimize=False)
            rendered.append((mod_id, portrait))
        placed: list[dict] = []
        if patch_atlas:
            patched, placed = patch_select_atlas(atlas_rgba, rendered)
        else:
            patched = None
    if patched is not None:
        patched.save(atlas_path, optimize=False, compress_level=4)
        print(f'Patched {len(placed)} modded fighter portraits directly into personagem_select_sprite-sheet0.png (frames {FIRST_MOD_FRAME}..{FIRST_MOD_FRAME + len(placed) - 1}).', flush=True)
    print(f'Created {len(MOD_FIGHTERS)} real pixel-art modded portraits in mod-portraits/.', flush=True)
    return len(MOD_FIGHTERS), placed


def find_fighter_sheets(source_dir: Path, prefixes) -> list[Path]:
    return sorted(
        p for p in source_dir.glob('*.png')
        if any(p.name.startswith(pref + 'inimigo-') or p.name.startswith(pref + 'jogador-') for pref in prefixes)
    )


def build_fan_sprites(root: Path) -> tuple[dict[str, int], list[dict]]:
    """Bake real pixel-art PNG sprite sheets for all 15 modded fighters directly from game sheets."""
    source_dir = root / 'images'
    output_dir = root / 'fan-sprites'
    output_dir.mkdir(exist_ok=True)

    # Guard legacy fusion set (10 sheets across Gogeta Blue + Vegito Blue).
    legacy_paths = find_fighter_sheets(source_dir, LEGACY_PREFIXES)
    if len(legacy_paths) != 10:
        raise ValueError(f'Expected 10 fusion sprite sheets, found {len(legacy_paths)}')

    counts: dict[str, int] = {}
    for mod_id, _, mode, out_subdir, prefixes, _, _ in MOD_FIGHTERS:
        sheets = find_fighter_sheets(source_dir, prefixes)
        if not sheets:
            raise ValueError(f'No source sprite sheets found for mod "{mod_id}" (prefixes={prefixes})')
        target_dir = output_dir / out_subdir if out_subdir else output_dir
        target_dir.mkdir(parents=True, exist_ok=True)
        tint_fn = TINT_FUNCS[mode]
        for path in sheets:
            dest = target_dir / path.name
            with Image.open(path) as image:
                tint_fn(image).save(dest, optimize=False, compress_level=4)
        counts[mod_id] = len(sheets)
        print(f'  {mod_id}: baked {len(sheets)} pixel-art sheets -> {target_dir.relative_to(root)}/', flush=True)

    portrait_count, placed = build_mod_portraits(root, patch_atlas=True)
    total_sheets = sum(counts.values())
    print(f'Created {total_sheets} real pixel-art modded sprite sheets across {len(counts)} fighters and {portrait_count} portraits.', flush=True)
    return counts, placed
