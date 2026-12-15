"""Create high-detail pixel-art modded fighter sprite sheets and portraits from the game's own assets.

Every fighter uses multi-stop (4-5 stop) official-artwork RGB palette ramps, dual-direction
pixel lighting (1px top-left rim highlight + 1px bottom-right cool bounce shadow), selective
dark outline tinting (sel-out), and layered arcade portrait auras — zero CSS hue-rotate filters."""
from pathlib import Path
from PIL import Image, ImageChops

LEGACY_PREFIXES = ('gogetassjblue_', 'vegettossjblue_')

# Exact personagem_select_sprite-sheet0.png cell geometry (1024x1024 atlas, verified from select-layout.json).
# Frames 46..69 fit cleanly inside rows 1..2 (max y = 173px << 1024px).
CELL_W = 40
CELL_H = 56
STEP_X = 42
STEP_Y = 58
COLS = 24
FIRST_MOD_FRAME = 46


def _range_mask(band: Image.Image, lo: int, hi: int) -> Image.Image:
    return band.point([255 if lo <= x <= hi else 0 for x in range(256)])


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


def _build_ramp_luts(stops, v_lo: int = 36, v_hi: int = 245, steps: int = 0):
    """Build fast C-speed R, G, B lookup tables mapping luminance [v_lo..v_hi] to a multi-stop RGB ramp."""
    n = len(stops)
    span = max(1, v_hi - v_lo)
    r_lut, g_lut, b_lut = [], [], []
    for x in range(256):
        t = (x - v_lo) / span
        if t < 0.0:
            t = 0.0
        elif t > 1.0:
            t = 1.0
        if steps > 1:
            t = round(t * (steps - 1)) / (steps - 1)
        pos = t * (n - 1)
        i = int(pos)
        if i >= n - 1:
            rgb = stops[-1]
        else:
            frac = pos - i
            a, b = stops[i], stops[i + 1]
            rgb = (
                int(round(a[0] + (b[0] - a[0]) * frac)),
                int(round(a[1] + (b[1] - a[1]) * frac)),
                int(round(a[2] + (b[2] - a[2]) * frac)),
            )
        r_lut.append(max(0, min(255, rgb[0])))
        g_lut.append(max(0, min(255, rgb[1])))
        b_lut.append(max(0, min(255, rgb[2])))
    return r_lut, g_lut, b_lut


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


def _apply_pixel_rim_light(
    rgba: Image.Image,
    rim_rgb,
    strength: float = 0.34,
    skin_mask=None,
    v_band=None,
    bounce_rgb=None,
    bounce_strength: float = 0.22,
) -> Image.Image:
    """Dual-direction pixel lighting: 1px top-left rim highlight + optional 1px bottom-right cool bounce shadow."""
    if not rim_rgb and not bounce_rgb:
        return rgba
    w, h = rgba.size
    r, g, b, alpha = rgba.split()
    rgb = Image.merge('RGB', (r, g, b))
    opaque = _range_mask(alpha, 200, 255)
    if v_band is None or skin_mask is None:
        h_b, s_b, v_b = rgb.convert('HSV').split()
        if v_band is None:
            v_band = v_b
        if skin_mask is None:
            skin_mask = _build_zone_mask(h_b, s_b, v_b, h_ranges=[(6, 30)], s_range=(35, 178), v_range=(95, 255))
    mid_bright = _range_mask(v_band, 64, 255)
    out_rgb = rgb

    if rim_rgb and strength > 0:
        left_opaque = ImageChops.offset(opaque, 1, 0)
        left_opaque.paste(0, (0, 0, 1, h))
        top_opaque = ImageChops.offset(opaque, 0, 1)
        top_opaque.paste(0, (0, 0, w, 1))
        rim_mask = ImageChops.lighter(
            ImageChops.subtract(opaque, left_opaque),
            ImageChops.subtract(opaque, top_opaque),
        )
        rim_mask = ImageChops.multiply(ImageChops.subtract(rim_mask, skin_mask), mid_bright)
        rim_layer = Image.new('RGB', (w, h), tuple(int(c) for c in rim_rgb))
        blended = Image.blend(out_rgb, rim_layer, max(0.0, min(1.0, strength)))
        out_rgb = Image.composite(blended, out_rgb, rim_mask)

    if bounce_rgb and bounce_strength > 0:
        right_opaque = ImageChops.offset(opaque, -1, 0)
        right_opaque.paste(0, (w - 1, 0, w, h))
        bot_opaque = ImageChops.offset(opaque, 0, -1)
        bot_opaque.paste(0, (0, h - 1, w, h))
        shadow_mask = ImageChops.lighter(
            ImageChops.subtract(opaque, right_opaque),
            ImageChops.subtract(opaque, bot_opaque),
        )
        shadow_mask = ImageChops.multiply(ImageChops.subtract(shadow_mask, skin_mask), mid_bright)
        shadow_layer = Image.new('RGB', (w, h), tuple(int(c) for c in bounce_rgb))
        shaded = Image.blend(out_rgb, shadow_layer, max(0.0, min(1.0, bounce_strength)))
        out_rgb = Image.composite(shaded, out_rgb, shadow_mask)

    out = out_rgb.convert('RGBA')
    out.putalpha(alpha)
    return out


def _apply_pixel_sel_outline(portrait: Image.Image, glow_rgb, alpha_val: int = 175) -> Image.Image:
    """Stamp a crisp 1px pixel-art energy contour directly on transparent pixels adjacent to the silhouette."""
    w, h = portrait.size
    _, _, _, alpha = portrait.split()
    opaque = _range_mask(alpha, 128, 255)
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


def _apply_rgb_ramp_zones(
    image: Image.Image,
    zones,
    protect_skin: bool = True,
    protect_outline: bool = True,
    outline_rgb=None,
    rim_rgb=None,
    rim_strength: float = 0.30,
    bounce_rgb=None,
    bounce_strength: float = 0.22,
) -> Image.Image:
    """Apply ordered semantic zones using high-contrast 4-5 stop RGB palette ramps + dual lighting."""
    rgba = image.convert('RGBA')
    r, g, b, alpha = rgba.split()
    rgb = Image.merge('RGB', (r, g, b))
    h, s, v = rgb.convert('HSV').split()
    luma = rgb.convert('L')

    blocked = _range_mask(v, 0, 34) if protect_outline else Image.new('L', image.size, 0)
    skin_mask = (
        _build_zone_mask(h, s, v, h_ranges=[(6, 30)], s_range=(35, 178), v_range=(95, 255))
        if (protect_skin or rim_rgb is not None or bounce_rgb is not None)
        else Image.new('L', image.size, 0)
    )
    if protect_skin:
        blocked = ImageChops.lighter(blocked, skin_mask)

    claimed = blocked.copy()
    out_rgb = rgb.copy()

    for zone in zones:
        raw_mask = _build_zone_mask(
            h, s, v,
            h_ranges=zone.get('h_ranges'),
            s_range=zone.get('s_range', (0, 255)),
            v_range=zone.get('v_range', (0, 255)),
        )
        mask = ImageChops.subtract(raw_mask, claimed)
        if zone.get('protect'):
            claimed = ImageChops.lighter(claimed, mask)
            continue
        ramp = zone.get('ramp')
        if ramp:
            v_range = zone.get('v_range', (36, 245))
            v_lo = zone.get('v_lo', max(30, v_range[0]))
            v_hi = zone.get('v_hi', max(v_lo + 1, min(255, v_range[1])))
            r_lut, g_lut, b_lut = _build_ramp_luts(ramp, v_lo=v_lo, v_hi=v_hi, steps=zone.get('steps', 0))
            mapped = Image.merge('RGB', (luma.point(r_lut), luma.point(g_lut), luma.point(b_lut)))
            out_rgb.paste(mapped, (0, 0), mask)
        claimed = ImageChops.lighter(claimed, mask)

    result = out_rgb.convert('RGBA')
    result.putalpha(alpha)
    if outline_rgb is not None:
        result = _tint_pure_black_outlines(result, outline_rgb, v_band=v)
    if rim_rgb is not None or bounce_rgb is not None:
        result = _apply_pixel_rim_light(
            result, rim_rgb, strength=rim_strength, skin_mask=skin_mask, v_band=luma,
            bounce_rgb=bounce_rgb, bounce_strength=bounce_strength,
        )
    return result


# ---------------------------------------------------------------------------
# High-detail 4-5 stop official RGB palette ramps for ALL 24 modded fighters
# ---------------------------------------------------------------------------

def tint_purple(image: Image.Image) -> Image.Image:
    """Lol & Ndx: deep royal-violet gi/vest with high-contrast amethyst hair & specular sheen."""
    return _apply_rgb_ramp_zones(image, [
        {
            'h_ranges': [(112, 178)], 's_range': (65, 255), 'v_range': (145, 255),
            'ramp': ((68, 22, 146), (118, 48, 212), (168, 92, 244), (218, 162, 255), (248, 226, 255)),
            'v_lo': 132, 'v_hi': 248,
        },
        {
            'h_ranges': [(112, 178)], 's_range': (55, 255), 'v_range': (35, 144),
            'ramp': ((16, 8, 38), (38, 18, 86), (68, 32, 142), (110, 56, 198)),
            'v_lo': 36, 'v_hi': 144,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(20, 10, 34), rim_rgb=(218, 164, 255), rim_strength=0.28, bounce_rgb=(24, 8, 52), bounce_strength=0.24)


def tint_gogito(image: Image.Image) -> Image.Image:
    """Gogito (Gogeta x Vegito): blazing platinum-cyan fusion hair, midnight indigo vest/gi, 24K gold trim."""
    return _apply_rgb_ramp_zones(image, [
        {
            'h_ranges': [(138, 182)], 's_range': (55, 255), 'v_range': (35, 162),
            'ramp': ((10, 12, 38), (24, 28, 76), (48, 56, 136), (86, 102, 204), (138, 162, 242)),
            'v_lo': 38, 'v_hi': 160,
        },
        {
            'h_ranges': [(110, 156)], 's_range': (55, 255), 'v_range': (155, 255),
            'ramp': ((14, 84, 156), (38, 158, 226), (92, 220, 255), (186, 248, 255), (244, 255, 255)),
            'v_lo': 146, 'v_hi': 248,
        },
        {
            'h_ranges': [(18, 46)], 's_range': (175, 255), 'v_range': (55, 255),
            'ramp': ((102, 58, 6), (178, 122, 16), (236, 182, 36), (255, 232, 118), (255, 250, 204)),
            'v_lo': 68, 'v_hi': 242,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(12, 14, 34), rim_rgb=(132, 246, 255), rim_strength=0.34, bounce_rgb=(18, 14, 62), bounce_strength=0.22)


def tint_ue_vegito(image: Image.Image) -> Image.Image:
    """Ultra Ego Vegito: Toyotaro magenta-violet hair, obsidian-plum gi, gleaming gold Potara trim."""
    return _apply_rgb_ramp_zones(image, [
        {
            'h_ranges': [(110, 176)], 's_range': (55, 255), 'v_range': (130, 255),
            'ramp': ((34, 6, 68), (86, 18, 146), (144, 42, 212), (206, 98, 255), (248, 198, 255)),
            'v_lo': 118, 'v_hi': 248,
        },
        {
            'h_ranges': [(135, 185)], 's_range': (50, 255), 'v_range': (35, 132),
            'ramp': ((12, 8, 24), (30, 16, 52), (56, 30, 92), (96, 58, 146)),
            'v_lo': 36, 'v_hi': 132,
        },
        {
            'h_ranges': [(18, 46)], 's_range': (175, 255), 'v_range': (55, 255),
            'ramp': ((108, 66, 8), (186, 134, 18), (238, 186, 38), (255, 238, 136)),
            'v_lo': 68, 'v_hi': 242,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(24, 8, 34), rim_rgb=(224, 136, 255), rim_strength=0.34, bounce_rgb=(28, 6, 48), bounce_strength=0.24)


def tint_ue_gogeta(image: Image.Image) -> Image.Image:
    """Ultra Ego Gogeta: intense royal magenta hair, midnight charcoal-plum vest, burnished amber-gold pads."""
    return _apply_rgb_ramp_zones(image, [
        {
            'h_ranges': [(110, 176)], 's_range': (55, 255), 'v_range': (122, 255),
            'ramp': ((38, 6, 62), (96, 16, 152), (160, 38, 220), (220, 98, 255), (252, 204, 255)),
            'v_lo': 112, 'v_hi': 248,
        },
        {
            'h_ranges': [(135, 185)], 's_range': (48, 255), 'v_range': (35, 124),
            'ramp': ((10, 8, 22), (28, 14, 44), (52, 28, 78), (88, 52, 126)),
            'v_lo': 36, 'v_hi': 124,
        },
        {
            'h_ranges': [(18, 46)], 's_range': (175, 255), 'v_range': (55, 255),
            'ramp': ((112, 52, 6), (186, 102, 14), (238, 154, 28), (255, 222, 108)),
            'v_lo': 68, 'v_hi': 242,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(26, 8, 30), rim_rgb=(238, 124, 255), rim_strength=0.35, bounce_rgb=(36, 6, 42), bounce_strength=0.24)


def tint_black_frieza(image: Image.Image) -> Image.Image:
    """Black Frieza (DBS manga): crisp white face/chest, glossy 5-stop obsidian graphite armor, vivid violet gems."""
    return _apply_rgb_ramp_zones(image, [
        {'s_range': (0, 36), 'v_range': (202, 255), 'protect': True},
        {
            's_range': (0, 48), 'v_range': (36, 201),
            'ramp': ((14, 11, 20), (30, 25, 38), (52, 46, 62), (82, 74, 96), (118, 108, 134)),
            'v_lo': 40, 'v_hi': 196,
        },
        {
            'h_ranges': [(172, 232)], 's_range': (40, 255), 'v_range': (35, 255),
            'ramp': ((46, 8, 78), (96, 18, 142), (156, 36, 196), (222, 98, 255), (250, 192, 255)),
            'v_lo': 46, 'v_hi': 240,
        },
    ], protect_skin=False, protect_outline=True, outline_rgb=(16, 12, 22), rim_rgb=(210, 180, 248), rim_strength=0.30, bounce_rgb=(18, 8, 32), bounce_strength=0.24)


def tint_golden_cooler(image: Image.Image) -> Image.Image:
    """Golden Cooler (SDBH): shimmering 5-stop 24K yellow-gold armor, indigo-purple gems, rose-pink skin."""
    return _apply_rgb_ramp_zones(image, [
        {
            'h_ranges': [(228, 255), (0, 14)], 's_range': (55, 255), 'v_range': (65, 255),
            'ramp': ((92, 36, 60), (152, 76, 106), (206, 118, 150), (242, 180, 202)),
            'v_lo': 68, 'v_hi': 238,
        },
        {
            'h_ranges': [(168, 228)], 's_range': (45, 255), 'v_range': (35, 255),
            'ramp': ((20, 10, 56), (48, 28, 114), (88, 56, 168), (152, 120, 236), (206, 184, 255)),
            'v_lo': 44, 'v_hi': 234,
        },
        {
            's_range': (0, 56), 'v_range': (42, 255),
            'ramp': ((86, 52, 4), (156, 106, 14), (218, 166, 30), (248, 224, 88), (255, 248, 192)),
            'v_lo': 50, 'v_hi': 242,
        },
    ], protect_skin=False, protect_outline=True, outline_rgb=(32, 18, 4), rim_rgb=(255, 240, 142), rim_strength=0.33, bounce_rgb=(54, 28, 6), bounce_strength=0.22)


def tint_shadow_ui_goku(image: Image.Image) -> Image.Image:
    """Shadow UI Goku: cold spectral silver-blue hair, midnight slate-black gi, cobalt belt & boots."""
    return _apply_rgb_ramp_zones(image, [
        {
            'h_ranges': [(8, 34)], 's_range': (165, 255), 'v_range': (40, 255),
            'ramp': ((12, 16, 26), (28, 34, 52), (50, 58, 82), (82, 94, 122), (118, 134, 164)),
            'v_lo': 48, 'v_hi': 234,
        },
        {
            'h_ranges': [(128, 182)], 's_range': (55, 255), 'v_range': (35, 255),
            'ramp': ((12, 28, 78), (28, 60, 144), (52, 102, 208), (116, 174, 250)),
            'v_lo': 42, 'v_hi': 232,
        },
        {
            's_range': (0, 48), 'v_range': (152, 255),
            'ramp': ((68, 92, 138), (124, 154, 202), (176, 204, 240), (242, 248, 255)),
            'v_lo': 142, 'v_hi': 250,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(10, 16, 30), rim_rgb=(172, 224, 255), rim_strength=0.33, bounce_rgb=(12, 24, 58), bounce_strength=0.22)


def tint_ssj5_goku(image: Image.Image) -> Image.Image:
    """SSJ5 Goku: radiant pearl silver-white fur/mane, vibrant orange gi pants preserved, frost-blue sash."""
    return _apply_rgb_ramp_zones(image, [
        {
            'h_ranges': [(0, 10), (236, 255)], 's_range': (85, 255), 'v_range': (35, 255),
            'ramp': ((88, 100, 132), (144, 156, 186), (196, 206, 228), (246, 250, 255)),
            'v_lo': 44, 'v_hi': 236,
        },
        {
            's_range': (0, 48), 'v_range': (36, 160),
            'ramp': ((126, 138, 168), (176, 188, 214), (218, 226, 242), (252, 254, 255)),
            'v_lo': 40, 'v_hi': 148,
        },
        {'h_ranges': [(12, 34)], 's_range': (155, 255), 'v_range': (50, 255), 'protect': True},
        {
            'h_ranges': [(128, 182)], 's_range': (50, 255), 'v_range': (35, 255),
            'ramp': ((66, 104, 156), (122, 166, 212), (178, 212, 240), (236, 246, 255)),
            'v_lo': 42, 'v_hi': 235,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(18, 22, 34), rim_rgb=(240, 246, 255), rim_strength=0.30, bounce_rgb=(42, 54, 88), bounce_strength=0.20)


def tint_broly_berserk(image: Image.Image) -> Image.Image:
    """SSJ4 Limit Breaker Broly: jet-black core & vermilion-crimson streaks, burgundy waist, 24K gold bracers."""
    return _apply_rgb_ramp_zones(image, [
        {
            'h_ranges': [(44, 118)], 's_range': (55, 255), 'v_range': (35, 255),
            'ramp': ((20, 8, 12), (82, 14, 18), (168, 28, 30), (234, 62, 38), (255, 146, 78)),
            'v_lo': 74, 'v_hi': 242,
        },
        {
            'h_ranges': [(0, 14), (230, 255)], 's_range': (88, 255), 'v_range': (35, 255),
            'ramp': ((42, 6, 20), (84, 14, 36), (128, 24, 54), (192, 52, 92)),
            'v_lo': 42, 'v_hi': 230,
        },
        {
            'h_ranges': [(20, 46)], 's_range': (165, 255), 'v_range': (50, 255),
            'ramp': ((112, 68, 8), (186, 134, 18), (236, 184, 36), (255, 238, 126)),
            'v_lo': 68, 'v_hi': 238,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(28, 8, 12), rim_rgb=(255, 114, 78), rim_strength=0.33, bounce_rgb=(42, 6, 16), bounce_strength=0.22)


def tint_xeno_goku_black(image: Image.Image) -> Image.Image:
    """Xeno Goku Black (SSJ Rose 3): pastel sakura-pink highlights -> wine-rose shadow, charcoal-plum coat, crimson cuffs."""
    return _apply_rgb_ramp_zones(image, [
        {
            'h_ranges': [(200, 252)], 's_range': (45, 255), 'v_range': (35, 255),
            'ramp': ((76, 16, 48), (154, 42, 98), (226, 92, 152), (255, 198, 224), (255, 238, 246)),
            'v_lo': 50, 'v_hi': 242,
        },
        {
            's_range': (0, 56), 'v_range': (36, 152),
            'ramp': ((14, 10, 22), (34, 22, 44), (58, 38, 70), (104, 72, 122)),
            'v_lo': 40, 'v_hi': 152,
        },
        {
            'h_ranges': [(0, 16), (236, 255)], 's_range': (112, 255), 'v_range': (40, 255),
            'ramp': ((82, 10, 26), (152, 22, 50), (212, 38, 76), (255, 112, 146)),
            'v_lo': 48, 'v_hi': 234,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(24, 8, 18), rim_rgb=(255, 156, 206), rim_strength=0.33, bounce_rgb=(36, 8, 28), bounce_strength=0.22)


def tint_gohan_beast_max(image: Image.Image) -> Image.Image:
    """Gohan Beast Max (DBS Super Hero): stark ice-silver hair, royal Piccolo purple gi, crimson belt, magenta rim."""
    return _apply_rgb_ramp_zones(image, [
        {
            's_range': (0, 44), 'v_range': (160, 255),
            'ramp': ((66, 88, 122), (124, 154, 190), (180, 206, 232), (246, 250, 255)),
            'v_lo': 148, 'v_hi': 250,
        },
        {
            'h_ranges': [(170, 226)], 's_range': (38, 255), 'v_range': (35, 255),
            'ramp': ((26, 10, 62), (58, 26, 118), (98, 50, 168), (156, 98, 224)),
            'v_lo': 42, 'v_hi': 224,
        },
        {
            'h_ranges': [(0, 16), (234, 255)], 's_range': (88, 255), 'v_range': (35, 255),
            'ramp': ((88, 10, 28), (168, 24, 48), (222, 40, 70), (255, 112, 138)),
            'v_lo': 44, 'v_hi': 234,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(20, 10, 28), rim_rgb=(246, 112, 228), rim_strength=0.35, bounce_rgb=(32, 10, 56), bounce_strength=0.22)


def tint_kaioken_100(image: Image.Image) -> Image.Image:
    """Kaioken x100 Goku: blazing crimson-scarlet hair, fiery orange gi, deep royal cobalt belt & boots."""
    return _apply_rgb_ramp_zones(image, [
        {
            'h_ranges': [(24, 58)], 's_range': (95, 255), 'v_range': (40, 255),
            'ramp': ((46, 6, 12), (124, 14, 22), (198, 28, 36), (242, 52, 42), (255, 86, 52)),
            'v_lo': 50, 'v_hi': 242,
        },
        {
            'h_ranges': [(8, 28)], 's_range': (165, 255), 'v_range': (40, 255),
            'ramp': ((98, 22, 6), (178, 52, 12), (236, 92, 22), (255, 168, 62)),
            'v_lo': 50, 'v_hi': 238,
        },
        {
            'h_ranges': [(128, 182)], 's_range': (55, 255), 'v_range': (35, 255),
            'ramp': ((12, 22, 68), (24, 50, 128), (42, 82, 186), (92, 138, 236)),
            'v_lo': 42, 'v_hi': 228,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(32, 8, 10), rim_rgb=(255, 84, 66), rim_strength=0.36, bounce_rgb=(54, 10, 12), bounce_strength=0.22)


def tint_void_jiren(image: Image.Image) -> Image.Image:
    """Void Jiren: crisp pale lavender-white skin, abyssal obsidian void suit with glowing crimson edge."""
    return _apply_rgb_ramp_zones(image, [
        {
            'h_ranges': [(0, 18), (226, 255)], 's_range': (80, 255), 'v_range': (35, 255),
            'ramp': ((12, 6, 16), (28, 12, 24), (58, 20, 42), (146, 26, 60), (222, 46, 86)),
            'v_lo': 48, 'v_hi': 236,
        },
        {
            's_range': (0, 44), 'v_range': (72, 255),
            'ramp': ((124, 110, 132), (176, 162, 184), (212, 200, 218), (246, 240, 248)),
            'v_lo': 76, 'v_hi': 242,
        },
    ], protect_skin=False, protect_outline=True, outline_rgb=(18, 8, 22), rim_rgb=(246, 62, 110), rim_strength=0.35, bounce_rgb=(34, 8, 24), bounce_strength=0.24)


def tint_shadow_trunks(image: Image.Image) -> Image.Image:
    """Shadow Trunks (SSJ Rage): Spirit-Sword ice-cyan hair, dark slate-navy jacket, crimson scarf."""
    return _apply_rgb_ramp_zones(image, [
        {
            'h_ranges': [(24, 58)], 's_range': (95, 255), 'v_range': (40, 255),
            'ramp': ((18, 84, 132), (48, 158, 214), (96, 218, 250), (212, 252, 255)),
            'v_lo': 50, 'v_hi': 242,
        },
        {
            'h_ranges': [(130, 184)], 's_range': (45, 255), 'v_range': (35, 255),
            'ramp': ((12, 18, 36), (30, 44, 72), (54, 74, 108), (102, 132, 174)),
            'v_lo': 42, 'v_hi': 224,
        },
        {
            'h_ranges': [(0, 16), (232, 255)], 's_range': (88, 255), 'v_range': (35, 255),
            'ramp': ((86, 10, 22), (164, 24, 42), (216, 38, 56), (255, 102, 112)),
            'v_lo': 44, 'v_hi': 234,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(10, 20, 32), rim_rgb=(118, 242, 255), rim_strength=0.35, bounce_rgb=(16, 24, 48), bounce_strength=0.22)


# --- 9 BRAND-NEW OFFICIAL-REFERENCE-MODELED CHARACTERS (slots 61..69) ---

def tint_golden_frieza(image: Image.Image) -> Image.Image:
    """Golden Frieza (Resurrection 'F'): metallic 24K bronze-gold armor, royal violet-indigo dome/gems, lavender face/hands."""
    return _apply_rgb_ramp_zones(image, [
        # Head dome, chest oval & shin gems -> deep glossy royal violet-indigo.
        {
            'h_ranges': [(172, 232)], 's_range': (40, 255), 'v_range': (35, 255),
            'ramp': ((34, 14, 82), (68, 34, 152), (108, 62, 208), (178, 138, 246)),
            'v_lo': 46, 'v_hi': 238,
        },
        # Mid-gray face/hands/feet mask -> muted dusty lavender-plum.
        {
            's_range': (0, 44), 'v_range': (40, 178),
            'ramp': ((58, 34, 68), (98, 64, 112), (144, 104, 158), (186, 152, 198)),
            'v_lo': 46, 'v_hi': 176,
        },
        # White bio-armor & tail -> rich metallic 24K bronze-gold!
        {
            's_range': (0, 44), 'v_range': (179, 255),
            'ramp': ((126, 80, 8), (198, 140, 20), (242, 206, 62), (255, 244, 168)),
            'v_lo': 172, 'v_hi': 250,
        },
    ], protect_skin=False, protect_outline=True, outline_rgb=(36, 20, 6), rim_rgb=(255, 236, 128), rim_strength=0.34, bounce_rgb=(58, 32, 8), bounce_strength=0.22)


def tint_ego_vegeta_ultra(image: Image.Image) -> Image.Image:
    """Ego Vegeta Ultra (DBS Manga Destruction Aura): deep glowing magenta-violet hair, matte obsidian armor, gold trim."""
    return _apply_rgb_ramp_zones(image, [
        {
            'h_ranges': [(170, 238)], 's_range': (38, 255), 'v_range': (35, 255),
            'ramp': ((46, 8, 86), (112, 24, 184), (178, 56, 238), (240, 146, 255)),
            'v_lo': 44, 'v_hi': 240,
        },
        {
            'h_ranges': [(132, 186)], 's_range': (45, 255), 'v_range': (35, 255),
            'ramp': ((12, 10, 24), (28, 20, 48), (54, 38, 88), (92, 68, 138)),
            'v_lo': 38, 'v_hi': 224,
        },
        {
            's_range': (0, 44), 'v_range': (170, 255),
            'ramp': ((126, 84, 10), (206, 152, 28), (248, 212, 88), (255, 244, 178)),
            'v_lo': 168, 'v_hi': 250,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(26, 8, 38), rim_rgb=(228, 128, 255), rim_strength=0.36, bounce_rgb=(36, 8, 58), bounce_strength=0.24)


def tint_orange_piccolo(image: Image.Image) -> Image.Image:
    """Orange Piccolo (DBS Super Hero): warm golden-tangerine orange skin, deep royal purple gi, matte charcoal belt."""
    return _apply_rgb_ramp_zones(image, [
        # Namekian green skin -> authentic Orange Piccolo golden-tangerine!
        {
            'h_ranges': [(46, 118)], 's_range': (42, 255), 'v_range': (35, 255),
            'ramp': ((134, 52, 8), (202, 104, 16), (242, 148, 36), (255, 198, 92)),
            'v_lo': 46, 'v_hi': 238,
        },
        # Purple gi -> deep rich royal violet-plum.
        {
            'h_ranges': [(172, 232)], 's_range': (38, 255), 'v_range': (35, 255),
            'ramp': ((34, 14, 56), (72, 36, 108), (108, 62, 154), (146, 98, 192)),
            'v_lo': 42, 'v_hi': 224,
        },
        # Belt/sash blue/red -> deep matte charcoal-black.
        {
            'h_ranges': [(128, 176)], 's_range': (45, 255), 'v_range': (35, 255),
            'ramp': ((16, 16, 22), (38, 38, 48), (68, 68, 82), (98, 98, 116)),
            'v_lo': 38, 'v_hi': 220,
        },
    ], protect_skin=False, protect_outline=True, outline_rgb=(36, 14, 6), rim_rgb=(255, 206, 108), rim_strength=0.33, bounce_rgb=(54, 18, 10), bounce_strength=0.22)


def tint_cell_max(image: Image.Image) -> Image.Image:
    """Cell Max (DBS Super Hero): glossy crimson-scarlet bio-armor carapace, Cell-Max lime-green skin/tail, dark joints."""
    return _apply_rgb_ramp_zones(image, [
        # Dark slate/purple/blue armor plates -> glossy crimson-scarlet carapace!
        {
            'h_ranges': [(128, 228)], 's_range': (36, 255), 'v_range': (35, 255),
            'ramp': ((58, 8, 12), (124, 18, 22), (192, 34, 36), (238, 80, 68)),
            'v_lo': 42, 'v_hi': 230,
        },
        # Green skin/legs/tail -> vibrant Cell-Max lime-green!
        {
            'h_ranges': [(44, 116)], 's_range': (45, 255), 'v_range': (35, 255),
            'ramp': ((34, 82, 16), (74, 142, 34), (118, 198, 56), (176, 236, 108)),
            'v_lo': 42, 'v_hi': 238,
        },
        # Neutral whites/grays -> dark obsidian armor joints.
        {
            's_range': (0, 36), 'v_range': (38, 175),
            'ramp': ((16, 14, 18), (36, 30, 42), (62, 54, 72)),
            'v_lo': 42, 'v_hi': 170,
        },
    ], protect_skin=False, protect_outline=True, outline_rgb=(28, 8, 10), rim_rgb=(255, 112, 88), rim_strength=0.33, bounce_rgb=(28, 10, 26), bounce_strength=0.22)


def tint_masked_goku_black(image: Image.Image) -> Image.Image:
    """Masked Goku Black (SDBH Crimson-Masked): matte obsidian iron coat, glowing crimson accents, neon magenta hair."""
    return _apply_rgb_ramp_zones(image, [
        {
            'h_ranges': [(200, 252)], 's_range': (45, 255), 'v_range': (35, 255),
            'ramp': ((86, 12, 56), (176, 32, 116), (242, 76, 162), (255, 188, 224)),
            'v_lo': 48, 'v_hi': 242,
        },
        {
            's_range': (0, 56), 'v_range': (36, 168),
            'ramp': ((10, 10, 16), (26, 26, 38), (52, 52, 70), (92, 92, 116)),
            'v_lo': 40, 'v_hi': 168,
        },
        {
            'h_ranges': [(0, 16), (236, 255)], 's_range': (100, 255), 'v_range': (38, 255),
            'ramp': ((92, 8, 20), (186, 20, 44), (244, 52, 78), (255, 128, 138)),
            'v_lo': 46, 'v_hi': 234,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(18, 6, 14), rim_rgb=(255, 76, 146), rim_strength=0.35, bounce_rgb=(28, 6, 20), bounce_strength=0.24)


def tint_true_mui_goku(image: Image.Image) -> Image.Image:
    """True Perfected MUI Goku: blazing diamond-white hair, icy cyan-silver glints, torn royal cobalt belt & dark indigo pants."""
    return _apply_rgb_ramp_zones(image, [
        {
            's_range': (0, 48), 'v_range': (148, 255),
            'ramp': ((118, 142, 186), (178, 204, 238), (226, 240, 255), (254, 255, 255)),
            'v_lo': 142, 'v_hi': 250,
        },
        {
            'h_ranges': [(8, 34)], 's_range': (165, 255), 'v_range': (40, 255),
            'ramp': ((18, 28, 62), (38, 56, 114), (72, 98, 168), (116, 146, 214)),
            'v_lo': 48, 'v_hi': 236,
        },
        {
            'h_ranges': [(128, 182)], 's_range': (55, 255), 'v_range': (35, 255),
            'ramp': ((20, 56, 142), (48, 112, 224), (108, 186, 255), (204, 240, 255)),
            'v_lo': 42, 'v_hi': 232,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(14, 22, 42), rim_rgb=(210, 242, 255), rim_strength=0.36, bounce_rgb=(24, 42, 96), bounce_strength=0.22)


def tint_ssj3_bardock(image: Image.Image) -> Image.Image:
    """SSJ3 Xeno Bardock: radiant solar-gold mane ramp, blood-red bandana & sash, gunmetal Time-Breaker armor."""
    return _apply_rgb_ramp_zones(image, [
        # SSJ gold hair -> intense solar-gold 5-stop ramp.
        {
            'h_ranges': [(24, 58)], 's_range': (90, 255), 'v_range': (40, 255),
            'ramp': ((126, 74, 8), (204, 146, 18), (248, 206, 48), (255, 240, 138), (255, 252, 214)),
            'v_lo': 52, 'v_hi': 242,
        },
        # Red bandana & cuffs -> fierce crimson-scarlet.
        {
            'h_ranges': [(0, 16), (234, 255)], 's_range': (88, 255), 'v_range': (35, 255),
            'ramp': ((86, 10, 18), (168, 20, 34), (226, 42, 52), (255, 112, 106)),
            'v_lo': 44, 'v_hi': 234,
        },
        # Armor greens/blues/grays -> matte gunmetal Time-Breaker steel.
        {
            'h_ranges': [(46, 190)], 's_range': (32, 255), 'v_range': (35, 255),
            'ramp': ((18, 20, 28), (44, 48, 62), (78, 84, 104), (122, 132, 156)),
            'v_lo': 40, 'v_hi': 224,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(28, 16, 8), rim_rgb=(255, 224, 96), rim_strength=0.34, bounce_rgb=(36, 16, 10), bounce_strength=0.22)


def tint_janemba_black(image: Image.Image) -> Image.Image:
    """Black Janemba (SDBH): sleek dark gunmetal-slate carapace armor over vibrant demon crimson-red skin!"""
    return _apply_rgb_ramp_zones(image, [
        # Purple carapace armor (helmet, shoulders, chest, horns) -> dark gunmetal-slate steel!
        {
            'h_ranges': [(168, 232)], 's_range': (38, 255), 'v_range': (35, 255),
            'ramp': ((14, 18, 26), (32, 42, 56), (56, 72, 92), (96, 122, 146), (144, 174, 202)),
            'v_lo': 42, 'v_hi': 234,
        },
        # Crimson-red demon skin (face, arms, torso, legs) -> blazing scarlet-red!
        {
            'h_ranges': [(0, 18), (228, 255)], 's_range': (72, 255), 'v_range': (35, 255),
            'ramp': ((86, 10, 16), (156, 22, 30), (216, 42, 48), (248, 98, 102)),
            'v_lo': 44, 'v_hi': 236,
        },
    ], protect_skin=False, protect_outline=True, outline_rgb=(16, 14, 22), rim_rgb=(162, 198, 232), rim_strength=0.32, bounce_rgb=(42, 8, 14), bounce_strength=0.24)


def tint_god_kid_buu(image: Image.Image) -> Image.Image:
    """Pure God Ki Kid Buu: pearlescent cosmic silver-violet skin, midnight-indigo pants, 24K gold Majin belt."""
    return _apply_rgb_ramp_zones(image, [
        # Bubblegum pink Majin skin -> pearlescent cosmic silver-lavender!
        {
            'h_ranges': [(200, 255), (0, 10)], 's_range': (40, 255), 'v_range': (45, 255),
            'ramp': ((112, 94, 148), (168, 148, 208), (216, 202, 242), (248, 242, 255)),
            'v_lo': 52, 'v_hi': 242,
        },
        # White pants -> midnight-indigo god trousers.
        {
            's_range': (0, 36), 'v_range': (120, 255),
            'ramp': ((18, 16, 48), (42, 38, 96), (76, 72, 152), (118, 114, 198)),
            'v_lo': 115, 'v_hi': 248,
        },
        # Gold belt/M -> gleaming 24K gold.
        {
            'h_ranges': [(18, 46)], 's_range': (155, 255), 'v_range': (55, 255),
            'ramp': ((126, 80, 8), (206, 152, 24), (248, 218, 86), (255, 246, 184)),
            'v_lo': 68, 'v_hi': 240,
        },
    ], protect_skin=False, protect_outline=True, outline_rgb=(22, 12, 38), rim_rgb=(172, 242, 255), rim_strength=0.34, bounce_rgb=(36, 14, 68), bounce_strength=0.22)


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
    'golden-frieza': tint_golden_frieza,
    'ego-vegeta-ultra': tint_ego_vegeta_ultra,
    'orange-piccolo': tint_orange_piccolo,
    'cell-max': tint_cell_max,
    'masked-goku-black': tint_masked_goku_black,
    'true-mui-goku': tint_true_mui_goku,
    'ssj3-bardock': tint_ssj3_bardock,
    'janemba-black': tint_janemba_black,
    'god-kid-buu': tint_god_kid_buu,
}

# 24 playable modded fighters -> frames 46..69 inside personagem_select_sprite-sheet0.png (3 full 8-slot pages!)
# (mod_id, base_fighter_id, mode, out_subdir, prefixes, spark_rgb_pair, corner_rgb)
MOD_FIGHTERS = [
    ('gogito', 2, 'gogito-fusion', 'gogito', ('gogetassjblue_', 'vegettossjblue_'), ((110, 242, 255), (255, 210, 77)), (110, 242, 255)),
    ('lol', 3, 'purple', '', ('vegettossjblue_',), ((198, 128, 255), (150, 92, 255)), (192, 107, 255)),
    ('ndx', 2, 'purple', '', ('gogetassjblue_',), ((198, 128, 255), (150, 92, 255)), (192, 107, 255)),
    ('ue-vegito', 3, 'ue-vegito', 'ue-vegito', ('vegettossjblue_',), ((210, 98, 255), (255, 214, 92)), (192, 107, 255)),
    ('ue-gogeta', 2, 'ue-gogeta', 'ue-gogeta', ('gogetassjblue_',), ((226, 86, 255), (255, 198, 92)), (184, 92, 255)),
    ('black-frieza', 35, 'black-frieza', 'black-frieza', ('freeza_',), ((200, 92, 255), (96, 82, 120)), (168, 72, 232)),
    ('golden-cooler', 41, 'golden-cooler', 'golden-cooler', ('cooler_',), ((255, 224, 86), (138, 104, 242)), (248, 208, 62)),
    ('shadow-ui-goku', 1, 'shadow-ui-goku', 'shadow-ui-goku', ('gokuui_',), ((148, 218, 255), (92, 132, 255)), (153, 184, 255)),
    ('ssj5-goku', 45, 'ssj5-goku', 'ssj5-goku', ('gokugt_',), ((242, 246, 255), (242, 142, 42)), (232, 237, 247)),
    ('broly-ssj4-berserk', 9, 'broly-ssj4-berserk', 'broly-ssj4-berserk', ('brolyz_',), ((242, 58, 42), (255, 186, 58)), (232, 58, 48)),
    ('xeno-goku-black', 19, 'xeno-goku-black', 'xeno-goku-black', ('gokublackrose_',), ((255, 132, 192), (218, 42, 82)), (255, 110, 182)),
    ('gohan-beast-max', 15, 'gohan-beast-max', 'gohan-beast-max', ('gohanbeast_',), ((242, 104, 224), (226, 240, 255)), (242, 104, 224)),
    ('kaioken-100', 18, 'kaioken-100', 'kaioken-100', ('gokussj_',), ((255, 58, 58), (255, 158, 52)), (255, 59, 59)),
    ('void-jiren', 22, 'void-jiren', 'void-jiren', ('jiren_',), ((242, 56, 104), (118, 42, 74)), (242, 56, 104)),
    ('shadow-trunks', 20, 'shadow-trunks', 'shadow-trunks', ('miraitrunks_',), ((84, 230, 255), (224, 52, 68)), (84, 230, 255)),
    # Brand-new playable fighters (MODS 3/3 + slot 7 of MODS 2/3):
    ('golden-frieza', 35, 'golden-frieza', 'golden-frieza', ('freeza_',), ((255, 228, 88), (156, 102, 242)), (255, 214, 62)),
    ('ego-vegeta-ultra', 34, 'ego-vegeta-ultra', 'ego-vegeta-ultra', ('vegetaegosuperior_',), ((216, 92, 255), (255, 218, 92)), (204, 88, 255)),
    ('orange-piccolo', 28, 'orange-piccolo', 'orange-piccolo', ('piccolo_',), ((255, 158, 42), (146, 86, 212)), (255, 152, 36)),
    ('cell-max', 32, 'cell-max', 'cell-max', ('cell_',), ((242, 62, 52), (132, 228, 68)), (234, 58, 48)),
    ('masked-goku-black', 19, 'masked-goku-black', 'masked-goku-black', ('gokublackrose_',), ((255, 76, 152), (255, 58, 82)), (255, 68, 146)),
    ('true-mui-goku', 1, 'true-mui-goku', 'true-mui-goku', ('gokuui_',), ((238, 248, 255), (96, 186, 255)), (214, 242, 255)),
    ('ssj3-bardock', 14, 'ssj3-bardock', 'ssj3-bardock', ('bardockssj_',), ((255, 218, 68), (242, 58, 52)), (255, 214, 58)),
    ('janemba-black', 24, 'janemba-black', 'janemba-black', ('janemba_',), ((158, 198, 232), (238, 56, 62)), (146, 192, 228)),
    ('god-kid-buu', 33, 'god-kid-buu', 'god-kid-buu', ('kidbuu_',), ((208, 182, 255), (112, 242, 255)), (198, 168, 255)),
]

# Backward-compatible tuple view for tests and cross-checks.
MOD_PORTRAITS = [(m[0], m[1], m[2], 0, 100, 100, 100) for m in MOD_FIGHTERS]


def crop_select_tile(atlas: Image.Image, fighter_id: int) -> Image.Image:
    """Crop one 40x56 pixel portrait cell from personagem_select_sprite-sheet0.png."""
    x = (fighter_id % COLS) * STEP_X + 1
    y = (fighter_id // COLS) * STEP_Y + 1
    return atlas.crop((x, y, x + CELL_W, y + CELL_H)).convert('RGBA')


def _add_pixel_aura(portrait: Image.Image, sparks, corner_rgb) -> Image.Image:
    """Stamp rich multi-layer pixel-art arcade aura: sel-out ring, white-hot ki glints, flares, and brackets."""
    c1, c2 = sparks
    out = _apply_pixel_sel_outline(portrait, c1, alpha_val=175)
    w, h = out.size
    out = _apply_pixel_rim_light(
        out, (255, 255, 255), strength=0.22, bounce_rgb=c2, bounce_strength=0.14
    )
    # High-detail layered ki flame sparks & diagonal energy shards on empty pixels only.
    spark_coords = [
        # Top-left flare cluster
        (3, 5, c1, 245), (4, 6, c2, 215), (3, 4, (255, 255, 255), 210), (2, 6, c1, 160), (4, 5, (255, 255, 255), 145),
        # Top-right flare cluster
        (w - 4, 5, c2, 245), (w - 5, 7, c1, 215), (w - 4, 4, (255, 255, 255), 210), (w - 3, 6, c2, 160),
        # Vertical ascending ki streaks
        (2, 16, c1, 200), (2, 17, (255, 255, 255), 165), (2, 18, c2, 225), (2, 19, c1, 170),
        (w - 3, 19, c2, 200), (w - 3, 20, (255, 255, 255), 165), (w - 3, 21, c1, 225), (w - 3, 22, c2, 170),
        # Side mid-frame shards
        (5, 11, c1, 225), (6, 12, c2, 165), (w - 6, 13, c2, 225), (w - 7, 14, c1, 165),
        (3, 28, c2, 195), (3, 29, c1, 145), (w - 4, 30, c1, 195), (w - 4, 31, c2, 145),
        (3, 36, c1, 205), (4, 37, c2, 150), (w - 4, 38, c2, 205), (w - 5, 39, c1, 150),
        # Crown glints
        (7, 3, c2, 235), (8, 2, (255, 255, 255), 175), (w - 8, 3, c1, 235), (w - 9, 2, (255, 255, 255), 175),
        (6, 2, c1, 185), (w - 7, 2, c2, 185),
        # Lower aura rise
        (4, 44, c2, 205), (3, 45, c1, 150), (w - 5, 45, c1, 205), (w - 4, 46, c2, 150),
        (6, 49, c1, 165), (w - 7, 49, c2, 165),
    ]
    for sx, sy, rgb, a in spark_coords:
        if 0 <= sx < w and 0 <= sy < h and out.getpixel((sx, sy))[3] == 0:
            out.putpixel((sx, sy), (*rgb, a))
    # Subtle top arcade scan-trim & deep bottom pedestal vignette.
    for x in range(3, w - 3):
        if out.getpixel((x, 0))[3] == 0:
            out.putpixel((x, 0), (*corner_rgb, 140 if x % 2 == 0 else 85))
        if out.getpixel((x, 1))[3] == 0 and x % 4 == 0:
            out.putpixel((x, 1), (*c2, 85))
        if out.getpixel((x, h - 1))[3] == 0:
            out.putpixel((x, h - 1), (8, 8, 18, 185))
        if out.getpixel((x, h - 2))[3] == 0 and x % 2 == 0:
            out.putpixel((x, h - 2), (*corner_rgb, 95))
    # Crisp 2px corner brackets (exact alpha 235 preserved).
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
        left = tint_fn(crop_select_tile(atlas, 2)).crop((0, 0, CELL_W // 2, CELL_H))
        right = tint_fn(crop_select_tile(atlas, 3)).crop((CELL_W // 2, 0, CELL_W, CELL_H))
        out = Image.new('RGBA', (CELL_W, CELL_H), (0, 0, 0, 0))
        out.paste(left, (0, 0))
        out.paste(right, (CELL_W // 2, 0))
        for y in range(CELL_H):
            seam_color = (110, 242, 255, 210) if y % 2 == 0 else (255, 210, 77, 195)
            cur = out.getpixel((CELL_W // 2, y))
            if y < 12 or y >= CELL_H - 8 or cur[3] < 64:
                out.putpixel((CELL_W // 2, y), seam_color)
        return _add_pixel_aura(out, sparks, corner_rgb)
    base = tint_fn(crop_select_tile(atlas, fighter_id))
    return _add_pixel_aura(base, sparks, corner_rgb)


def portrait_cell_pos(frame_id: int) -> tuple[int, int]:
    """Return (x, y) top-left coordinate of a 40x56 frame inside personagem_select_sprite-sheet0.png."""
    return ((frame_id % COLS) * STEP_X + 1, (frame_id // COLS) * STEP_Y + 1)


def patch_select_atlas(atlas: Image.Image, portraits: list[tuple[str, Image.Image]]) -> tuple[Image.Image, list[dict]]:
    """Paste modded pixel-art portraits into unused frames 46..69 of the real 1024x1024 Character Select atlas."""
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
    print(f'Created {len(MOD_FIGHTERS)} high-detail pixel-art modded portraits in mod-portraits/.', flush=True)
    return len(MOD_FIGHTERS), placed


def find_fighter_sheets(source_dir: Path, prefixes) -> list[Path]:
    return sorted(
        p for p in source_dir.glob('*.png')
        if any(p.name.startswith(pref + 'inimigo-') or p.name.startswith(pref + 'jogador-') for pref in prefixes)
    )


def build_fan_sprites(root: Path) -> tuple[dict[str, int], list[dict]]:
    """Bake high-detail pixel-art PNG sprite sheets for all 24 modded fighters directly from game sheets."""
    source_dir = root / 'images'
    output_dir = root / 'fan-sprites'
    output_dir.mkdir(exist_ok=True)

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
    print(f'Created {total_sheets} high-detail pixel-art modded sprite sheets across {len(counts)} fighters and {portrait_count} portraits.', flush=True)
    return counts, placed
