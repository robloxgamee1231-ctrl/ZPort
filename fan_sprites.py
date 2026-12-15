"""Create real pixel-art modded fighter sprite sheets and portraits from the game's own assets.

Every fighter uses multi-stop RGB palette ramps sampled directly from official Dragon Ball
artwork / reference designs (never blind CSS hue-rotate filters), preserving alpha, natural
skin tones, crisp tinted pixel-art outlines, and 1px directional rim highlights."""
from pathlib import Path
from PIL import Image, ImageChops

LEGACY_PREFIXES = ('gogetassjblue_', 'vegettossjblue_')

# Exact personagem_select_sprite-sheet0.png cell geometry (1024x1024 atlas, verified from select-layout.json).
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


def _apply_pixel_rim_light(rgba: Image.Image, rim_rgb, strength: float = 0.32, skin_mask=None, v_band=None) -> Image.Image:
    """Apply crisp 1px top-left directional pixel-art rim highlight along exposed silhouette edges."""
    if not rim_rgb or strength <= 0:
        return rgba
    w, h = rgba.size
    r, g, b, alpha = rgba.split()
    rgb = Image.merge('RGB', (r, g, b))
    opaque = _range_mask(alpha, 200, 255)
    left_opaque = ImageChops.offset(opaque, 1, 0)
    left_opaque.paste(0, (0, 0, 1, h))
    top_opaque = ImageChops.offset(opaque, 0, 1)
    top_opaque.paste(0, (0, 0, w, 1))
    rim_mask = ImageChops.lighter(
        ImageChops.subtract(opaque, left_opaque),
        ImageChops.subtract(opaque, top_opaque),
    )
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
    rim_strength: float = 0.28,
) -> Image.Image:
    """Apply ordered semantic zones using hand-tuned multi-stop RGB palette ramps (zero hue-rotate!).

    Each zone dict holds:
      - h_ranges, s_range, v_range (matching mask on the original pixel)
      - ramp: tuple/list of (R, G, B) stops from deepest shadow to brightest highlight
      - v_lo / v_hi: luminance range used to normalize shading (defaults to zone's v_range)
      - steps: optional discrete pixel-art shading steps (0 = smooth ramp)
      - protect: True to claim pixels untouched (e.g. keep Frieza's white skin crisp!)
    """
    rgba = image.convert('RGBA')
    r, g, b, alpha = rgba.split()
    rgb = Image.merge('RGB', (r, g, b))
    h, s, v = rgb.convert('HSV').split()

    # Use perceptual luminance so colored shadows map cleanly along each RGB ramp.
    luma = rgb.convert('L')

    blocked = _range_mask(v, 0, 34) if protect_outline else Image.new('L', image.size, 0)
    skin_mask = (
        _build_zone_mask(h, s, v, h_ranges=[(6, 30)], s_range=(35, 178), v_range=(95, 255))
        if (protect_skin or rim_rgb is not None)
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
    if rim_rgb is not None:
        result = _apply_pixel_rim_light(result, rim_rgb, strength=rim_strength, skin_mask=skin_mask, v_band=luma)
    return result


# ---------------------------------------------------------------------------
# Official-reference-matched multi-stop RGB palette ramps for all 15 fighters
# ---------------------------------------------------------------------------

def tint_purple(image: Image.Image) -> Image.Image:
    """Lol & Ndx: dark royal-violet gi/vest with bright amethyst hair & aura (skin/outlines kept sharp)."""
    return _apply_rgb_ramp_zones(image, [
        {
            'h_ranges': [(112, 178)], 's_range': (65, 255), 'v_range': (145, 255),
            'ramp': ((92, 32, 178), (156, 76, 236), (216, 158, 255), (242, 212, 255)),
            'v_lo': 135, 'v_hi': 248,
        },
        {
            'h_ranges': [(112, 178)], 's_range': (55, 255), 'v_range': (35, 144),
            'ramp': ((24, 12, 52), (58, 28, 124), (104, 54, 186)),
            'v_lo': 36, 'v_hi': 144,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(24, 12, 38), rim_rgb=(204, 152, 255), rim_strength=0.24)


def tint_gogito(image: Image.Image) -> Image.Image:
    """Gogito (Gogeta x Vegito): platinum-cyan fusion hair, midnight indigo vest/gi, 24K gold trim."""
    return _apply_rgb_ramp_zones(image, [
        # Dark blue vest/gi/gloves -> deep royal midnight indigo.
        {
            'h_ranges': [(138, 182)], 's_range': (55, 255), 'v_range': (35, 162),
            'ramp': ((16, 18, 52), (38, 44, 118), (82, 92, 192)),
            'v_lo': 38, 'v_hi': 160,
        },
        # Bright SSJ Blue hair/aura -> luminous electric platinum-cyan.
        {
            'h_ranges': [(110, 156)], 's_range': (55, 255), 'v_range': (155, 255),
            'ramp': ((24, 116, 188), (72, 212, 255), (178, 248, 255), (238, 255, 255)),
            'v_lo': 148, 'v_hi': 248,
        },
        # Metamoru pads/sash/Potara trim -> bright 24K fusion gold.
        {
            'h_ranges': [(18, 46)], 's_range': (175, 255), 'v_range': (55, 255),
            'ramp': ((132, 84, 10), (228, 174, 30), (255, 232, 118)),
            'v_lo': 70, 'v_hi': 240,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(16, 16, 36), rim_rgb=(132, 246, 255), rim_strength=0.30)


def tint_ue_vegito(image: Image.Image) -> Image.Image:
    """Ultra Ego Vegito (Toyotaro DBS manga violet): vivid magenta-purple hair, obsidian-plum gi, gold Potara trim."""
    return _apply_rgb_ramp_zones(image, [
        # Bright cyan hair/aura -> official Ultra Ego magenta-violet ramp.
        {
            'h_ranges': [(110, 176)], 's_range': (55, 255), 'v_range': (130, 255),
            'ramp': ((52, 12, 92), (132, 34, 204), (198, 86, 255), (242, 182, 255)),
            'v_lo': 118, 'v_hi': 248,
        },
        # Deep blue gi -> obsidian-plum battle suit.
        {
            'h_ranges': [(135, 185)], 's_range': (50, 255), 'v_range': (35, 132),
            'ramp': ((18, 12, 32), (46, 26, 74), (88, 52, 132)),
            'v_lo': 36, 'v_hi': 132,
        },
        # Potara/gloves/boots trim -> crisp metallic gold.
        {
            'h_ranges': [(18, 46)], 's_range': (175, 255), 'v_range': (55, 255),
            'ramp': ((138, 92, 12), (232, 180, 34), (255, 236, 132)),
            'v_lo': 70, 'v_hi': 240,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(28, 10, 38), rim_rgb=(218, 128, 255), rim_strength=0.30)


def tint_ue_gogeta(image: Image.Image) -> Image.Image:
    """Ultra Ego Gogeta: intense royal magenta hair, midnight charcoal-plum vest, burnished amber-gold pads."""
    return _apply_rgb_ramp_zones(image, [
        {
            'h_ranges': [(110, 176)], 's_range': (55, 255), 'v_range': (122, 255),
            'ramp': ((56, 10, 88), (146, 30, 210), (214, 88, 255), (248, 190, 255)),
            'v_lo': 112, 'v_hi': 248,
        },
        {
            'h_ranges': [(135, 185)], 's_range': (48, 255), 'v_range': (35, 124),
            'ramp': ((16, 12, 28), (42, 24, 60), (78, 46, 108)),
            'v_lo': 36, 'v_hi': 124,
        },
        {
            'h_ranges': [(18, 46)], 's_range': (175, 255), 'v_range': (55, 255),
            'ramp': ((142, 74, 8), (232, 146, 24), (255, 216, 98)),
            'v_lo': 68, 'v_hi': 240,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(30, 10, 34), rim_rgb=(234, 118, 255), rim_strength=0.32)


def tint_black_frieza(image: Image.Image) -> Image.Image:
    """Black Frieza (official DBS manga colors!): crisp white face/hands/abs, obsidian graphite armor, vivid violet gems."""
    return _apply_rgb_ramp_zones(image, [
        # KEEP bright pale white skin/face/chest crisp white like the official manga reveal!
        {'s_range': (0, 36), 'v_range': (202, 255), 'protect': True},
        # Mid/dark neutral torso/neck/mask/arm armor -> glossy obsidian graphite (never flat black mud!).
        {
            's_range': (0, 48), 'v_range': (36, 201),
            'ramp': ((20, 17, 26), (48, 42, 56), (92, 82, 104)),
            'v_lo': 40, 'v_hi': 196,
        },
        # Head dome, shoulder orbs, forearm & shin gems -> vivid royal violet-magenta glossy gems!
        {
            'h_ranges': [(172, 232)], 's_range': (40, 255), 'v_range': (35, 255),
            'ramp': ((66, 12, 104), (146, 32, 188), (218, 92, 255), (244, 172, 255)),
            'v_lo': 48, 'v_hi': 238,
        },
    ], protect_skin=False, protect_outline=True, outline_rgb=(18, 14, 24), rim_rgb=(204, 174, 242), rim_strength=0.28)


def tint_golden_cooler(image: Image.Image) -> Image.Image:
    """Golden Cooler (official SDBH colors!): 24K metallic yellow-gold armor, indigo-purple gems, dusty-pink skin."""
    return _apply_rgb_ramp_zones(image, [
        # KEEP exposed magenta-pink skin (hands/mouth/neck) natural warm rose-pink!
        {
            'h_ranges': [(228, 255), (0, 14)], 's_range': (55, 255), 'v_range': (65, 255),
            'ramp': ((118, 52, 78), (202, 114, 146), (238, 172, 196)),
            'v_lo': 70, 'v_hi': 238,
        },
        # KEEP head/chest/forearm/shin gems vivid royal indigo-violet (do NOT turn them yellow!).
        {
            'h_ranges': [(168, 228)], 's_range': (45, 255), 'v_range': (35, 255),
            'ramp': ((32, 16, 78), (82, 52, 158), (156, 124, 242)),
            'v_lo': 44, 'v_hi': 232,
        },
        # Armor plates, horns & battle mask -> bright metallic yellow-gold!
        {
            's_range': (0, 56), 'v_range': (42, 255),
            'ramp': ((112, 74, 8), (212, 160, 28), (248, 224, 86), (255, 246, 182)),
            'v_lo': 52, 'v_hi': 242,
        },
    ], protect_skin=False, protect_outline=True, outline_rgb=(36, 22, 6), rim_rgb=(255, 236, 128), rim_strength=0.30)


def tint_shadow_ui_goku(image: Image.Image) -> Image.Image:
    """Shadow UI Goku: cold spectral silver-blue hair, midnight slate-black gi, cobalt belt & boots."""
    return _apply_rgb_ramp_zones(image, [
        # Orange gi -> midnight slate-charcoal.
        {
            'h_ranges': [(8, 34)], 's_range': (165, 255), 'v_range': (40, 255),
            'ramp': ((18, 22, 34), (48, 56, 76), (88, 100, 126)),
            'v_lo': 50, 'v_hi': 232,
        },
        # Blue belt/wristbands/boots -> rich cobalt-cyan.
        {
            'h_ranges': [(128, 182)], 's_range': (55, 255), 'v_range': (35, 255),
            'ramp': ((18, 40, 104), (46, 94, 202), (108, 168, 248)),
            'v_lo': 42, 'v_hi': 232,
        },
        # Silver-white UI hair -> cool spectral ice-silver.
        {
            's_range': (0, 48), 'v_range': (152, 255),
            'ramp': ((86, 108, 152), (168, 196, 236), (238, 246, 255)),
            'v_lo': 142, 'v_hi': 250,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(12, 18, 34), rim_rgb=(166, 222, 255), rim_strength=0.30)


def tint_ssj5_goku(image: Image.Image) -> Image.Image:
    """SSJ5 Goku (Dragon Ball AF silver fur/hair + vibrant orange gi pants + frost-blue sash!)."""
    return _apply_rgb_ramp_zones(image, [
        # Red SSJ4 body fur -> radiant pearl silver-white fur (keep h 12..34 orange pants untouched!).
        {
            'h_ranges': [(0, 10), (236, 255)], 's_range': (85, 255), 'v_range': (35, 255),
            'ramp': ((108, 120, 148), (190, 200, 224), (244, 248, 255)),
            'v_lo': 44, 'v_hi': 236,
        },
        # Dark hair/fur mid-neutrals -> bright pearl platinum-silver SSJ5 mane.
        {
            's_range': (0, 48), 'v_range': (36, 160),
            'ramp': ((138, 148, 174), (214, 222, 238), (250, 252, 255)),
            'v_lo': 40, 'v_hi': 148,
        },
        # KEEP orange gi pants vibrant warm amber-orange!
        {
            'h_ranges': [(12, 34)], 's_range': (155, 255), 'v_range': (50, 255),
            'protect': True,
        },
        # Blue sash/wristbands -> icy frost-blue.
        {
            'h_ranges': [(128, 182)], 's_range': (50, 255), 'v_range': (35, 255),
            'ramp': ((88, 128, 176), (168, 204, 236), (230, 244, 255)),
            'v_lo': 42, 'v_hi': 235,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(20, 24, 38), rim_rgb=(236, 244, 255), rim_strength=0.28)


def tint_broly_berserk(image: Image.Image) -> Image.Image:
    """Super Saiyan 4 Limit Breaker Broly (SDBH card!): black-core vermilion hair, crimson fur/waist, gold bracers."""
    return _apply_rgb_ramp_zones(image, [
        # Green LSSJ hair & aura -> black-core blazing vermilion-crimson streaks!
        {
            'h_ranges': [(44, 118)], 's_range': (55, 255), 'v_range': (35, 255),
            'ramp': ((24, 10, 14), (138, 22, 26), (230, 56, 36), (255, 132, 68)),
            'v_lo': 75, 'v_hi': 240,
        },
        # Red sash/waistcloth -> deep royal burgundy-maroon.
        {
            'h_ranges': [(0, 14), (230, 255)], 's_range': (88, 255), 'v_range': (35, 255),
            'ramp': ((60, 10, 28), (118, 22, 50), (182, 46, 86)),
            'v_lo': 42, 'v_hi': 230,
        },
        # Gold collar/bracers/boot trim -> polished bright gold.
        {
            'h_ranges': [(20, 46)], 's_range': (165, 255), 'v_range': (50, 255),
            'ramp': ((138, 92, 12), (232, 180, 32), (255, 232, 118)),
            'v_lo': 68, 'v_hi': 238,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(32, 10, 14), rim_rgb=(255, 108, 74), rim_strength=0.30)


def tint_xeno_goku_black(image: Image.Image) -> Image.Image:
    """Xeno Goku Black (SSJ Rose 3 SDBH): pastel sakura-pink hair -> wine-rose shadow, charcoal-plum coat, crimson cuffs."""
    return _apply_rgb_ramp_zones(image, [
        # Rose hair -> authentic soft sakura-pink highlights & deep wine-rose shadows.
        {
            'h_ranges': [(200, 252)], 's_range': (45, 255), 'v_range': (35, 255),
            'ramp': ((108, 26, 66), (222, 88, 148), (255, 198, 224), (255, 232, 242)),
            'v_lo': 52, 'v_hi': 242,
        },
        # Dark gray/black coat & tunic -> rich charcoal-plum.
        {
            's_range': (0, 56), 'v_range': (36, 152),
            'ramp': ((20, 14, 28), (52, 34, 62), (98, 68, 114)),
            'v_lo': 40, 'v_hi': 152,
        },
        # Sash/cuffs red accents -> vivid crimson.
        {
            'h_ranges': [(0, 16), (236, 255)], 's_range': (112, 255), 'v_range': (40, 255),
            'ramp': ((106, 14, 34), (204, 34, 72), (255, 102, 138)),
            'v_lo': 48, 'v_hi': 234,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(28, 10, 20), rim_rgb=(255, 148, 202), rim_strength=0.30)


def tint_gohan_beast_max(image: Image.Image) -> Image.Image:
    """Gohan Beast Max (official DBS Super Hero colors!): stark ice-silver hair, deep purple gi, crimson belt, magenta rim."""
    return _apply_rgb_ramp_zones(image, [
        # Silver-white Beast hair -> crisp stark ice-silver (never washed pink!).
        {
            's_range': (0, 44), 'v_range': (160, 255),
            'ramp': ((86, 108, 140), (174, 200, 228), (242, 248, 255)),
            'v_lo': 148, 'v_hi': 250,
        },
        # Piccolo purple gi -> rich royal indigo-purple.
        {
            'h_ranges': [(170, 226)], 's_range': (38, 255), 'v_range': (35, 255),
            'ramp': ((40, 18, 84), (92, 46, 158), (148, 92, 214)),
            'v_lo': 42, 'v_hi': 224,
        },
        # Belt/sash -> vivid crimson-red.
        {
            'h_ranges': [(0, 16), (234, 255)], 's_range': (88, 255), 'v_range': (35, 255),
            'ramp': ((118, 16, 36), (218, 36, 66), (255, 106, 134)),
            'v_lo': 44, 'v_hi': 234,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(24, 12, 32), rim_rgb=(244, 104, 224), rim_strength=0.32)


def tint_kaioken_100(image: Image.Image) -> Image.Image:
    """Kaioken x100 Goku (DBZ Kaioken palette!): black-to-crimson hair, blazing orange gi, royal cobalt belt/boots."""
    return _apply_rgb_ramp_zones(image, [
        # Golden SSJ hair -> dark scarlet-crimson Kaioken ramp!
        {
            'h_ranges': [(24, 58)], 's_range': (95, 255), 'v_range': (40, 255),
            'ramp': ((66, 10, 16), (186, 24, 34), (255, 92, 68)),
            'v_lo': 52, 'v_hi': 242,
        },
        # KEEP orange gi fiery Kaioken-lit orange!
        {
            'h_ranges': [(8, 28)], 's_range': (165, 255), 'v_range': (40, 255),
            'ramp': ((126, 34, 8), (232, 86, 18), (255, 158, 52)),
            'v_lo': 52, 'v_hi': 238,
        },
        # KEEP blue belt/wristbands/boots royal cobalt blue!
        {
            'h_ranges': [(128, 182)], 's_range': (55, 255), 'v_range': (35, 255),
            'ramp': ((16, 30, 88), (34, 72, 168), (82, 128, 228)),
            'v_lo': 42, 'v_hi': 228,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(36, 10, 12), rim_rgb=(255, 78, 62), rim_strength=0.34)


def tint_void_jiren(image: Image.Image) -> Image.Image:
    """Void Jiren: crisp pale lavender-white skin (never black mud!), obsidian void suit with glowing crimson trim."""
    return _apply_rgb_ramp_zones(image, [
        # Red Pride Trooper uniform -> abyssal obsidian void suit with glowing crimson highlight edge.
        {
            'h_ranges': [(0, 18), (226, 255)], 's_range': (80, 255), 'v_range': (35, 255),
            'ramp': ((16, 10, 20), (42, 18, 34), (176, 28, 64)),
            'v_lo': 48, 'v_hi': 236,
        },
        # Neutral skin -> crisp pale cool lavender-white.
        {
            's_range': (0, 44), 'v_range': (72, 255),
            'ramp': ((142, 128, 148), (206, 194, 212), (242, 236, 246)),
            'v_lo': 76, 'v_hi': 242,
        },
    ], protect_skin=False, protect_outline=True, outline_rgb=(20, 10, 26), rim_rgb=(242, 56, 104), rim_strength=0.32)


def tint_shadow_trunks(image: Image.Image) -> Image.Image:
    """Shadow Trunks (SSJ Rage palette!): Spirit-Sword ice-cyan hair, dark slate-navy jacket, crimson scarf."""
    return _apply_rgb_ramp_zones(image, [
        # Yellow SSJ hair -> luminous Spirit-Sword ice-cyan.
        {
            'h_ranges': [(24, 58)], 's_range': (95, 255), 'v_range': (40, 255),
            'ramp': ((30, 114, 162), (88, 214, 248), (208, 250, 255)),
            'v_lo': 52, 'v_hi': 242,
        },
        # Blue jacket -> dark slate-navy shadow jacket.
        {
            'h_ranges': [(130, 184)], 's_range': (45, 255), 'v_range': (35, 255),
            'ramp': ((18, 26, 46), (48, 66, 98), (94, 122, 164)),
            'v_lo': 42, 'v_hi': 224,
        },
        # Red scarf -> bold vivid crimson scarf.
        {
            'h_ranges': [(0, 16), (232, 255)], 's_range': (88, 255), 'v_range': (35, 255),
            'ramp': ((112, 14, 28), (208, 34, 52), (255, 92, 104)),
            'v_lo': 44, 'v_hi': 234,
        },
    ], protect_skin=True, protect_outline=True, outline_rgb=(12, 22, 34), rim_rgb=(112, 238, 255), rim_strength=0.32)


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
]

# Backward-compatible tuple view for tests and cross-checks.
MOD_PORTRAITS = [(m[0], m[1], m[2], 0, 100, 100, 100) for m in MOD_FIGHTERS]


def crop_select_tile(atlas: Image.Image, fighter_id: int) -> Image.Image:
    """Crop one 40x56 pixel portrait cell from personagem_select_sprite-sheet0.png."""
    x = (fighter_id % COLS) * STEP_X + 1
    y = (fighter_id // COLS) * STEP_Y + 1
    return atlas.crop((x, y, x + CELL_W, y + CELL_H)).convert('RGBA')


def _add_pixel_aura(portrait: Image.Image, sparks, corner_rgb) -> Image.Image:
    """Stamp crisp 1px sel-out energy contour, pixel ki diamonds, dark rim, and 2px corner brackets."""
    c1, c2 = sparks
    out = _apply_pixel_sel_outline(portrait, c1, alpha_val=175)
    w, h = out.size
    out = _apply_pixel_rim_light(out, (255, 255, 255), strength=0.18)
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
    for x in range(3, w - 3):
        if out.getpixel((x, 0))[3] == 0:
            out.putpixel((x, 0), (*corner_rgb, 115 if x % 2 == 0 else 75))
        if out.getpixel((x, h - 1))[3] == 0:
            out.putpixel((x, h - 1), (8, 8, 16, 160))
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
