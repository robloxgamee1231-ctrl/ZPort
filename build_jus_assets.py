#!/usr/bin/env python3
"""Build-time JUS-scale pixel-art sprite atlas & portrait compiler for Z Legends 3 crossovers.

Processes assets/jus/src/*.png (gitignored green-screen masters) into clean, committed,
Construct 2-native sprite sheets ready for direct build-time atlas packing in fan_sprites.py
and native_mod.py (ZERO runtime t240 cloning, ZERO single-pose frozen sprites!):

  - assets/jus/portraits/<id>-<0..3>.png     (40x56 Z Legends 3 portraits, packed into cells 181..204
                                              of images/personagem_select_sprite-sheet0.png!)
  - assets/jus/crossover_previews-sheet0.png (512x512 atlas: 6 fighters x 8 animated idle frames
                                              for t236 in Nova Selecao De Personagens!)
  - assets/jus/crossover_fighters-sheet0.png (1024x512 or 1024x1024 atlas: 6 fighters x 12 animated
                                              combat frames: idle0..1, walk0..1, jump, fall, attack1,
                                              attack2, special, ultimate, guard, hurt!)
  - assets/jus/manifest.json                 (exact UV rects, form definitions, hostFighterId, selectPos)"""
from __future__ import annotations

import collections
import json
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

ROOT = Path(__file__).resolve().parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import fan_sprites
from mod_data import PALETTE_MODES

SRC_DIR = ROOT / 'assets' / 'jus' / 'src'
OUT_DIR = ROOT / 'assets' / 'jus'
PORTRAIT_DIR = OUT_DIR / 'portraits'

# Placed directly in the clean empty wings above the main 8-slot bar (y=415) in Nova Selecao De Personagens.
# Left wing: x=286, 350, 414 | Right wing: x=670, 734, 798 (VS arrows are 481..616; main bar starts at y=465).
CROSSOVERS = [
    {
        'id': 'naruto',
        'name': 'Naruto',
        'previewAnim': 'Naruto',
        'hostFighterId': 17,
        'hostType': 't71',
        'baseHair': 'gold',
        'archetype': 'Shinobi Rush',
        'selectPos': [286, 415],
        'targetHeight': 56,
        'forms': [
            ('Naruto Uzumaki', 'Rasenshuriken', None, 1.08, 1.08, 1.15, 1.30, (96, 224, 255), (255, 168, 56), '#ff9c38', 'sparks',
             ['Rasengan', 'Shadow Clone Rush', 'Odama Rasenshuriken']),
            ('Sage Mode Naruto', 'Giant Rasen Barrage', 'inferno-orange', 1.24, 1.16, 1.32, 1.54, (255, 186, 56), (226, 62, 42), '#ffb438', 'sparks',
             ['Sage Rasengan', 'Frog Kumite', 'Rasenshuriken EX']),
            ('Kurama KCM2', 'Tailed Beast Bomb', 'golden-divine', 1.38, 1.20, 1.44, 1.66, (255, 226, 72), (255, 132, 32), '#ffe248', 'lightning',
             ['Chakra Arms', 'Mini Bijuu Bomb', 'Kurama Avatar Blast']),
            ('Baryon Mode', 'Nuclear Fox Finale', 'kaioken-red', 1.44, 1.22, 1.52, 1.78, (255, 86, 42), (255, 214, 72), '#ff562a', 'lightning',
             ['Baryon Blink', 'Lifespan Strike', 'Baryon Rasengan']),
        ],
    },
    {
        'id': 'genos',
        'name': 'Genos',
        'previewAnim': 'Genos',
        'hostFighterId': 31,
        'hostType': 't85',
        'baseHair': 'gold',
        'archetype': 'Cyborg Cannon',
        'selectPos': [350, 415],
        'targetHeight': 58,
        'forms': [
            ('Genos', 'Incinerate Max', None, 1.12, 1.06, 1.18, 1.32, (255, 198, 72), (96, 228, 255), '#ffc648', 'sparks',
             ['Machine Gun Blows', 'Jet Dive Kick', 'Incinerate Cannon']),
            ('Arms Mode Genos', 'Full Power Incinerate', 'neon-cyber', 1.26, 1.12, 1.34, 1.56, (92, 238, 255), (255, 118, 48), '#5ceeff', 'lightning',
             ['Rocket Punch', 'Dual Core Thrust', 'Spiral Incinerate']),
            ('Blue Dragon', 'True Lightning Core', 'cosmic-blue', 1.38, 1.18, 1.46, 1.68, (108, 228, 255), (238, 248, 255), '#6ce4ff', 'lightning',
             ['Thunder Kick', 'Jet Drive', 'Blue Dragon Beam']),
            ('10-Sec Overdrive', 'Supernova Meltdown', 'inferno-orange', 1.42, 1.20, 1.54, 1.78, (255, 112, 42), (255, 232, 92), '#ff702a', 'sparks',
             ['Overclock Barrage', 'Meltdown Surge', '10-Second Finale']),
        ],
    },
    {
        'id': 'saitama',
        'name': 'Saitama',
        'previewAnim': 'Saitama',
        'hostFighterId': 22,
        'hostType': 't76',
        'baseHair': 'bald',
        'archetype': 'One Punch',
        'selectPos': [414, 415],
        'targetHeight': 58,
        'forms': [
            ('Saitama', 'Serious Punch', None, 1.14, 1.10, 1.25, 1.40, (255, 238, 112), (242, 62, 52), '#ffee70', 'sparks',
             ['Normal Punches', 'Side Hops', 'Serious Punch']),
            ('Serious Series', 'Serious Table Flip', 'blood-moon', 1.32, 1.18, 1.44, 1.68, (255, 68, 62), (255, 212, 82), '#ff443e', 'sparks',
             ['Consecutive Punches', 'Serious Headbutt', 'Serious Table Flip']),
            ('Limit Breaker', 'Omni Serious Strike', 'omni-ui', 1.40, 1.22, 1.52, 1.76, (255, 250, 224), (255, 214, 72), '#fffae0', 'halo',
             ['Zero-Effort Jab', 'Shockwave Leap', 'Serious Sneeze']),
            ('Cosmic Fist', 'Zero-Punch Paradox', 'black-obsidian', 1.44, 1.24, 1.56, 1.82, (206, 108, 255), (120, 212, 255), '#ce6cff', 'lightning',
             ['Starlight Guard', 'Meteor Counter', 'Zero Punch']),
        ],
    },
    {
        'id': 'ichigo',
        'name': 'Ichigo',
        'previewAnim': 'Ichigo',
        'hostFighterId': 20,
        'hostType': 't74',
        'baseHair': 'red',
        'archetype': 'Soul Reaper',
        'selectPos': [670, 415],
        'targetHeight': 58,
        'forms': [
            ('Ichigo Kurosaki', 'Getsuga Tensho', None, 1.14, 1.10, 1.18, 1.34, (255, 68, 72), (242, 242, 255), '#ff4448', 'sparks',
             ['Flash Step Slash', 'Rising Fang', 'Getsuga Tensho']),
            ('Bankai Tensa', 'Black Getsuga Cross', 'void-crimson', 1.34, 1.18, 1.38, 1.62, (246, 56, 98), (118, 42, 86), '#f63862', 'lightning',
             ['Shunpo Blitz', 'Cross Slash', 'Black Getsuga']),
            ('Hollow Mask', 'Vasto Lorde Cero', 'rose-crimson', 1.40, 1.20, 1.48, 1.70, (255, 92, 152), (255, 58, 62), '#ff5c98', 'lightning',
             ['Sonido Rend', 'Hollow Claw', 'Gran Rey Cero']),
            ('Final Mugetsu', 'Silent Moonlight Cut', 'black-obsidian', 1.44, 1.22, 1.54, 1.80, (196, 118, 255), (126, 146, 188), '#c476ff', 'sparks',
             ['Void Step', 'Eclipse Edge', 'Mugetsu']),
        ],
    },
    {
        'id': 'sasuke',
        'name': 'Sasuke',
        'previewAnim': 'Sasuke',
        'hostFighterId': 12,
        'hostType': 't62',
        'baseHair': 'black',
        'archetype': 'Lightning Blade',
        'selectPos': [734, 415],
        'targetHeight': 57,
        'forms': [
            ('Sasuke Uchiha', 'Chidori Lament', None, 1.16, 1.10, 1.16, 1.32, (112, 212, 255), (186, 92, 255), '#70d4ff', 'lightning',
             ['Chidori Thrust', 'Kusanagi Combo', 'Kirin Strike']),
            ('Mangekyou', 'Amaterasu Flame', 'void-crimson', 1.32, 1.18, 1.36, 1.58, (246, 58, 86), (168, 72, 232), '#f63a56', 'sparks',
             ['Black Flame Wave', 'Sharingan Read', 'Amaterasu Cage']),
            ('Rinnegan', 'Amenotejikara', 'ue-purple', 1.40, 1.20, 1.46, 1.68, (216, 86, 255), (108, 226, 255), '#d856ff', 'lightning',
             ['Swap Blitz', 'Chidori Spear', 'Indra Arrow']),
            ('Susanoo Cloak', 'Perfect Susanoo', 'hakai-dark', 1.44, 1.22, 1.54, 1.78, (196, 82, 255), (92, 228, 255), '#c452ff', 'halo',
             ['Armor Slash', 'Twin Wing Dash', 'Indra Finale']),
        ],
    },
    {
        'id': 'gojo',
        'name': 'Gojo',
        'previewAnim': 'Gojo',
        'hostFighterId': 1,
        'hostType': 't55',
        'baseHair': 'white',
        'archetype': 'Limitless',
        'selectPos': [798, 415],
        'targetHeight': 60,
        'forms': [
            ('Satoru Gojo', 'Hollow Purple', None, 1.18, 1.12, 1.22, 1.36, (124, 228, 255), (206, 92, 255), '#7ce4ff', 'sparks',
             ['Cursed Blue', 'Reversal Red', 'Hollow Purple']),
            ('Six Eyes', 'Maximum Blue Pull', 'silver-god', 1.34, 1.18, 1.40, 1.62, (148, 236, 255), (238, 248, 255), '#94ecff', 'sparks',
             ['Infinity Parry', 'Warp Strike', 'Six Eyes Surge']),
            ('Hollow Purple', '200% Imaginary Mass', 'ue-purple', 1.40, 1.20, 1.50, 1.72, (218, 72, 255), (120, 198, 255), '#da48ff', 'lightning',
             ['Lapse Pull', 'Red Repel', '200% Purple']),
            ('Unlimited Void', 'Domain Expansion', 'cosmic-blue', 1.44, 1.22, 1.56, 1.82, (112, 228, 255), (186, 118, 255), '#70e4ff', 'halo',
             ['Spatial Freeze', 'Zero-Frame Kick', 'Unlimited Void']),
        ],
    },
]

# Frame geometry inside personagem_select_sprite-sheet0.png (cells 0..45 base, 46..180 DBZ mods, 181..204 crossovers)
CROSSOVER_PORTRAIT_START_FRAME = 181

PREVIEW_COLS = 8
PREVIEW_CELL_W = 64
PREVIEW_CELL_H = 64
PREVIEW_SHEET_W = 512
PREVIEW_SHEET_H = 512

FIGHTER_FRAME_NAMES = [
    'idle0', 'idle1', 'walk0', 'walk1', 'jump', 'fall',
    'attack1', 'attack2', 'special', 'ultimate', 'guard', 'hurt',
]
FIGHTER_COLS = 8
FIGHTER_CELL_W = 128
FIGHTER_CELL_H = 80
FIGHTER_SHEET_W = 1024
FIGHTER_SHEET_H = 1024


def _is_green_bg(r: int, g: int, b: int) -> bool:
    return g >= 115 and g > r * 1.25 + 16 and g > b * 1.25 + 16


def chroma_key_flood(im: Image.Image) -> Image.Image:
    """Flood-fill background neon green from all 4 borders + remove bright green holes, then despill edges."""
    rgba = im.convert('RGBA')
    w, h = rgba.size
    px = rgba.load()

    visited = bytearray(w * h)
    q: collections.deque[tuple[int, int]] = collections.deque()

    for x in range(w):
        for y in (0, h - 1):
            r, g, b, _ = px[x, y]
            if _is_green_bg(r, g, b):
                idx = y * w + x
                if not visited[idx]:
                    visited[idx] = 1
                    q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            r, g, b, _ = px[x, y]
            if _is_green_bg(r, g, b):
                idx = y * w + x
                if not visited[idx]:
                    visited[idx] = 1
                    q.append((x, y))

    while q:
        cx, cy = q.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not visited[idx]:
                    r, g, b, _ = px[nx, ny]
                    if _is_green_bg(r, g, b):
                        visited[idx] = 1
                        q.append((nx, ny))

    # Also knock out enclosed pure neon-green pockets (e.g. between arms/legs/coat/chain links).
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a and g >= 165 and g > r * 1.45 and g > b * 1.45:
                px[x, y] = (0, 0, 0, 0)

    # Despill 1-2px edges next to transparency so no neon green fringe ever survives downscaling.
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if g > r + 18 and g > b + 18:
                px[x, y] = (r, min(g, max(r, b) + 10), b, a)

    bbox = rgba.getbbox()
    if bbox:
        rgba = rgba.crop(bbox)
    return rgba


def _strip_small_disconnected(rgba: Image.Image, min_ratio: float = 0.04) -> Image.Image:
    """Drop tiny stray isolated speckles while keeping real limbs/swords/effects."""
    w, h = rgba.size
    px = rgba.load()
    seen = bytearray(w * h)
    comps: list[list[tuple[int, int]]] = []
    for y in range(h):
        for x in range(w):
            if px[x, y][3] >= 128 and not seen[y * w + x]:
                comp: list[tuple[int, int]] = []
                q = collections.deque([(x, y)])
                seen[y * w + x] = 1
                while q:
                    cx, cy = q.popleft()
                    comp.append((cx, cy))
                    for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                        if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx] and px[nx, ny][3] >= 128:
                            seen[ny * w + nx] = 1
                            q.append((nx, ny))
                comps.append(comp)
    if not comps:
        return rgba
    biggest = max(len(c) for c in comps)
    thresh = max(12, int(biggest * min_ratio))
    for comp in comps:
        if len(comp) < thresh:
            for cx, cy in comp:
                px[cx, cy] = (0, 0, 0, 0)
    bbox = rgba.getbbox()
    return rgba.crop(bbox) if bbox else rgba


def _snap_pixel_art(rgba: Image.Image, target_h: int) -> Image.Image:
    """Downscale cleanly to native Z Legends 3 pixel-art height with hard 1-bit alpha & crisp dark outline."""
    w, h = rgba.size
    scale = target_h / max(1, h)
    nw = max(16, int(round(w * scale)))
    nh = max(24, int(round(target_h)))
    # Box filter averages blocky upscaled pixels cleanly before snapping alpha to 1-bit crisp pixel art.
    small = rgba.resize((nw, nh), Image.BOX)
    px = small.load()
    for y in range(nh):
        for x in range(nw):
            r, g, b, a = px[x, y]
            if a < 116:
                px[x, y] = (0, 0, 0, 0)
            else:
                # Suppress any subtle residual green fringe after averaging
                if g > r + 16 and g > b + 16:
                    g = max(r, b) + 6
                px[x, y] = (r, g, b, 255)
    # Remove single isolated noise pixels and add subtle crisp 1px dark silhouette enforcement where needed.
    return _strip_small_disconnected(small, min_ratio=0.025)


def _crop_ichigo_stray_hilt(im: Image.Image) -> Image.Image:
    """Mask the stray disconnected black back-hilt fragment on the upper left of ichigo-attack.png."""
    rgba = im.copy()
    w, h = rgba.size
    px = rgba.load()
    # The stray back-hand hilt + chain sits strictly in the upper-left corner above his coat flare (x<0.39w, y<0.40h).
    # Only remove pixels belonging to that upper-left band where y < 0.34*h and x < 0.37*w.
    for y in range(int(h * 0.34)):
        for x in range(int(w * 0.36)):
            if px[x, y][3] > 0:
                px[x, y] = (0, 0, 0, 0)
    bbox = rgba.getbbox()
    return rgba.crop(bbox) if bbox else rgba


def _load_sprite_pair(cf: dict) -> tuple[Image.Image, Image.Image, Image.Image]:
    cid = cf['id']
    base_raw = Image.open(SRC_DIR / f'{cid}-base.png')
    base_keyed = _strip_small_disconnected(chroma_key_flood(base_raw), min_ratio=0.01)
    base_spr = _snap_pixel_art(base_keyed, cf['targetHeight'])

    atk_path = SRC_DIR / f'{cid}-attack.png'
    if atk_path.is_file():
        atk_raw = Image.open(atk_path)
        atk_keyed = chroma_key_flood(atk_raw)
        if cid == 'ichigo':
            atk_keyed = _crop_ichigo_stray_hilt(atk_keyed)
        atk_keyed = _strip_small_disconnected(atk_keyed, min_ratio=0.008)
        # Keep attack body height aligned to base sprite (allow slightly wider/taller slash arcs).
        scale_h = cf['targetHeight'] + (4 if cid == 'ichigo' else 0)
        atk_spr = _snap_pixel_art(atk_keyed, scale_h)
    else:
        # Synthesize clean energetic attack pose for Sasuke (Chidori) & Gojo (Hollow Purple) from their base sprite.
        atk_spr = _synthesize_energy_attack(base_spr, cid)
    return base_keyed, base_spr, atk_spr


def _synthesize_energy_attack(base: Image.Image, cid: str) -> Image.Image:
    """Create a dynamic leaning energy-attack frame with glowing Chidori lightning or Hollow Purple orb."""
    bw, bh = base.size
    canvas = Image.new('RGBA', (bw + 24, bh + 4), (0, 0, 0, 0))
    # Shear slightly forward into a combat lunge
    sheared = base.transform(
        (bw + 10, bh),
        Image.AFFINE,
        (1, 0.16, -6, 0, 1, 0),
        resample=Image.NEAREST,
    )
    canvas.alpha_composite(sheared, (2, 4))
    draw = ImageDraw.Draw(canvas)
    ox = bw + 8
    oy = int(bh * 0.44)
    if cid == 'sasuke':
        # Bright crackling Chidori lightning sphere & bolts
        draw.ellipse((ox - 7, oy - 7, ox + 7, oy + 7), fill=(84, 214, 255, 255))
        draw.ellipse((ox - 4, oy - 4, ox + 4, oy + 4), fill=(242, 252, 255, 255))
        for pts in (
            [(ox - 8, oy - 1), (ox - 13, oy - 6), (ox - 9, oy - 11)],
            [(ox + 4, oy - 6), (ox + 10, oy - 10), (ox + 13, oy - 4)],
            [(ox + 5, oy + 5), (ox + 12, oy + 9), (ox + 8, oy + 14)],
            [(ox - 6, oy + 6), (ox - 12, oy + 10)],
        ):
            draw.line(pts, fill=(138, 240, 255, 255), width=1)
    elif cid == 'gojo':
        # Glowing Hollow Purple imaginary mass sphere + cyan/crimson sparks
        draw.ellipse((ox - 9, oy - 9, ox + 9, oy + 9), fill=(168, 48, 248, 255))
        draw.ellipse((ox - 6, oy - 6, ox + 6, oy + 6), fill=(232, 128, 255, 255))
        draw.ellipse((ox - 3, oy - 3, ox + 3, oy + 3), fill=(255, 248, 255, 255))
        for sx, sy, col in (
            (ox - 11, oy - 4, (98, 232, 255, 255)),
            (ox + 11, oy + 3, (255, 68, 128, 255)),
            (ox + 2, oy - 12, (255, 255, 255, 255)),
            (ox - 2, oy + 12, (192, 92, 255, 255)),
        ):
            draw.point((sx, sy), fill=col)
    bbox = canvas.getbbox()
    return canvas.crop(bbox) if bbox else base


def _foot_center_paste(dst: Image.Image, spr: Image.Image, cx: int, bottom_y: int) -> None:
    sw, sh = spr.size
    px = int(round(cx - sw / 2))
    py = int(round(bottom_y - sh))
    dst.alpha_composite(spr, (px, py))


def _make_aura_layer(spr: Image.Image, c1: tuple[int, int, int], c2: tuple[int, int, int], thickness: int = 1, sparks: bool = False, phase: int = 0) -> Image.Image:
    w, h = spr.size
    pad = thickness + 4
    tmp = Image.new('RGBA', (w + pad * 2, h + pad * 2), (0, 0, 0, 0))
    tmp.alpha_composite(spr, (pad, pad))
    alpha = tmp.split()[3]
    opaque = alpha.point([255 if v >= 128 else 0 for v in range(256)])
    ring = Image.new('L', tmp.size, 0)
    for d in range(1, thickness + 1):
        for dx, dy in ((d, 0), (-d, 0), (0, d), (0, -d)):
            ring = ImageChops.lighter(ring, ImageChops.offset(opaque, dx, dy))
    ring = ImageChops.subtract(ring, opaque)
    out = Image.new('RGBA', tmp.size, (0, 0, 0, 0))
    out.paste((*(c2 if thickness >= 2 else c1), 175 if thickness >= 2 else 225), mask=ring)
    if thickness >= 2:
        inner = Image.new('L', tmp.size, 0)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            inner = ImageChops.lighter(inner, ImageChops.offset(opaque, dx, dy))
        inner = ImageChops.subtract(inner, opaque)
        in_lay = Image.new('RGBA', tmp.size, (0, 0, 0, 0))
        in_lay.paste((*c1, 240), mask=inner)
        out = Image.alpha_composite(out, in_lay)
    out = Image.alpha_composite(out, tmp)
    if sparks:
        d = ImageDraw.Draw(out)
        tw, th = out.size
        pts = [
            (3, (8 + phase * 5) % max(10, th - 8)),
            (tw - 4, (14 + phase * 7) % max(10, th - 8)),
            (5 + phase % 4, max(4, th - 12 - (phase * 4) % 16)),
            (tw - 6 - phase % 3, max(4, 10 + (phase * 6) % 20)),
        ]
        for i, (sx, sy) in enumerate(pts):
            col = (*c1, 255) if i % 2 == 0 else (255, 255, 255, 255)
            d.point((sx, sy), fill=col)
            if sy > 1:
                d.point((sx, sy - 1), fill=(*c2, 220))
    return out


def _breathe_frame(spr: Image.Image, dy_upper: int, sway_x: int = 0) -> Image.Image:
    """Foot-locked breathing & upper-body cloth/hair sway preserving crisp pixel rows."""
    w, h = spr.size
    out = Image.new('RGBA', (w + 4, h + 2), (0, 0, 0, 0))
    split_y = int(h * 0.62)
    # Lower legs/feet stay planted cleanly at baseline
    lower = spr.crop((0, split_y, w, h))
    out.alpha_composite(lower, (2, 2 + split_y))
    # Upper torso/head shifts vertically & sways 1px horizontally for living JUS idle motion
    upper = spr.crop((0, 0, w, split_y))
    out.alpha_composite(upper, (2 + sway_x, max(0, 2 + dy_upper)))
    return out


def _is_portrait_skin(r: int, g: int, b: int) -> bool:
    mx = max(r, g, b)
    mn = min(r, g, b)
    if mx < 95 or g < 60 or b < 45 or (mx - mn) < 18:
        return False
    if r <= g or g <= b:
        return False
    rb = r - b
    rg = r - g
    return 24 <= rb <= 135 and 8 <= rg <= 86 and (g - b) <= 80


def _head_center_x(im: Image.Image) -> int:
    """Find horizontal centroid of the character's head/hair (upper 34%) so swords/capes never offset crops."""
    rgba = im.convert('RGBA')
    w, h = rgba.size
    px = rgba.load()
    y_end = max(1, int(h * 0.34))
    xs = []
    for y in range(y_end):
        for x in range(w):
            if px[x, y][3] >= 128:
                xs.append(x)
    if not xs:
        return w // 2
    xs.sort()
    return xs[len(xs) // 2]


def _build_portrait(base_keyed: Image.Image, form: tuple, base_hair: str, form_idx: int) -> Image.Image:
    """Crop crisp head+shoulders bust directly from the full-res keyed JUS master into a 40x56 card."""
    fname, ult_name, pmode, spd, jmp, bdmg, umult, a1, a2, accent, fx, _ = form
    w, h = base_keyed.size
    head_cx = _head_center_x(base_keyed)
    # Focus tightly on head, hair, eyes, and upper chest shoulders (~52% of full height).
    crop_h = max(40, int(round(h * 0.54)))
    crop_w = max(32, int(round(crop_h * (fan_sprites.CELL_W / fan_sprites.CELL_H))))
    x0 = max(0, min(w - crop_w, head_cx - crop_w // 2))
    x1 = min(w, x0 + crop_w)
    bust_hi = base_keyed.crop((x0, 0, x1, min(h, crop_h)))
    # Crisp downscale straight to 38x52 with 1-bit alpha snap
    bust = _snap_pixel_art(bust_hi, 51)
    bw, bh = bust.size
    if bw > 38:
        sc = 38 / bw
        bust = bust.resize((38, max(24, int(round(bh * sc)))), Image.NEAREST)
    bw, bh = bust.size
    tile = Image.new('RGBA', (fan_sprites.CELL_W, fan_sprites.CELL_H), (0, 0, 0, 0))
    tile.alpha_composite(bust, ((fan_sprites.CELL_W - bw) // 2, fan_sprites.CELL_H - bh - 1))

    if pmode and pmode in PALETTE_MODES:
        remapped = fan_sprites.remap_portrait_pixels(tile, pmode, base_hair=base_hair)
        # Preserve authentic anime skin, face shading & eyes from original crisp tile on crossover portraits!
        tp = tile.load()
        rp = remapped.load()
        for yy in range(fan_sprites.CELL_H):
            for xx in range(fan_sprites.CELL_W):
                r, g, b, a = tp[xx, yy]
                if a >= 128 and _is_portrait_skin(r, g, b):
                    rp[xx, yy] = (r, g, b, a)
                elif a >= 128 and max(r, g, b) <= 32 and 12 <= yy <= 34:
                    # Keep crisp black eyes / Genos black sclera / Gojo blindfold crisp!
                    rp[xx, yy] = (r, g, b, a)
        return fan_sprites._apply_rim_and_aura(remapped, pmode, a1, a2, fx, form_idx)

    # Base form: clean dark navy/aura gradient card matching Z Legends 3 select cards
    bg = Image.new('RGBA', (fan_sprites.CELL_W, fan_sprites.CELL_H), (12, 18, 32, 232))
    d = ImageDraw.Draw(bg)
    for yy in range(fan_sprites.CELL_H):
        t = yy / (fan_sprites.CELL_H - 1)
        r = int(12 + (a2[0] * 0.28 - 12) * t)
        g = int(18 + (a2[1] * 0.28 - 18) * t)
        b = int(32 + (a2[2] * 0.28 - 32) * t)
        d.line([(0, yy), (fan_sprites.CELL_W - 1, yy)], fill=(max(0, min(255, r)), max(0, min(255, g)), max(0, min(255, b)), 238))
    bg.alpha_composite(tile)
    dp = bg.load()
    cw, ch = bg.size
    for px, py in ((0, 0), (1, 0), (0, 1), (cw - 1, 0), (cw - 2, 0), (cw - 1, 1),
                   (0, ch - 1), (1, ch - 1), (0, ch - 2), (cw - 1, ch - 1), (cw - 2, ch - 1), (cw - 1, ch - 2)):
        dp[px, py] = (*a1, 255)
    return bg


def _build_fighter_frames(base_spr: Image.Image, atk_spr: Image.Image, cf: dict) -> list[Image.Image]:
    """Generate 12 distinct crisp JUS-style action frames for one crossover character."""
    base_form = cf['forms'][0]
    a1, a2 = base_form[7], base_form[8]
    frames: list[Image.Image] = []

    def pack(spr: Image.Image, cx_off: int = 0, bottom_off: int = 0) -> Image.Image:
        cell = Image.new('RGBA', (FIGHTER_CELL_W, FIGHTER_CELL_H), (0, 0, 0, 0))
        _foot_center_paste(cell, spr, FIGHTER_CELL_W // 2 + cx_off, FIGHTER_CELL_H - 4 + bottom_off)
        return cell

    # 0: idle0, 1: idle1
    frames.append(pack(base_spr))
    frames.append(pack(_breathe_frame(base_spr, -1, 1)))

    # 2: walk0, 3: walk1 (forward combat dash lean)
    w0 = base_spr.transform((base_spr.width + 10, base_spr.height), Image.AFFINE, (1, 0.14, -4, 0, 1, 0), resample=Image.NEAREST)
    w1 = base_spr.transform((base_spr.width + 12, base_spr.height), Image.AFFINE, (1, 0.22, -6, 0, 1, 0), resample=Image.NEAREST)
    c_w1 = pack(w1, cx_off=2)
    dw = ImageDraw.Draw(c_w1)
    for sy in (34, 48, 60):
        dw.line([(10, sy), (24, sy)], fill=(*a1, 210), width=1)
    frames.append(pack(w0, cx_off=1))
    frames.append(c_w1)

    # 4: jump, 5: fall
    jp = base_spr.resize((max(16, int(base_spr.width * 0.94)), max(24, int(base_spr.height * 1.06))), Image.NEAREST)
    c_jp = pack(jp, bottom_off=-6)
    djp = ImageDraw.Draw(c_jp)
    djp.line([(36, 72), (60, 72)], fill=(*a1, 210), width=1)
    djp.line([(42, 75), (54, 75)], fill=(255, 255, 255, 190), width=1)
    frames.append(c_jp)

    fl = base_spr.transform((base_spr.width + 8, base_spr.height), Image.AFFINE, (1, -0.10, 2, 0, 1, 0), resample=Image.NEAREST)
    frames.append(pack(fl, bottom_off=-3))

    # 6: attack1 (quick windup / forward jab lunge)
    a_wind = base_spr.transform((base_spr.width + 10, base_spr.height), Image.AFFINE, (1, -0.12, 3, 0, 1, 0), resample=Image.NEAREST)
    frames.append(pack(a_wind, cx_off=-2))

    # 7: attack2 (full authentic signature attack pose!)
    frames.append(pack(atk_spr, cx_off=4))

    # 8: special (signature pose + crisp 1px energy aura & sparks)
    frames.append(pack(_make_aura_layer(atk_spr, a1, a2, thickness=1, sparks=True, phase=1), cx_off=4))

    # 9: ultimate (amplified double-layer fiery aura + lightning sparks around attack pose!)
    frames.append(pack(_make_aura_layer(atk_spr, a1, a2, thickness=2, sparks=True, phase=3), cx_off=4))

    # 10: guard (tight brace + clean cyan energy barrier arc in front)
    g_spr = base_spr.resize((max(16, int(base_spr.width * 0.94)), max(24, int(base_spr.height * 0.92))), Image.NEAREST)
    c_g = pack(g_spr, cx_off=-2)
    dg = ImageDraw.Draw(c_g)
    dg.arc((FIGHTER_CELL_W // 2 - 2, 16, FIGHTER_CELL_W // 2 + 24, FIGHTER_CELL_H - 6), start=-75, end=75, fill=(*a1, 240), width=2)
    frames.append(c_g)

    # 11: hurt (recoil back + crisp red/white hit flash rim)
    h_spr = base_spr.transform((base_spr.width + 12, base_spr.height), Image.AFFINE, (1, -0.22, 6, 0, 1, 0), resample=Image.NEAREST)
    r, g, b, al = h_spr.split()
    tint = Image.blend(Image.merge('RGB', (r, g, b)), Image.new('RGB', h_spr.size, (255, 110, 100)), 0.35).convert('RGBA')
    tint.putalpha(al)
    frames.append(pack(tint, cx_off=-3))

    return frames


def main() -> int:
    PORTRAIT_DIR.mkdir(parents=True, exist_ok=True)
    preview_atlas = Image.new('RGBA', (PREVIEW_SHEET_W, PREVIEW_SHEET_H), (0, 0, 0, 0))
    fighter_atlas = Image.new('RGBA', (FIGHTER_SHEET_W, FIGHTER_SHEET_H), (0, 0, 0, 0))

    manifest_fighters = []
    preview_rects = {}
    fighter_rects = {}
    t414_frame_cursor = 0
    portrait_frame_cursor = CROSSOVER_PORTRAIT_START_FRAME

    for row_idx, cf in enumerate(CROSSOVERS):
        cid = cf['id']
        base_keyed, base_spr, atk_spr = _load_sprite_pair(cf)

        # 1) 4 Z Legends 3 40x56 portraits (Base + 3 modded forms)
        form_entries = []
        for f_idx, ft in enumerate(cf['forms']):
            fname, ult_name, pmode, spd, jmp, bdmg, umult, a1, a2, accent, fx, move_labels = ft
            p_im = _build_portrait(base_keyed, ft, cf['baseHair'], f_idx)
            rel_p = f'assets/jus/portraits/{cid}-{f_idx}.png'
            p_im.save(ROOT / rel_p, optimize=True)
            form_entries.append({
                'id': f'xo-{cid}-m{f_idx}',
                'crossoverId': cid,
                'fighterId': cf['hostFighterId'],
                'type': cf['hostType'],
                'formIdx': f_idx,
                'name': fname,
                'ultName': ult_name,
                'paletteMode': pmode or '',
                'baseHair': cf['baseHair'],
                'archetype': cf['archetype'],
                'speed': spd,
                'jump': jmp,
                'beamDmg': bdmg,
                'ultMult': umult,
                'aura1': list(a1),
                'aura2': list(a2),
                'accent': accent,
                'fx': fx,
                'moveLabels': move_labels,
                'portrait': rel_p,
                'atlasFrame': portrait_frame_cursor,
                't414Frame': t414_frame_cursor,
            })
            portrait_frame_cursor += 1
            t414_frame_cursor += 1

        # 2) 8 animated idle frames packed cleanly into crossover_previews-sheet0.png (512x512)
        p_frames = []
        cycle = ((0, 0), (-1, 0), (-1, 1), (-2, 1), (-1, 0), (0, 0), (0, -1), (0, 0))
        a1, a2 = cf['forms'][0][7], cf['forms'][0][8]
        for col_idx, (dy, sx) in enumerate(cycle):
            fr = _breathe_frame(base_spr, dy, sx)
            if col_idx % 2 == 1:
                fr = _make_aura_layer(fr, a1, a2, thickness=1, sparks=(col_idx in (3, 7)), phase=col_idx)
            x = col_idx * PREVIEW_CELL_W
            y = row_idx * PREVIEW_CELL_H
            cell = Image.new('RGBA', (PREVIEW_CELL_W, PREVIEW_CELL_H), (0, 0, 0, 0))
            _foot_center_paste(cell, fr, PREVIEW_CELL_W // 2, PREVIEW_CELL_H - 2)
            preview_atlas.alpha_composite(cell, (x, y))
            p_frames.append([x, y, PREVIEW_CELL_W, PREVIEW_CELL_H])
        preview_rects[cid] = p_frames

        # 3) 12 animated action frames packed into crossover_fighters-sheet0.png (1024x1024)
        action_frames = _build_fighter_frames(base_spr, atk_spr, cf)
        f_rects = {}
        for f_i, f_name in enumerate(FIGHTER_FRAME_NAMES):
            slot = row_idx * len(FIGHTER_FRAME_NAMES) + f_i
            gx = (slot % FIGHTER_COLS) * FIGHTER_CELL_W
            gy = (slot // FIGHTER_COLS) * FIGHTER_CELL_H
            fighter_atlas.alpha_composite(action_frames[f_i], (gx, gy))
            f_rects[f_name] = [gx, gy, FIGHTER_CELL_W, FIGHTER_CELL_H]
        fighter_rects[cid] = f_rects

        manifest_fighters.append({
            'id': cid,
            'name': cf['name'],
            'previewAnim': cf['previewAnim'],
            'hostFighterId': cf['hostFighterId'],
            'hostType': cf['hostType'],
            'baseHair': cf['baseHair'],
            'archetype': cf['archetype'],
            'selectPos': cf['selectPos'],
            'atlasBaseFrame': form_entries[0]['atlasFrame'],
            't414BaseFrame': form_entries[0]['t414Frame'],
            'forms': form_entries,
        })
        print(f'Built JUS sprite assets for {cid}: base={base_spr.size}, atk={atk_spr.size}, portraits={form_entries[0]["atlasFrame"]}..{form_entries[-1]["atlasFrame"]}, has_raw_atk={(SRC_DIR / f"{cid}-attack.png").is_file()}', flush=True)

    preview_path = OUT_DIR / 'crossover_previews-sheet0.png'
    fighter_path = OUT_DIR / 'crossover_fighters-sheet0.png'
    preview_atlas.save(preview_path, optimize=True)
    fighter_atlas.save(fighter_path, optimize=True)

    manifest = {
        'version': 33,
        'count': len(manifest_fighters),
        'atlasPortraitStart': CROSSOVER_PORTRAIT_START_FRAME,
        'atlasPortraitEnd': portrait_frame_cursor - 1,
        'previewSheet': 'images/crossover_previews-sheet0.png',
        'previewSheetSize': [PREVIEW_SHEET_W, PREVIEW_SHEET_H],
        'previewFrames': preview_rects,
        'fighterSheet': 'images/crossover_fighters-sheet0.png',
        'fighterSheetSize': [FIGHTER_SHEET_W, FIGHTER_SHEET_H],
        'fighterCellSize': [FIGHTER_CELL_W, FIGHTER_CELL_H],
        'fighterFrameNames': FIGHTER_FRAME_NAMES,
        'fighterFrames': fighter_rects,
        'fighters': manifest_fighters,
    }
    (OUT_DIR / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    print(f'Saved {preview_path.name} ({preview_path.stat().st_size // 1024}KB), {fighter_path.name} ({fighter_path.stat().st_size // 1024}KB), manifest.json.', flush=True)
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
