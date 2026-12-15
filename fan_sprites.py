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


def _apply_sat_hump(s_val: int, v_val: int) -> int:
    """Classic pixel-art saturation hump: richer midtones, gentler peaks & darks."""
    # Boost midtones gently (+10%), ease very bright highlights and deep shadows so colors glow, never mud or clip.
    if v_val >= 228:
        factor = 0.86
    elif v_val <= 64:
        factor = 0.88
    elif 108 <= v_val <= 204:
        factor = 1.08
    else:
        factor = 1.0
    return max(0, min(255, int(round(s_val * factor))))


def _tint_pure_black_outlines(rgba: Image.Image, outline_rgb, v_band=None) -> Image.Image:
    """Replace dead #000000 pixel outlines (V <= 24) with rich, palette-tinted dark sel-out outlines."""
    if not outline_rgb:
        return rgba
    r, g, b, alpha = rgba.split()
    rgb = Image.merge('RGB', (r, g, b))
    v = v_band if v_band is not None else rgb.convert('HSV').split()[2]
    dark_mask = ImageChops.multiply(_range_mask(v, 0, 24), _range_mask(alpha, 128, 255))
    tinted = Image.new('RGB', rgba.size, tuple(int(c) for c in outline_rgb))
    out_rgb = Image.composite(tinted, rgb, dark_mask)
    out = out_rgb.convert('RGBA')
    out.putalpha(alpha)
    return out


def _apply_pixel_rim_light(rgba: Image.Image, rim_rgb, strength: float = 0.36, skin_mask=None, v_band=None) -> Image.Image:
    """Apply crisp 1px top-left directional pixel-art rim highlight along exposed silhouette edges."""
    if not rim_rgb or strength <= 0:
        return rgba
    w, h = rgba.size
    r, g, b, alpha = rgba.split()
    rgb = Image.merge('RGB', (r, g, b))
    opaque = _range_mask(alpha, 200, 255)
    # Shift opaque mask right by 1px and down by 1px to find opaque pixels with transparent top/left neighbor.
    left_opaque = ImageChops.offset(opaque, 1, 0)
    left_opaque.paste(0, (0, 0, 1, h))
    top_opaque = ImageChops.offset(opaque, 0, 1)
    top_opaque.paste(0, (0, 0, w, 1))
    exposed_left = ImageChops.subtract(opaque, left_opaque)
    exposed_top = ImageChops.subtract(opaque, top_opaque)
    rim_mask = ImageChops.lighter(exposed_left, exposed_top)
    # Do not overwrite warm skin pixels or dark sprite outlines (keep outlines razor-crisp!).
    if v_band is None or skin_mask is None:
        h_b, s_b, v_b = rgb.convert('HSV').split()
        if v_band is None:
            v_band = v_b
        if skin_mask is None:
            skin_mask = _build_zone_mask(h_b, s_b, v_b, h_ranges=[(6, 30)], s_range=(35, 178), v_range=(95, 255))
    rim_mask = ImageChops.subtract(rim_mask, skin_mask)
    rim_mask = ImageChops.multiply(rim_mask, _range_mask(v_band, 64, 255))
    rim_layer = Image.new('RGB', (w, h), tuple(int(c) for c in rim_rgb))
    blended = Image.blend(rgb, rim_layer, max(0.0, min(1.0, strength)))
    out_rgb = Image.composite(blended, rgb, rim_mask)
    out = out_rgb.convert('RGBA')
    out.putalpha(alpha)
    return out


def _apply_pixel_sel_outline(portrait: Image.Image, glow_rgb, alpha_val: int = 165) -> Image.Image:
    """Stamp a crisp 1px pixel-art energy contour directly on transparent pixels adjacent to the silhouette."""
    w, h = portrait.size
    _, _, _, alpha = portrait.split()
    opaque = _range_mask(alpha, 128, 255)
    # 4-way cardinal dilation (no diagonals = clean crisp pixel-art outline without chunky corners).
    dilated = Image.new('L', (w, h), 0)
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        shifted = ImageChops.offset(opaque, dx, dy)
        if dx == 1:
            shifted.paste(0, (0, 0, 1, h))
        elif dx == -1:
            shifted.paste(0, (w - 1, 0, w, h))
        if dy == 1:
            shifted.paste(0, (0, 0, w, 1))
        elif dy == -1:
            shifted.paste(0, (0, h - 1, w, h))
        dilated = ImageChops.lighter(dilated, shifted)
    ring = ImageChops.subtract(dilated, opaque)
    glow_layer = Image.new('RGBA', (w, h), (*glow_rgb, alpha_val))
    out = portrait.copy()
    out.paste(glow_layer, (0, 0), ring)
    return out


def _apply_zones(
    image: Image.Image,
    zones,
    protect_skin=True,
    protect_outline=True,
    outline_rgb=None,
    rim_rgb=None,
    rim_strength=0.34,
    cool_shift: int = 0,
    warm_shift: int = 0,
    sat_hump: bool = True,
) -> Image.Image:
    """Apply ordered HSV pixel-art palette zones with value-based hue shifting, saturation hump, tinted outlines & 1px rim light."""
    rgba = image.convert('RGBA')
    r, g, b, alpha = rgba.split()
    rgb = Image.merge('RGB', (r, g, b))
    h, s, v = rgb.convert('HSV').split()

    # Keep pure dark pixel-art outlines untouched during zone recoloring.
    blocked = _range_mask(v, 0, 36) if protect_outline else Image.new('L', image.size, 0)
    # Keep natural human/Saiyan warm peach skin tones untouched when requested (and reuse for rim-light).
    skin_mask = _build_zone_mask(h, s, v, h_ranges=[(6, 30)], s_range=(35, 178), v_range=(95, 255)) if (protect_skin or rim_rgb is not None) else None
    if protect_skin and skin_mask is not None:
        blocked = ImageChops.lighter(blocked, skin_mask)

    h_out = h.copy()
    s_out = s.copy()
    v_out = v.copy()
    changed = Image.new('L', image.size, 0)
    claimed = blocked.copy()

    # Optional value-driven cool-shadow / warm-highlight hue shift LUT (classic pixel-art shading ramp).
    shadow_shift_mask = _range_mask(v, 37, 118) if cool_shift else None
    light_shift_mask = _range_mask(v, 196, 255) if warm_shift else None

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

    # Apply subtle hue-shift ramp across recolored shadows (cool) & highlights (warm) plus saturation hump.
    if shadow_shift_mask is not None:
        sm = ImageChops.multiply(changed, shadow_shift_mask)
        h_out.paste(_remap_band(h_out, lambda x: (x + cool_shift) % 256), (0, 0), sm)
    if light_shift_mask is not None:
        lm = ImageChops.multiply(changed, light_shift_mask)
        h_out.paste(_remap_band(h_out, lambda x: (x + warm_shift) % 256), (0, 0), lm)
    if sat_hump:
        # Boost midtone chroma and ease peak/shadow clipping without flattening pixel contrast.
        mid_mask = ImageChops.multiply(changed, _range_mask(v_out, 108, 204))
        hi_mask = ImageChops.multiply(changed, _range_mask(v_out, 228, 255))
        lo_mask = ImageChops.multiply(changed, _range_mask(v_out, 37, 68))
        s_out.paste(_remap_band(s_out, lambda x: x * 1.07), (0, 0), mid_mask)
        s_out.paste(_remap_band(s_out, lambda x: x * 0.88), (0, 0), hi_mask)
        s_out.paste(_remap_band(s_out, lambda x: x * 0.90), (0, 0), lo_mask)

    recolored = Image.merge('HSV', (h_out, s_out, v_out)).convert('RGB')
    result = Image.composite(recolored, rgb, changed).convert('RGBA')
    result.putalpha(alpha)
    if outline_rgb is not None:
        result = _tint_pure_black_outlines(result, outline_rgb, v_band=v)
    if rim_rgb is not None:
        result = _apply_pixel_rim_light(result, rim_rgb, strength=rim_strength, skin_mask=skin_mask, v_band=v_out)
    return result


def tint_purple(image: Image.Image) -> Image.Image:
    """Recolor saturated cyan/blue pixels with hue-shifted violet ramp (Lol & Ndx fan costumes)."""
    return _apply_zones(image, [
        {
            'h_ranges': [(115, 175)],
            's_range': (70, 255),
            'v_range': (0, 255),
            'h_fn': lambda x: 188 + (x - 115) * 0.30,
        }
    ], protect_skin=False, protect_outline=False, outline_rgb=None, rim_rgb=None, cool_shift=8, warm_shift=-6, sat_hump=True)


def tint_gogito(image: Image.Image) -> Image.Image:
    """Gogito fusion palette: cosmic violet-navy gi, hue-shifted cyan-gold hair, tinted indigo outlines & 1px cyan rim."""
    return _apply_zones(image, [
        # Deep blue clothing/gi/gloves -> cosmic royal violet-navy.
        {
            'h_ranges': [(140, 178)],
            's_range': (60, 255),
            'v_range': (37, 175),
            'h_fn': lambda x: 196 + (x - 140) * 0.28,
            's_fn': lambda x: x * 1.10,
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
    ], protect_skin=True, protect_outline=True, outline_rgb=(18, 16, 36), rim_rgb=(128, 246, 255), rim_strength=0.36, cool_shift=10, warm_shift=-8)


def tint_ue_vegito(image: Image.Image) -> Image.Image:
    """Ultra Ego Vegito: royal magenta-purple Destruction hair/aura, obsidian-violet gi, bright gold trim."""
    return _apply_zones(image, [
        {
            'h_ranges': [(110, 178)],
            's_range': (60, 255),
            'v_range': (135, 255),
            'h_fn': lambda x: 202 + (x - 110) * 0.22,
            's_fn': lambda x: x * 1.18,
            'v_fn': lambda x: x * 1.02,
        },
        {
            'h_ranges': [(135, 185)],
            's_range': (55, 255),
            'v_range': (37, 134),
            'h_set': 198,
            's_fn': lambda x: x * 0.72,
            'v_fn': lambda x: x * 0.72,
        },
        {
            'h_ranges': [(18, 45)],
            's_range': (185, 255),
            'h_set': 34,
            's_fn': lambda x: x * 0.85,
            'v_fn': lambda x: x * 1.12,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(28, 12, 38), rim_rgb=(220, 140, 255), rim_strength=0.34, cool_shift=-10, warm_shift=12)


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
    ], protect_skin=True, protect_outline=True, outline_rgb=(30, 10, 34), rim_rgb=(238, 120, 255), rim_strength=0.36, cool_shift=-10, warm_shift=10)


def tint_black_frieza(image: Image.Image) -> Image.Image:
    """Black Frieza: metallic obsidian bio-body, hue-shifted indigo darks, chrome-violet armor gems & platinum rim."""
    return _apply_zones(image, [
        {
            's_range': (0, 48),
            'v_range': (135, 255),
            'h_set': 194,
            's_set': 24,
            'v_fn': lambda x: 28 + (x - 135) * 0.44,
        },
        {
            's_range': (0, 52),
            'v_range': (50, 134),
            'h_set': 190,
            's_set': 30,
            'v_fn': lambda x: 18 + (x - 50) * 0.30,
        },
        {
            'h_ranges': [(175, 228)],
            's_range': (45, 255),
            'h_fn': lambda x: 198 + (x - 175) * 0.25,
            's_fn': lambda x: x * 0.86,
            'v_fn': lambda x: x * 0.64,
        },
    ], protect_skin=False, protect_outline=True, outline_rgb=(16, 12, 28), rim_rgb=(188, 168, 255), rim_strength=0.42, cool_shift=-8, warm_shift=10)


def tint_golden_cooler(image: Image.Image) -> Image.Image:
    """Golden Cooler: 24K molten gold armor plates, deep bronze-amber body, red eyes & specular gold rim."""
    return _apply_zones(image, [
        {
            'h_ranges': [(0, 10), (242, 255)],
            's_range': (150, 255),
            'v_range': (120, 255),
            's_fn': lambda x: x * 1.15,
            'v_fn': lambda x: x * 1.08,
        },
        {
            's_range': (0, 50),
            'v_range': (60, 255),
            'h_set': 33,
            's_set': 190,
            'v_fn': lambda x: x * 1.02,
        },
        {
            'h_ranges': [(168, 236)],
            's_range': (38, 255),
            'h_fn': lambda x: 22 + (x - 168) * 0.16,
            's_fn': lambda x: x * 1.15,
            'v_fn': lambda x: x * 0.96,
        },
    ], protect_skin=False, protect_outline=True, outline_rgb=(34, 20, 8), rim_rgb=(255, 232, 132), rim_strength=0.38, cool_shift=-10, warm_shift=8)


def tint_shadow_ui_goku(image: Image.Image) -> Image.Image:
    """Shadow UI Goku: icy spectral cyan-silver hair, midnight slate-black gi, cobalt shadow boots & frost rim."""
    return _apply_zones(image, [
        {
            'h_ranges': [(8, 34)],
            's_range': (180, 255),
            'h_set': 156,
            's_fn': lambda x: x * 0.36,
            'v_fn': lambda x: x * 0.44,
        },
        {
            'h_ranges': [(130, 180)],
            's_range': (60, 255),
            'h_set': 158,
            's_fn': lambda x: x * 1.22,
            'v_fn': lambda x: x * 0.86,
        },
        {
            's_range': (0, 46),
            'v_range': (165, 255),
            'h_set': 134,
            's_set': 88,
            'v_fn': lambda x: x * 1.04,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(12, 18, 36), rim_rgb=(162, 224, 255), rim_strength=0.38, cool_shift=10, warm_shift=-8)


def tint_ssj5_goku(image: Image.Image) -> Image.Image:
    """SSJ5 Goku: radiant silver-platinum fur & hair, steel-slate gi, natural skin & moonlight rim."""
    return _apply_zones(image, [
        {
            'h_ranges': [(0, 32), (234, 255)],
            's_range': (95, 255),
            's_fn': lambda x: x * 0.14,
            'v_fn': lambda x: min(255, x * 1.18 + 20),
        },
        {
            'h_ranges': [(25, 50)],
            's_range': (145, 255),
            's_fn': lambda x: x * 0.16,
            'v_fn': lambda x: min(255, x * 1.15 + 14),
        },
        {
            'h_ranges': [(128, 182)],
            's_range': (55, 255),
            'h_set': 152,
            's_fn': lambda x: x * 0.30,
            'v_fn': lambda x: x * 0.88,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(18, 22, 34), rim_rgb=(238, 244, 255), rim_strength=0.38, cool_shift=8, warm_shift=-6)


def tint_broly_berserk(image: Image.Image) -> Image.Image:
    """Broly Berserk: furious crimson-red hair & aura, obsidian-red sash, molten bronze armor & ember rim."""
    return _apply_zones(image, [
        {
            'h_ranges': [(46, 114)],
            's_range': (62, 255),
            'h_fn': lambda x: 2 + (x - 46) * 0.14,
            's_fn': lambda x: x * 1.24,
            'v_fn': lambda x: x * 1.06,
        },
        {
            'h_ranges': [(0, 14), (234, 255)],
            's_range': (100, 255),
            'h_set': 248,
            's_fn': lambda x: x * 0.92,
            'v_fn': lambda x: x * 0.62,
        },
        {
            'h_ranges': [(22, 46)],
            's_range': (178, 255),
            'h_set': 26,
            's_fn': lambda x: x * 1.12,
            'v_fn': lambda x: x * 0.90,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(32, 10, 14), rim_rgb=(255, 118, 92), rim_strength=0.36, cool_shift=-10, warm_shift=12)


def tint_xeno_goku_black(image: Image.Image) -> Image.Image:
    """Xeno Goku Black: neon scarlet-crimson hair & blade, blood-black gi, vivid crimson sash & rose rim."""
    return _apply_zones(image, [
        {
            'h_ranges': [(204, 252)],
            's_range': (55, 255),
            'h_set': 246,
            's_fn': lambda x: x * 1.30,
            'v_fn': lambda x: x * 1.06,
        },
        {
            's_range': (0, 56),
            'v_range': (40, 145),
            'h_set': 246,
            's_set': 52,
            'v_fn': lambda x: x * 0.62,
        },
        {
            'h_ranges': [(0, 18), (234, 255)],
            's_range': (120, 255),
            's_fn': lambda x: x * 1.24,
            'v_fn': lambda x: x * 1.08,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(30, 10, 22), rim_rgb=(255, 110, 188), rim_strength=0.36, cool_shift=-10, warm_shift=8)


def tint_gohan_beast_max(image: Image.Image) -> Image.Image:
    """Gohan Beast Max: platinum-crimson hair glow, royal midnight violet gi, scarlet accents & silver-red rim."""
    return _apply_zones(image, [
        {
            's_range': (0, 44),
            'v_range': (172, 255),
            'h_set': 248,
            's_set': 34,
            'v_fn': lambda x: min(255, x * 1.08),
        },
        {
            'h_ranges': [(174, 222)],
            's_range': (44, 255),
            'h_set': 198,
            's_fn': lambda x: x * 1.20,
            'v_fn': lambda x: x * 0.64,
        },
        {
            'h_ranges': [(0, 16), (234, 255)],
            's_range': (95, 255),
            'h_set': 250,
            's_fn': lambda x: x * 1.28,
            'v_fn': lambda x: x * 1.15,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(26, 12, 24), rim_rgb=(255, 152, 166), rim_strength=0.38, cool_shift=-10, warm_shift=8)


def tint_kaioken_100(image: Image.Image) -> Image.Image:
    """Kaioken x100 Goku: fiery crimson-amber hair/aura, deep scarlet gi, blood-navy boots & solar-red rim."""
    return _apply_zones(image, [
        {
            'h_ranges': [(26, 58)],
            's_range': (108, 255),
            'h_fn': lambda x: 3 + (x - 26) * 0.35,
            's_fn': lambda x: x * 1.26,
            'v_fn': lambda x: x * 1.08,
        },
        {
            'h_ranges': [(8, 28)],
            's_range': (184, 255),
            'h_set': 253,
            's_fn': lambda x: x * 1.20,
            'v_fn': lambda x: x * 0.78,
        },
        {
            'h_ranges': [(128, 182)],
            's_range': (58, 255),
            'h_set': 228,
            's_fn': lambda x: x * 0.78,
            'v_fn': lambda x: x * 0.58,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(36, 10, 12), rim_rgb=(255, 132, 92), rim_strength=0.40, cool_shift=-10, warm_shift=14)


def tint_void_jiren(image: Image.Image) -> Image.Image:
    """Void Jiren: abyssal obsidian-indigo suit, cool slate-silver skin & magenta-crimson rim."""
    return _apply_zones(image, [
        {
            'h_ranges': [(0, 18), (228, 255)],
            's_range': (88, 255),
            'h_set': 194,
            's_fn': lambda x: x * 0.88,
            'v_fn': lambda x: x * 0.44,
        },
        {
            's_range': (0, 44),
            'v_range': (72, 225),
            'h_set': 162,
            's_set': 42,
            'v_fn': lambda x: x * 0.96,
        },
    ], protect_skin=False, protect_outline=True, outline_rgb=(20, 12, 28), rim_rgb=(255, 118, 152), rim_strength=0.38, cool_shift=-8, warm_shift=10)


def tint_shadow_trunks(image: Image.Image) -> Image.Image:
    """Shadow Trunks: spectral Spirit-Sword cyan hair, shadow onyx-charcoal jacket & ice-cyan rim."""
    return _apply_zones(image, [
        {
            'h_ranges': [(26, 58)],
            's_range': (108, 255),
            'h_fn': lambda x: 128 + (x - 26) * 0.45,
            's_fn': lambda x: x * 1.22,
            'v_fn': lambda x: x * 1.08,
        },
        {
            'h_ranges': [(130, 184)],
            's_range': (50, 255),
            'h_set': 155,
            's_fn': lambda x: x * 0.28,
            'v_fn': lambda x: x * 0.44,
        },
        {
            'h_ranges': [(174, 222)],
            's_range': (35, 255),
            'h_set': 156,
            's_fn': lambda x: x * 1.12,
            'v_fn': lambda x: x * 0.72,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(12, 22, 34), rim_rgb=(112, 238, 255), rim_strength=0.40, cool_shift=10, warm_shift=-8)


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

# Single-source-of-truth palette, emblem, and FX strip metadata shared with runtime JS & tests.
PALETTE_SPECS = {
    'gogito': {
        'label': 'GOGITO',
        'tagline': 'Potara × Metamoru Fusion',
        'primary': '#6ef2ff',
        'secondary': '#ffd24d',
        'accent': '#9b6bff',
        'outline': '#121024',
        'rim': '#80f6ff',
        'emblem': 'potara-fusion',
        'aura_style': 'dual-flame',
    },
    'lol': {
        'label': 'Lol',
        'tagline': 'Violet Potara Variant',
        'primary': '#c06bff',
        'secondary': '#8f5cff',
        'accent': '#281340',
        'outline': '#1c0c26',
        'rim': '#d9a4ff',
        'emblem': 'potara-spark',
        'aura_style': 'spire',
    },
    'ndx': {
        'label': 'Ndx',
        'tagline': 'Violet Stardust Variant',
        'primary': '#b474ff',
        'secondary': '#754aff',
        'accent': '#1e1038',
        'outline': '#1b0d28',
        'rim': '#cf9eff',
        'emblem': 'stardust-diamond',
        'aura_style': 'spark-ring',
    },
    'ue-vegito': {
        'label': 'Ultra Ego Vegito',
        'tagline': 'Hakai Sovereign',
        'primary': '#d05cff',
        'secondary': '#ffe169',
        'accent': '#2b0b3d',
        'outline': '#1c0c26',
        'rim': '#dc8cff',
        'emblem': 'hakai-orb',
        'aura_style': 'jagged',
    },
    'ue-gogeta': {
        'label': 'Ultra Ego Gogeta',
        'tagline': 'Stardust Destroyer',
        'primary': '#e256ff',
        'secondary': '#ffbc54',
        'accent': '#2e0a36',
        'outline': '#1e0a22',
        'rim': '#ee78ff',
        'emblem': 'hakai-star',
        'aura_style': 'jagged',
    },
    'black-frieza': {
        'label': 'Black Frieza',
        'tagline': 'One-Punch Imperial',
        'primary': '#aa8cff',
        'secondary': '#5e508a',
        'accent': '#0d0919',
        'outline': '#100c1c',
        'rim': '#bca8ff',
        'emblem': 'imperial-halo',
        'aura_style': 'imperial',
    },
    'golden-cooler': {
        'label': 'Golden Cooler',
        'tagline': 'Supernova Tyrant',
        'primary': '#ffd24d',
        'secondary': '#ff9d26',
        'accent': '#2b1806',
        'outline': '#221408',
        'rim': '#ffe884',
        'emblem': 'tyrant-crown',
        'aura_style': 'flame',
    },
    'shadow-ui-goku': {
        'label': 'Shadow UI Goku',
        'tagline': 'Autonomous Void',
        'primary': '#94daff',
        'secondary': '#5c84ff',
        'accent': '#0a1428',
        'outline': '#0c1224',
        'rim': '#a2e0ff',
        'emblem': 'ui-eye',
        'aura_style': 'mist',
    },
    'ssj5-goku': {
        'label': 'SSJ5 Goku',
        'tagline': 'Primal Infinity',
        'primary': '#f2f6ff',
        'secondary': '#a8bddb',
        'accent': '#1b2434',
        'outline': '#121622',
        'rim': '#eef4ff',
        'emblem': 'dragon-star',
        'aura_style': 'spire',
    },
    'broly-ssj4-berserk': {
        'label': 'Broly Berserk',
        'tagline': 'Omega Juggernaut',
        'primary': '#ff4c4c',
        'secondary': '#ff983e',
        'accent': '#2a0909',
        'outline': '#200a0e',
        'rim': '#ff765c',
        'emblem': 'berserk-crest',
        'aura_style': 'erupt',
    },
    'xeno-goku-black': {
        'label': 'Xeno Goku Black',
        'tagline': 'Crimson Scythe',
        'primary': '#ff52b2',
        'secondary': '#ff2a5c',
        'accent': '#220616',
        'outline': '#1e0a16',
        'rim': '#ff6ebc',
        'emblem': 'scythe-rift',
        'aura_style': 'jagged',
    },
    'gohan-beast-max': {
        'label': 'Gohan Beast Max',
        'tagline': 'Special Beam Ascended',
        'primary': '#ff6c80',
        'secondary': '#f2f0ff',
        'accent': '#200c20',
        'outline': '#1a0c18',
        'rim': '#ff98a6',
        'emblem': 'beast-fang',
        'aura_style': 'spire',
    },
    'kaioken-100': {
        'label': 'Kaioken ×100 Goku',
        'tagline': 'Limitless Overdrive',
        'primary': '#ff3a3a',
        'secondary': '#ffb840',
        'accent': '#2e0608',
        'outline': '#240a0c',
        'rim': '#ff845c',
        'emblem': 'kaioken-flame',
        'aura_style': 'erupt',
    },
    'void-jiren': {
        'label': 'Void Jiren',
        'tagline': 'Gravity Singularity',
        'primary': '#ff5c84',
        'secondary': '#9066ff',
        'accent': '#160b24',
        'outline': '#140c1c',
        'rim': '#ff7698',
        'emblem': 'void-eye',
        'aura_style': 'imperial',
    },
    'shadow-trunks': {
        'label': 'Shadow Trunks',
        'tagline': 'Spirit Sword Eclipse',
        'primary': '#54e6ff',
        'secondary': '#a8f8ff',
        'accent': '#091f30',
        'outline': '#0c1622',
        'rim': '#70eeff',
        'emblem': 'spirit-sword',
        'aura_style': 'spark-ring',
    },
}


def _hex_to_rgb(hx: str) -> tuple[int, int, int]:
    s = hx.lstrip('#')
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16))


def _draw_emblem_icon(mod_id: str, size: int = 24) -> Image.Image:
    """Render a crisp 24x24 pixel-art arcade emblem badge for one modded fighter using pure pixel primitives."""
    from PIL import ImageDraw
    spec = PALETTE_SPECS[mod_id]
    p = _hex_to_rgb(spec['primary'])
    s = _hex_to_rgb(spec['secondary'])
    ol = _hex_to_rgb(spec['outline'])
    bg = _hex_to_rgb(spec['accent'])
    w = (255, 255, 255)
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Rounded pixel octagon plate with crisp dark sel-out frame
    d.rectangle([2, 0, size - 3, size - 1], fill=(*ol, 255))
    d.rectangle([0, 2, size - 1, size - 3], fill=(*ol, 255))
    d.rectangle([1, 1, size - 2, size - 2], fill=(*ol, 255))
    d.rectangle([2, 2, size - 3, size - 3], fill=(*bg, 255))
    # Subtle 1px inner border
    d.line([3, 2, size - 4, 2], fill=(*p, 210))
    d.line([3, size - 3, size - 4, size - 3], fill=(*s, 175))
    d.line([2, 3, 2, size - 4], fill=(*p, 185))
    d.line([size - 3, 3, size - 3, size - 4], fill=(*s, 160))

    kind = spec['emblem']
    if kind == 'potara-fusion':
        # Dual split cyan + gold diamond + Potara ear-drop pearls
        d.polygon([(12, 4), (7, 12), (12, 20)], fill=(*p, 255))
        d.polygon([(12, 4), (17, 12), (12, 20)], fill=(*s, 255))
        d.line([(12, 4), (12, 19)], fill=(*w, 255))
        d.rectangle([5, 11, 6, 12], fill=(*w, 230))
        d.rectangle([17, 11, 18, 12], fill=(*w, 230))
    elif kind == 'potara-spark':
        d.ellipse([8, 9, 16, 17], fill=(*p, 255), outline=(*ol, 255))
        d.rectangle([11, 5, 13, 8], fill=(*s, 255))
        d.point([(10, 11), (11, 11), (10, 12)], fill=(*w, 255))
        d.point([(5, 6), (18, 7), (6, 18), (18, 17)], fill=(*s, 240))
    elif kind == 'stardust-diamond':
        d.polygon([(12, 4), (19, 12), (12, 20), (5, 12)], fill=(*p, 255), outline=(*s, 255))
        d.polygon([(12, 8), (15, 12), (12, 16), (9, 12)], fill=(*w, 255))
        d.point([(6, 6), (18, 6), (6, 18), (18, 18)], fill=(*s, 220))
    elif kind in ('hakai-orb', 'hakai-star'):
        d.ellipse([6, 6, 18, 18], fill=(*p, 255), outline=(*s, 255))
        d.ellipse([9, 9, 15, 15], fill=(*bg, 255))
        d.point([(12, 12), (11, 12), (13, 12), (12, 11), (12, 13)], fill=(*w, 255))
        if kind == 'hakai-star':
            for ox, oy in ((12, 3), (12, 20), (3, 12), (20, 12)):
                d.rectangle([ox - 1, oy - 1, ox, oy], fill=(*s, 255))
    elif kind == 'imperial-halo':
        d.ellipse([6, 5, 18, 10], outline=(*p, 255), width=2)
        d.polygon([(12, 11), (17, 15), (12, 20), (7, 15)], fill=(*p, 255), outline=(*s, 255))
        d.point([(11, 14), (12, 14), (12, 15)], fill=(*w, 255))
    elif kind == 'tyrant-crown':
        d.polygon([(5, 17), (5, 8), (9, 12), (12, 6), (15, 12), (19, 8), (19, 17)], fill=(*p, 255), outline=(*ol, 255))
        d.rectangle([5, 16, 19, 18], fill=(*s, 255))
        d.point([(12, 9), (12, 10), (11, 10), (13, 10)], fill=(*w, 255))
    elif kind in ('ui-eye', 'void-eye'):
        d.polygon([(4, 12), (12, 7), (20, 12), (12, 17)], fill=(*p, 255), outline=(*ol, 255))
        d.ellipse([9, 9, 15, 15], fill=(*bg, 255), outline=(*s, 255))
        d.rectangle([11, 10, 13, 14], fill=(*w, 255))
    elif kind == 'dragon-star':
        pts = [(12, 4), (14, 9), (20, 9), (15, 13), (17, 19), (12, 15), (7, 19), (9, 13), (4, 9), (10, 9)]
        d.polygon(pts, fill=(*p, 255), outline=(*s, 255))
        d.rectangle([11, 10, 13, 12], fill=(*w, 255))
    elif kind == 'berserk-crest':
        d.polygon([(12, 4), (18, 9), (16, 19), (8, 19), (6, 9)], fill=(*p, 255), outline=(*ol, 255))
        d.line([(12, 6), (9, 12), (14, 14), (11, 19)], fill=(*s, 255), width=2)
        d.point([(10, 9), (14, 10)], fill=(*w, 240))
    elif kind == 'scythe-rift':
        d.arc([5, 5, 19, 19], 200, 355, fill=(*p, 255), width=3)
        d.line([(16, 6), (7, 19)], fill=(*s, 255), width=2)
        d.line([(15, 6), (6, 18)], fill=(*w, 220))
    elif kind == 'beast-fang':
        d.polygon([(6, 6), (11, 18), (9, 11)], fill=(*w, 255), outline=(*p, 255))
        d.polygon([(18, 6), (13, 18), (15, 11)], fill=(*w, 255), outline=(*p, 255))
        d.line([(4, 14), (20, 14)], fill=(*p, 255))
    elif kind == 'kaioken-flame':
        d.polygon([(12, 3), (17, 10), (19, 16), (12, 20), (5, 16), (7, 10)], fill=(*p, 255), outline=(*ol, 255))
        d.polygon([(12, 8), (15, 13), (12, 18), (9, 13)], fill=(*s, 255))
        d.rectangle([11, 13, 13, 16], fill=(*w, 255))
    else:  # spirit-sword
        d.line([(17, 5), (8, 15)], fill=(*w, 255), width=3)
        d.line([(17, 5), (8, 15)], fill=(*p, 255), width=1)
        d.line([(6, 13), (11, 18)], fill=(*s, 255), width=2)
        d.line([(6, 18), (8, 16)], fill=(*p, 255), width=2)
        d.point([(18, 4), (16, 4), (18, 6)], fill=(*s, 255))

    return img


def _draw_fx_strip(mod_id: str, frame_w: int = 32, frame_h: int = 32, frames: int = 4) -> Image.Image:
    """Render a 4-frame 128x32 crisp pixel-art animated energy aura & spark strip for one modded fighter."""
    import math
    from PIL import ImageDraw
    spec = PALETTE_SPECS[mod_id]
    p = _hex_to_rgb(spec['primary'])
    s = _hex_to_rgb(spec['secondary'])
    w = (255, 255, 255)
    style = spec['aura_style']
    strip = Image.new('RGBA', (frame_w * frames, frame_h), (0, 0, 0, 0))
    d = ImageDraw.Draw(strip)

    for fi in range(frames):
        ox = fi * frame_w
        cx = ox + frame_w // 2
        cy = frame_h - 4
        phase = fi * (math.pi * 0.5)

        # Ground energy ring (alternating pixel width per frame for lively arcade flicker)
        rx = 11 + (fi % 2) * 2
        d.ellipse([cx - rx, cy - 3, cx + rx, cy + 2], outline=(*p, 195))
        d.ellipse([cx - rx + 2, cy - 2, cx + rx - 2, cy + 1], outline=(*s, 145))

        if style == 'dual-flame':
            for side, col in ((-1, p), (1, s)):
                h = 18 + ((fi + (0 if side < 0 else 2)) % 3) * 3
                d.polygon([(cx + side * 2, cy - 1), (cx + side * 12, cy - 8), (cx + side * 7, cy - h)], fill=(*col, 155))
                d.line([(cx + side * 4, cy - 4), (cx + side * 6, cy - h + 2)], fill=(*w, 165))
        elif style == 'jagged':
            for k in range(5):
                ang = -math.pi + (k + 0.5) * (math.pi / 5)
                tx = cx + int(round(math.cos(ang) * (10 + (fi + k) % 3 * 2)))
                ty = cy - 12 - ((fi * 5 + k * 7) % 14)
                col = p if (k + fi) % 2 == 0 else s
                d.polygon([(cx + (k - 2) * 4, cy - 2), (tx - 2, ty + 8), (tx, ty), (tx + 2, ty + 8)], fill=(*col, 160))
        elif style == 'erupt':
            for k in range(6):
                px = cx - 10 + k * 4
                hh = 14 + ((fi * 7 + k * 5) % 12)
                col = p if k % 2 == 0 else s
                d.rectangle([px, cy - hh, px + 2, cy - 1], fill=(*col, 165))
                d.rectangle([px, cy - hh - 2, px + 1, cy - hh], fill=(*w, 185))
        elif style == 'imperial':
            # Sharp crystalline vertical halo + floating void shards
            d.ellipse([cx - 10, cy - 22 + (fi % 2), cx + 10, cy - 6 + (fi % 2)], outline=(*p, 195))
            d.ellipse([cx - 7, cy - 19 + (fi % 2), cx + 7, cy - 9 + (fi % 2)], outline=(*s, 150))
            for k in range(4):
                sy = cy - 4 - ((fi * 6 + k * 7) % 22)
                sx = cx + int(round(math.sin(phase + k * 1.6) * 11))
                d.polygon([(sx, sy - 2), (sx + 2, sy), (sx, sy + 2), (sx - 2, sy)], fill=(*p, 215))
                d.point([(sx, sy)], fill=(*w, 240))
        elif style == 'mist':
            # Soft layered pixel wisps + icy drifting dots
            for k in range(5):
                wy = cy - 5 - ((fi * 5 + k * 5) % 22)
                ww = 5 + ((k + fi) % 3) * 2
                wx = cx + int(round(math.cos(phase + k * 1.3) * 6))
                d.rectangle([wx - ww, wy, wx + ww, wy + 2], fill=(*(p if k % 2 == 0 else s), 130))
                d.point([(wx, wy)], fill=(*w, 190))
        elif style == 'spark-ring':
            r2 = 10 + (fi % 2) * 3
            for k in range(6):
                a = phase + k * (math.pi / 3)
                sx = cx + int(round(math.cos(a) * r2))
                sy = cy - 13 + int(round(math.sin(a) * 8))
                col = p if k % 2 == 0 else s
                d.line([(sx - 2, sy), (sx + 2, sy)], fill=(*col, 220))
                d.line([(sx, sy - 2), (sx, sy + 2)], fill=(*w, 220))
        else:  # flame / spire
            for k in range(5):
                xoff = (k - 2) * 5
                hh = 12 + ((fi * 6 + k * 4) % 14)
                col = p if k % 2 == 0 else s
                d.polygon([(cx + xoff - 2, cy - 1), (cx + xoff, cy - hh), (cx + xoff + 2, cy - 1)], fill=(*col, 160))
                d.point([(cx + xoff, cy - hh - 1)], fill=(*w, 200))

        # Crisp rising 2px pixel ki sparks on every style
        for sp in range(3):
            sx = cx + int(round(math.sin(phase * 1.5 + sp * 2.2) * 11))
            sy = cy - 6 - ((fi * 7 + sp * 9) % 22)
            d.rectangle([sx, sy, sx + 1, sy + 1], fill=(*(w if sp == 0 else s), 220))

    return strip


def build_mod_emblems(root: Path) -> int:
    """Create 15 crisp 24x24 pixel-art fighter emblem badges in mod-emblems/."""
    out_dir = root / 'mod-emblems'
    out_dir.mkdir(exist_ok=True)
    for mod_id, *_ in MOD_FIGHTERS:
        _draw_emblem_icon(mod_id, size=24).save(out_dir / f'{mod_id}.png', optimize=False)
    print(f'Created {len(MOD_FIGHTERS)} custom pixel-art fighter emblems in mod-emblems/.', flush=True)
    return len(MOD_FIGHTERS)


def build_mod_fx_strips(root: Path) -> int:
    """Create 15 crisp 4-frame 128x32 animated pixel-art aura/spark sprite sheets in mod-fx/."""
    out_dir = root / 'mod-fx'
    out_dir.mkdir(exist_ok=True)
    for mod_id, *_ in MOD_FIGHTERS:
        _draw_fx_strip(mod_id, frame_w=32, frame_h=32, frames=4).save(out_dir / f'{mod_id}.png', optimize=False)
    print(f'Created {len(MOD_FIGHTERS)} animated 4-frame pixel-art aura strips in mod-fx/.', flush=True)
    return len(MOD_FIGHTERS)


def export_mod_palettes_json(root: Path) -> Path:
    """Write mod-palettes.json as single source of truth for VFX, HUD, emblems, and FX strips."""
    import json
    payload = {}
    for idx, (mod_id, fighter_id, mode, out_subdir, prefixes, sparks, corner_rgb) in enumerate(MOD_FIGHTERS):
        spec = PALETTE_SPECS[mod_id]
        payload[mod_id] = {
            **spec,
            'fighterId': fighter_id,
            'selectFrame': FIRST_MOD_FRAME + idx,
            'mode': mode,
            'spriteDir': f'fan-sprites/{out_subdir}' if out_subdir else 'fan-sprites',
            'prefixes': list(prefixes),
            'portrait': f'mod-portraits/{mod_id}.png',
            'emblemFile': f'mod-emblems/{mod_id}.png',
            'fxStrip': f'mod-fx/{mod_id}.png',
            'fxFrames': 4,
            'sparks': [list(sparks[0]), list(sparks[1])],
            'cornerRgb': list(corner_rgb),
        }
    out_path = root / 'mod-palettes.json'
    out_path.write_text(json.dumps(payload, indent=2) + '\n', encoding='utf-8')
    return out_path


def crop_select_tile(atlas: Image.Image, fighter_id: int) -> Image.Image:
    """Crop one 40x56 pixel portrait cell from personagem_select_sprite-sheet0.png."""
    x = (fighter_id % COLS) * STEP_X + 1
    y = (fighter_id // COLS) * STEP_Y + 1
    return atlas.crop((x, y, x + CELL_W, y + CELL_H)).convert('RGBA')


def _add_pixel_aura(portrait: Image.Image, sparks, corner_rgb) -> Image.Image:
    """Stamp crisp 1px sel-out energy contour, pixel ki diamonds, dark rim, and 2px corner brackets."""
    c1, c2 = sparks
    # 1px cardinal sel-out contour around the real character silhouette (separates cleanly on dark UI slots).
    out = _apply_pixel_sel_outline(portrait, c1, alpha_val=175)
    w, h = out.size
    # Crisp 1px top-left specular rim on the portrait silhouette itself.
    out = _apply_pixel_rim_light(out, (255, 255, 255), strength=0.22)
    # 2x2 diamond / plus-shaped pixel ki spark clusters on empty background pixels.
    spark_coords = [
        (3, 5, c1, 240), (4, 6, c2, 200), (3, 4, (255, 255, 255), 185),
        (w - 4, 5, c2, 240), (w - 5, 7, c1, 200), (w - 4, 4, (255, 255, 255), 185),
        (2, 18, c2, 215), (2, 19, c1, 165), (w - 3, 21, c1, 215), (w - 3, 22, c2, 165),
        (5, 11, c1, 210), (w - 6, 13, c2, 210),
        (3, 33, c1, 195), (w - 4, 36, c2, 195),
        (7, 3, c2, 225), (w - 8, 3, c1, 225),
        (6, 2, c1, 180), (w - 7, 2, c2, 180),
        (4, 44, c2, 190), (w - 5, 45, c1, 190),
    ]
    for sx, sy, rgb, a in spark_coords:
        if 0 <= sx < w and 0 <= sy < h and out.getpixel((sx, sy))[3] == 0:
            out.putpixel((sx, sy), (*rgb, a))
    # Subtle 1px top accent shimmer on empty top edge pixels + dark bottom rim for crisp arcade slot contrast.
    for x in range(3, w - 3):
        if out.getpixel((x, 0))[3] == 0:
            out.putpixel((x, 0), (*(c1 if x < w // 2 else c2), 160))
        if out.getpixel((x, h - 1))[3] == 0:
            out.putpixel((x, h - 1), (8, 12, 22, 195))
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
        # Crisp 1px cosmic cyan-gold fusion seam in background/border pixels (keeps Gogito's face clean!).
        for y in range(CELL_H):
            seam_color = (110, 242, 255, 210) if y % 2 == 0 else (255, 210, 77, 195)
            cur = out.getpixel((CELL_W // 2, y))
            if y < 12 or y >= CELL_H - 8 or cur[3] < 64:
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
    emblem_count = build_mod_emblems(root)
    fx_count = build_mod_fx_strips(root)
    export_mod_palettes_json(root)
    total_sheets = sum(counts.values())
    print(f'Created {total_sheets} real pixel-art modded sprite sheets across {len(counts)} fighters, {portrait_count} portraits, {emblem_count} emblems, and {fx_count} aura FX strips.', flush=True)
    return counts, placed
