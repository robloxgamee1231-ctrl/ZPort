"""Original hand-modeled anime pixel-art fighter engine for Z Legends 3 modded characters.

Produces 100% original pixel-art characters (zero recolors of base sprites):
  - Classic GBA/DS Supersonic Warriors / Jump Ultimate Stars pixel-art proportions:
    broad V-tapered torsos, pec/ab cel-shading, flared gi pants w/ folds, flat-soled
    combat boots, sharp 3/4 anime jaws/brows/eyes, multi-spike layered curved hair,
    unique armor/coats/vests/capes/wings/tails/masks/halos/weapons.
  - 23 articulated fighting-game poses mapped from real Construct 2 animation names.
  - Jagged multi-layer DBZ ki aura, forked lightning, crescent slash trails, plasma beams.
  - Outputs:
      * Full baked sprite sheets aligned to exact data.js (x, y, w, h, hotspot) rects.
      * Matching 40x56 Character Select & HUD portrait busts (mod-portraits/<id>.png).
      * Matching 128x128 preview poses (mod-previews/<id>-{0,1,attack,power}.png).
      * Matching 256x144 widescreen dramatic cut-in cards (mod-previews/<id>-cutin.png).
"""
from __future__ import annotations

import math
import re
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw

_FONT_5X5 = {
    'A': ['01110', '10001', '11111', '10001', '10001'],
    'B': ['11110', '10001', '11110', '10001', '11110'],
    'C': ['01111', '10000', '10000', '10000', '01111'],
    'D': ['11110', '10001', '10001', '10001', '11110'],
    'E': ['11111', '10000', '11110', '10000', '11111'],
    'F': ['11111', '10000', '11110', '10000', '10000'],
    'G': ['01111', '10000', '10111', '10001', '01111'],
    'H': ['10001', '10001', '11111', '10001', '10001'],
    'I': ['11111', '00100', '00100', '00100', '11111'],
    'J': ['00111', '00010', '00010', '10010', '01100'],
    'K': ['10001', '10010', '11100', '10010', '10001'],
    'L': ['10000', '10000', '10000', '10000', '11111'],
    'M': ['10001', '11011', '10101', '10001', '10001'],
    'N': ['10001', '11001', '10101', '10011', '10001'],
    'O': ['01110', '10001', '10001', '10001', '01110'],
    'P': ['11110', '10001', '11110', '10000', '10000'],
    'Q': ['01110', '10001', '10101', '10010', '01101'],
    'R': ['11110', '10001', '11110', '10010', '10001'],
    'S': ['01111', '10000', '01110', '00001', '11110'],
    'T': ['11111', '00100', '00100', '00100', '00100'],
    'U': ['10001', '10001', '10001', '10001', '01110'],
    'V': ['10001', '10001', '10001', '01010', '00100'],
    'W': ['10001', '10001', '10101', '11011', '10001'],
    'X': ['10001', '01010', '00100', '01010', '10001'],
    'Y': ['10001', '01010', '00100', '00100', '00100'],
    'Z': ['11111', '00010', '00100', '01000', '11111'],
    '0': ['01110', '10011', '10101', '11001', '01110'],
    '1': ['00100', '01100', '00100', '00100', '01110'],
    '2': ['01110', '10001', '00110', '01000', '11111'],
    '3': ['11110', '00001', '01110', '00001', '11110'],
    '4': ['10010', '10010', '11111', '00010', '00010'],
    '5': ['11111', '10000', '11110', '00001', '11110'],
    '6': ['01110', '10000', '11110', '10001', '01110'],
    '7': ['11111', '00010', '00100', '01000', '01000'],
    '8': ['01110', '10001', '01110', '10001', '01110'],
    '9': ['01110', '10001', '01111', '00001', '01110'],
    ' ': ['000', '000', '000', '000', '000'],
    '-': ['000', '000', '111', '000', '000'],
    '.': ['0', '0', '0', '0', '1'],
    '!': ['1', '1', '1', '0', '1'],
}


def _ramp(dark, mid, lit, hi=None):
    return (dark, mid, lit, hi if hi is not None else lit)


def _shade_shift(ramp, step=-1):
    if step == 0:
        return ramp
    if step < 0:
        return (ramp[0], ramp[0], ramp[1], ramp[2])
    return (ramp[1], ramp[2], ramp[3], ramp[3])


def _mix(c1, c2, t):
    return (
        int(round(c1[0] + (c2[0] - c1[0]) * t)),
        int(round(c1[1] + (c2[1] - c1[1]) * t)),
        int(round(c1[2] + (c2[2] - c1[2]) * t)),
    )


# --- 24 ORIGINAL HAND-MODELED CHARACTER SPECS ---
CHARACTER_SPECS = {
    'gogito': {
        'label': 'GOGITO', 'build': 'heroic',
        'skin': _ramp((164, 104, 72), (218, 158, 118), (246, 198, 160), (255, 224, 194)),
        'hair': _ramp((12, 92, 148), (38, 188, 240), (112, 244, 255), (226, 255, 255)),
        'hair2': _ramp((136, 86, 10), (218, 164, 22), (255, 222, 68), (255, 248, 178)),
        'hair_style': 'gogito_twin', 'eyes': (78, 244, 255),
        'outfit': 'metamoran_vest',
        'top': _ramp((14, 22, 54), (26, 46, 106), (48, 86, 164), (92, 142, 222)),
        'pants': _ramp((168, 188, 212), (214, 228, 244), (246, 250, 255), (255, 255, 255)),
        'trim': _ramp((136, 86, 8), (218, 164, 22), (255, 218, 70), (255, 246, 176)),
        'belt': _ramp((18, 118, 152), (54, 204, 238), (126, 246, 255), (214, 254, 255)),
        'boots': _ramp((22, 32, 68), (42, 62, 122), (76, 106, 178), (122, 158, 224)),
        'outline': (14, 18, 38), 'rim': (128, 248, 255),
        'aura1': (100, 240, 255), 'aura2': (255, 216, 76), 'corner': (110, 242, 255),
        'extras': ('halo', 'potara', 'energy_sword'),
    },
    'lol': {
        'label': 'LOL', 'build': 'agile',
        'skin': _ramp((166, 108, 78), (218, 162, 124), (246, 200, 164), (255, 224, 196)),
        'hair': _ramp((58, 18, 112), (118, 52, 212), (182, 122, 255), (236, 204, 255)),
        'hair_style': 'spiky_flame', 'eyes': (210, 134, 255),
        'outfit': 'potara_gi',
        'top': _ramp((18, 16, 40), (38, 34, 78), (68, 60, 124), (108, 98, 174)),
        'pants': _ramp((18, 16, 38), (34, 30, 72), (58, 52, 114), (92, 86, 156)),
        'trim': _ramp((92, 32, 168), (156, 72, 242), (206, 136, 255), (240, 208, 255)),
        'belt': _ramp((82, 24, 152), (144, 62, 232), (196, 120, 255), (236, 200, 255)),
        'boots': _ramp((24, 18, 46), (48, 36, 86), (82, 64, 138), (132, 108, 196)),
        'outline': (20, 10, 38), 'rim': (206, 138, 255),
        'aura1': (192, 112, 255), 'aura2': (112, 216, 255), 'corner': (192, 107, 255),
        'extras': ('potara', 'scarf'),
    },
    'ndx': {
        'label': 'NDX', 'build': 'heroic',
        'skin': _ramp((166, 108, 76), (220, 162, 122), (248, 200, 162), (255, 226, 196)),
        'hair': _ramp((46, 22, 124), (102, 58, 226), (176, 136, 255), (242, 228, 255)),
        'hair_style': 'vegeta_flame', 'eyes': (124, 246, 255),
        'outfit': 'metamoran_vest',
        'top': _ramp((16, 14, 34), (32, 26, 68), (58, 48, 118), (96, 84, 174)),
        'pants': _ramp((22, 18, 44), (44, 38, 86), (76, 68, 134), (118, 108, 184)),
        'trim': _ramp((132, 86, 10), (214, 162, 24), (252, 218, 72), (255, 248, 178)),
        'belt': _ramp((110, 42, 186), (172, 84, 248), (220, 146, 255), (246, 218, 255)),
        'boots': _ramp((14, 18, 38), (28, 38, 76), (52, 72, 128), (92, 122, 186)),
        'outline': (18, 10, 36), 'rim': (176, 148, 255),
        'aura1': (180, 118, 255), 'aura2': (98, 236, 255), 'corner': (192, 107, 255),
        'extras': ('scarf', 'halo'),
    },
    'ue-vegito': {
        'label': 'UE VEGITO', 'build': 'muscular',
        'skin': _ramp((166, 106, 76), (218, 160, 120), (246, 198, 160), (255, 224, 192)),
        'hair': _ramp((64, 10, 112), (138, 30, 210), (206, 82, 255), (248, 182, 255)),
        'hair_style': 'spiky_flame', 'eyes': (228, 92, 255),
        'outfit': 'potara_gi',
        'top': _ramp((38, 12, 70), (76, 28, 134), (118, 52, 192), (168, 96, 236)),
        'pants': _ramp((24, 10, 46), (48, 20, 88), (82, 36, 138), (124, 68, 188)),
        'trim': _ramp((132, 84, 8), (212, 154, 24), (252, 216, 76), (255, 246, 182)),
        'belt': _ramp((122, 72, 10), (206, 142, 26), (248, 208, 78), (255, 242, 178)),
        'boots': _ramp((24, 14, 38), (48, 28, 74), (84, 52, 122), (136, 94, 178)),
        'outline': (28, 8, 42), 'rim': (224, 118, 255),
        'aura1': (210, 88, 255), 'aura2': (255, 212, 88), 'corner': (192, 107, 255),
        'extras': ('potara', 'energy_sword'),
    },
    'ue-gogeta': {
        'label': 'UE GOGETA', 'build': 'heroic',
        'skin': _ramp((166, 106, 76), (218, 160, 120), (246, 198, 160), (255, 224, 192)),
        'hair': _ramp((74, 8, 118), (156, 28, 222), (222, 88, 255), (252, 194, 255)),
        'hair_style': 'gogito_twin', 'eyes': (236, 96, 255),
        'outfit': 'metamoran_vest',
        'top': _ramp((14, 10, 26), (30, 22, 54), (56, 42, 92), (96, 74, 146)),
        'pants': _ramp((38, 18, 66), (74, 38, 124), (118, 68, 182), (168, 116, 228)),
        'trim': _ramp((130, 22, 174), (192, 56, 238), (234, 122, 255), (255, 206, 255)),
        'belt': _ramp((136, 86, 10), (216, 158, 24), (255, 218, 72), (255, 246, 178)),
        'boots': _ramp((18, 12, 32), (38, 26, 64), (72, 52, 112), (118, 92, 168)),
        'outline': (28, 6, 40), 'rim': (234, 106, 255),
        'aura1': (224, 84, 255), 'aura2': (255, 196, 88), 'corner': (184, 92, 255),
        'extras': ('halo', 'scarf'),
    },
    'black-frieza': {
        'label': 'BLK FRIEZA', 'build': 'agile',
        'skin': _ramp((174, 176, 190), (216, 218, 230), (242, 244, 252), (255, 255, 255)),
        'hair': _ramp((58, 18, 116), (108, 42, 194), (162, 88, 238), (218, 172, 255)),
        'hair_style': 'frieza_dome', 'eyes': (242, 46, 56),
        'outfit': 'bio_frieza',
        'top': _ramp((10, 10, 16), (26, 26, 38), (52, 52, 72), (96, 98, 128)),
        'pants': _ramp((12, 12, 18), (28, 28, 40), (54, 54, 76), (98, 100, 132)),
        'trim': _ramp((156, 158, 176), (206, 208, 224), (240, 242, 252), (255, 255, 255)),
        'belt': _ramp((66, 22, 124), (118, 52, 198), (174, 102, 244), (222, 178, 255)),
        'boots': _ramp((14, 14, 22), (32, 32, 48), (62, 62, 86), (108, 110, 146)),
        'outline': (12, 8, 22), 'rim': (204, 122, 255),
        'aura1': (196, 92, 255), 'aura2': (130, 138, 176), 'corner': (168, 72, 232),
        'extras': ('tail', 'chest_gems'),
    },
    'golden-cooler': {
        'label': 'GLD COOLER', 'build': 'muscular',
        'skin': _ramp((116, 48, 86), (176, 86, 132), (222, 132, 174), (248, 186, 214)),
        'hair': _ramp((44, 16, 110), (88, 38, 186), (144, 86, 236), (206, 168, 255)),
        'hair_style': 'cooler_mask', 'eyes': (255, 52, 52),
        'outfit': 'bio_cooler',
        'top': _ramp((126, 78, 8), (198, 140, 18), (244, 206, 62), (255, 244, 168)),
        'pants': _ramp((118, 72, 8), (188, 132, 18), (238, 198, 56), (255, 240, 156)),
        'trim': _ramp((46, 18, 112), (92, 42, 188), (146, 92, 238), (210, 176, 255)),
        'belt': _ramp((144, 94, 12), (222, 166, 28), (252, 222, 86), (255, 248, 188)),
        'boots': _ramp((118, 72, 8), (188, 132, 18), (238, 198, 56), (255, 242, 166)),
        'outline': (42, 22, 6), 'rim': (255, 234, 122),
        'aura1': (255, 220, 76), 'aura2': (152, 102, 244), 'corner': (248, 208, 62),
        'extras': ('tail', 'chest_gems', 'mask_visor'),
    },
    'shadow-ui-goku': {
        'label': 'SHADOW UI', 'build': 'heroic',
        'skin': _ramp((162, 106, 76), (216, 158, 120), (244, 196, 158), (255, 222, 192)),
        'hair': _ramp((86, 104, 148), (154, 178, 224), (218, 232, 255), (255, 255, 255)),
        'hair_style': 'mui_crown', 'eyes': (220, 242, 255),
        'outfit': 'gi_torn',
        'top': _ramp((12, 18, 38), (24, 38, 78), (44, 68, 128), (82, 114, 186)),
        'pants': _ramp((14, 18, 36), (28, 38, 72), (52, 68, 118), (90, 112, 174)),
        'trim': _ramp((54, 96, 176), (92, 152, 236), (158, 206, 255), (230, 246, 255)),
        'belt': _ramp((16, 36, 98), (32, 68, 166), (62, 114, 228), (128, 174, 255)),
        'boots': _ramp((12, 16, 32), (24, 34, 66), (48, 66, 114), (88, 112, 168)),
        'outline': (12, 16, 34), 'rim': (158, 220, 255),
        'aura1': (146, 214, 255), 'aura2': (92, 126, 255), 'corner': (153, 184, 255),
        'extras': (),
    },
    'ssj5-goku': {
        'label': 'SSJ5 GOKU', 'build': 'muscular',
        'skin': _ramp((164, 108, 78), (218, 160, 122), (246, 198, 160), (255, 224, 194)),
        'hair': _ramp((108, 114, 134), (176, 182, 204), (228, 232, 246), (255, 255, 255)),
        'hair_style': 'swept_ssj5', 'eyes': (255, 210, 62),
        'outfit': 'gi_open',
        'top': _ramp((116, 120, 138), (178, 184, 204), (226, 230, 244), (252, 252, 255)),
        'pants': _ramp((118, 30, 6), (192, 66, 14), (244, 116, 26), (255, 184, 88)),
        'trim': _ramp((126, 80, 10), (206, 148, 22), (250, 212, 72), (255, 244, 178)),
        'belt': _ramp((24, 48, 126), (44, 88, 192), (82, 138, 238), (148, 192, 255)),
        'boots': _ramp((22, 26, 38), (44, 52, 74), (78, 92, 126), (126, 144, 184)),
        'outline': (24, 22, 32), 'rim': (240, 244, 255),
        'aura1': (242, 246, 255), 'aura2': (242, 146, 46), 'corner': (232, 237, 247),
        'extras': ('fur_torso', 'tail'),
    },
    'broly-ssj4-berserk': {
        'label': 'BROLY SSJ4', 'build': 'hulking',
        'skin': _ramp((164, 104, 72), (218, 156, 116), (244, 194, 154), (255, 220, 186)),
        'hair': _ramp((10, 8, 12), (24, 16, 22), (56, 24, 34), (168, 38, 48)),
        'hair_style': 'broly_ssj4', 'eyes': (255, 48, 48),
        'outfit': 'gi_open',
        'top': _ramp((92, 12, 16), (156, 22, 28), (212, 42, 46), (250, 96, 86)),
        'pants': _ramp((14, 12, 18), (30, 26, 38), (58, 52, 72), (98, 90, 118)),
        'trim': _ramp((126, 80, 10), (206, 148, 22), (250, 212, 68), (255, 244, 174)),
        'belt': _ramp((98, 12, 20), (176, 24, 34), (232, 52, 56), (255, 118, 108)),
        'boots': _ramp((24, 14, 18), (50, 28, 34), (86, 50, 58), (138, 90, 98)),
        'outline': (28, 6, 8), 'rim': (255, 76, 56),
        'aura1': (242, 56, 42), 'aura2': (255, 188, 56), 'corner': (232, 58, 48),
        'extras': ('fur_torso', 'collar_shackles', 'tail'),
    },
    'xeno-goku-black': {
        'label': 'XENO BLACK', 'build': 'heroic',
        'skin': _ramp((164, 110, 82), (216, 162, 126), (244, 200, 166), (255, 224, 196)),
        'hair': _ramp((114, 18, 66), (192, 42, 118), (255, 112, 184), (255, 208, 232)),
        'hair_style': 'rose_crown', 'eyes': (255, 96, 178),
        'outfit': 'trench_coat',
        'top': _ramp((12, 10, 18), (26, 22, 36), (48, 40, 66), (86, 74, 112)),
        'pants': _ramp((10, 8, 14), (22, 18, 32), (42, 36, 58), (76, 66, 100)),
        'trim': _ramp((108, 14, 34), (186, 28, 58), (238, 62, 92), (255, 138, 162)),
        'belt': _ramp((116, 16, 38), (196, 30, 62), (246, 68, 98), (255, 146, 168)),
        'boots': _ramp((12, 10, 18), (26, 22, 36), (52, 46, 68), (92, 82, 116)),
        'outline': (24, 6, 18), 'rim': (255, 112, 182),
        'aura1': (255, 122, 188), 'aura2': (218, 42, 82), 'corner': (255, 110, 182),
        'extras': ('potara', 'energy_scythe'),
    },
    'gohan-beast-max': {
        'label': 'BEAST MAX', 'build': 'heroic',
        'skin': _ramp((166, 108, 78), (220, 162, 124), (246, 200, 164), (255, 226, 196)),
        'hair': _ramp((112, 122, 146), (178, 188, 214), (232, 238, 252), (255, 255, 255)),
        'hair_style': 'beast_cone', 'eyes': (248, 46, 62),
        'outfit': 'gi_demon',
        'top': _ramp((38, 16, 70), (76, 34, 132), (118, 58, 188), (168, 104, 232)),
        'pants': _ramp((32, 14, 58), (66, 28, 114), (104, 50, 166), (150, 92, 212)),
        'trim': _ramp((98, 14, 34), (176, 26, 56), (232, 54, 82), (255, 126, 148)),
        'belt': _ramp((98, 14, 32), (174, 24, 50), (228, 48, 74), (255, 118, 138)),
        'boots': _ramp((22, 16, 36), (48, 36, 72), (82, 62, 118), (128, 104, 174)),
        'outline': (20, 10, 28), 'rim': (246, 112, 228),
        'aura1': (242, 104, 224), 'aura2': (226, 240, 255), 'corner': (242, 104, 224),
        'extras': ('scarf',),
    },
    'kaioken-100': {
        'label': 'KAIOKEN X100', 'build': 'muscular',
        'skin': _ramp((178, 98, 76), (232, 148, 118), (252, 188, 158), (255, 216, 190)),
        'hair': _ramp((68, 8, 14), (144, 18, 24), (222, 34, 40), (255, 86, 52)),
        'hair_style': 'kaioken_spikes', 'eyes': (255, 92, 62),
        'outfit': 'gi_open',
        'top': _ramp((126, 28, 8), (198, 62, 14), (244, 102, 24), (255, 176, 74)),
        'pants': _ramp((116, 26, 8), (186, 56, 12), (236, 94, 22), (255, 166, 66)),
        'trim': _ramp((16, 28, 82), (32, 62, 154), (56, 102, 214), (112, 156, 246)),
        'belt': _ramp((16, 28, 82), (32, 62, 154), (56, 102, 214), (112, 156, 246)),
        'boots': _ramp((14, 24, 68), (28, 52, 128), (48, 88, 186), (98, 142, 236)),
        'outline': (34, 6, 8), 'rim': (255, 84, 62),
        'aura1': (255, 52, 48), 'aura2': (255, 158, 52), 'corner': (255, 59, 59),
        'extras': (),
    },
    'void-jiren': {
        'label': 'VOID JIREN', 'build': 'hulking',
        'skin': _ramp((118, 104, 128), (174, 160, 184), (214, 202, 222), (246, 240, 250)),
        'hair': _ramp((118, 104, 128), (174, 160, 184), (214, 202, 222), (246, 240, 250)),
        'hair_style': 'jiren_alien', 'eyes': (255, 58, 92),
        'outfit': 'pride_suit',
        'top': _ramp((10, 6, 14), (24, 12, 26), (48, 22, 46), (92, 34, 72)),
        'pants': _ramp((10, 6, 14), (24, 12, 26), (46, 20, 44), (88, 32, 68)),
        'trim': _ramp((102, 14, 34), (174, 28, 62), (234, 52, 92), (255, 118, 146)),
        'belt': _ramp((14, 10, 20), (34, 18, 36), (68, 28, 56), (138, 38, 78)),
        'boots': _ramp((10, 8, 16), (26, 16, 30), (52, 28, 50), (104, 42, 74)),
        'outline': (18, 6, 18), 'rim': (246, 62, 110),
        'aura1': (242, 56, 104), 'aura2': (118, 42, 74), 'corner': (242, 56, 104),
        'extras': (),
    },
    'shadow-trunks': {
        'label': 'SHD TRUNKS', 'build': 'agile',
        'skin': _ramp((166, 110, 80), (220, 164, 126), (248, 202, 166), (255, 226, 198)),
        'hair': _ramp((18, 86, 134), (48, 162, 218), (102, 222, 252), (218, 252, 255)),
        'hair_style': 'ssj_rage', 'eyes': (108, 240, 255),
        'outfit': 'capsule_jacket',
        'top': _ramp((14, 20, 38), (32, 46, 78), (58, 78, 116), (106, 136, 182)),
        'pants': _ramp((12, 16, 28), (26, 34, 58), (48, 62, 96), (86, 108, 152)),
        'trim': _ramp((92, 12, 24), (168, 26, 44), (224, 42, 60), (255, 112, 118)),
        'belt': _ramp((92, 52, 16), (156, 94, 32), (206, 138, 56), (242, 188, 108)),
        'boots': _ramp((116, 78, 14), (186, 134, 30), (236, 192, 76), (255, 236, 158)),
        'outline': (10, 18, 32), 'rim': (118, 242, 255),
        'aura1': (84, 230, 255), 'aura2': (224, 52, 68), 'corner': (84, 230, 255),
        'extras': ('scarf', 'spirit_sword'),
    },
    'golden-frieza': {
        'label': 'GLD FRIEZA', 'build': 'agile',
        'skin': _ramp((64, 38, 74), (106, 68, 120), (154, 112, 168), (196, 162, 208)),
        'hair': _ramp((34, 14, 82), (68, 34, 152), (112, 64, 212), (182, 142, 248)),
        'hair_style': 'frieza_dome', 'eyes': (248, 42, 52),
        'outfit': 'bio_frieza',
        'top': _ramp((126, 80, 8), (198, 140, 20), (244, 206, 62), (255, 244, 168)),
        'pants': _ramp((120, 74, 8), (190, 134, 18), (238, 198, 56), (255, 240, 158)),
        'trim': _ramp((34, 14, 82), (68, 34, 152), (112, 64, 212), (182, 142, 248)),
        'belt': _ramp((126, 80, 8), (198, 140, 20), (244, 206, 62), (255, 244, 168)),
        'boots': _ramp((64, 38, 74), (106, 68, 120), (154, 112, 168), (196, 162, 208)),
        'outline': (36, 20, 6), 'rim': (255, 236, 128),
        'aura1': (255, 228, 88), 'aura2': (156, 102, 242), 'corner': (255, 214, 62),
        'extras': ('tail', 'chest_gems'),
    },
    'ego-vegeta-ultra': {
        'label': 'ULTRA EGO', 'build': 'compact',
        'skin': _ramp((166, 108, 78), (218, 160, 122), (246, 198, 162), (255, 224, 194)),
        'hair': _ramp((54, 10, 96), (124, 26, 198), (188, 62, 244), (244, 154, 255)),
        'hair_style': 'vegeta_flame', 'eyes': (222, 82, 255),
        'outfit': 'armor_saiyan',
        'top': _ramp((14, 12, 26), (30, 24, 54), (58, 44, 96), (98, 76, 148)),
        'pants': _ramp((18, 14, 38), (38, 28, 74), (68, 52, 120), (112, 88, 172)),
        'trim': _ramp((130, 86, 10), (212, 158, 26), (252, 218, 86), (255, 246, 182)),
        'belt': _ramp((130, 86, 10), (212, 158, 26), (252, 218, 86), (255, 246, 182)),
        'boots': _ramp((14, 12, 24), (32, 26, 52), (62, 50, 92), (108, 88, 146)),
        'outline': (26, 8, 38), 'rim': (228, 128, 255),
        'aura1': (216, 92, 255), 'aura2': (255, 218, 92), 'corner': (204, 88, 255),
        'extras': ('potara',),
    },
    'orange-piccolo': {
        'label': 'O. PICCOLO', 'build': 'hulking',
        'skin': _ramp((134, 52, 8), (204, 106, 18), (244, 150, 38), (255, 202, 96)),
        'hair': _ramp((134, 52, 8), (204, 106, 18), (244, 150, 38), (255, 202, 96)),
        'hair_style': 'piccolo_namek', 'eyes': (255, 58, 48),
        'outfit': 'gi_demon',
        'top': _ramp((34, 14, 58), (74, 36, 112), (112, 64, 160), (154, 104, 200)),
        'pants': _ramp((30, 12, 52), (66, 30, 102), (102, 56, 148), (144, 94, 188)),
        'trim': _ramp((18, 18, 26), (40, 40, 52), (72, 72, 88), (108, 108, 126)),
        'belt': _ramp((16, 16, 24), (36, 36, 48), (66, 66, 82), (102, 102, 122)),
        'boots': _ramp((86, 42, 16), (138, 76, 34), (186, 114, 58), (224, 158, 96)),
        'outline': (36, 14, 6), 'rim': (255, 206, 108),
        'aura1': (255, 158, 42), 'aura2': (146, 86, 212), 'corner': (255, 152, 36),
        'extras': ('head_antennae', 'cape'),
    },
    'cell-max': {
        'label': 'CELL MAX', 'build': 'kaiju',
        'skin': _ramp((34, 82, 16), (76, 146, 34), (122, 202, 58), (182, 238, 112)),
        'hair': _ramp((58, 8, 12), (126, 18, 22), (194, 34, 36), (242, 84, 72)),
        'hair_style': 'cell_max_crown', 'eyes': (255, 234, 72),
        'outfit': 'bio_cell',
        'top': _ramp((58, 8, 12), (126, 18, 22), (194, 34, 36), (242, 84, 72)),
        'pants': _ramp((34, 82, 16), (76, 146, 34), (122, 202, 58), (182, 238, 112)),
        'trim': _ramp((16, 14, 20), (38, 32, 44), (66, 56, 76), (108, 96, 122)),
        'belt': _ramp((16, 14, 20), (38, 32, 44), (66, 56, 76), (108, 96, 122)),
        'boots': _ramp((58, 8, 12), (126, 18, 22), (194, 34, 36), (242, 84, 72)),
        'outline': (28, 8, 10), 'rim': (255, 112, 88),
        'aura1': (242, 62, 52), 'aura2': (132, 228, 68), 'corner': (234, 58, 48),
        'extras': ('beetle_wings', 'club_tail', 'chest_core'),
    },
    'masked-goku-black': {
        'label': 'MASK BLACK', 'build': 'heroic',
        'skin': _ramp((162, 108, 80), (216, 160, 124), (244, 198, 164), (255, 224, 194)),
        'hair': _ramp((112, 14, 64), (192, 34, 118), (255, 92, 178), (255, 196, 228)),
        'hair_style': 'rose_crown', 'eyes': (255, 68, 138),
        'outfit': 'trench_coat',
        'top': _ramp((14, 12, 18), (30, 26, 36), (56, 50, 68), (96, 86, 114)),
        'pants': _ramp((12, 10, 16), (26, 22, 32), (48, 42, 58), (82, 74, 98)),
        'trim': _ramp((124, 12, 30), (206, 26, 52), (252, 58, 86), (255, 136, 154)),
        'belt': _ramp((124, 12, 30), (206, 26, 52), (252, 58, 86), (255, 136, 154)),
        'boots': _ramp((12, 12, 18), (28, 28, 40), (54, 54, 72), (92, 92, 118)),
        'outline': (24, 6, 16), 'rim': (255, 86, 162),
        'aura1': (255, 76, 152), 'aura2': (255, 58, 82), 'corner': (255, 68, 146),
        'extras': ('mask_visor', 'potara', 'energy_scythe'),
    },
    'true-mui-goku': {
        'label': 'TRUE MUI', 'build': 'heroic',
        'skin': _ramp((166, 108, 78), (220, 162, 124), (248, 200, 164), (255, 226, 198)),
        'hair': _ramp((132, 146, 174), (194, 206, 232), (236, 242, 255), (255, 255, 255)),
        'hair_style': 'mui_crown', 'eyes': (232, 248, 255),
        'outfit': 'gi_torn',
        'top': _ramp((16, 24, 52), (32, 48, 96), (56, 82, 148), (96, 128, 198)),
        'pants': _ramp((18, 26, 56), (34, 52, 106), (62, 88, 164), (104, 138, 212)),
        'trim': _ramp((24, 66, 156), (48, 116, 226), (112, 178, 255), (218, 242, 255)),
        'belt': _ramp((18, 52, 132), (38, 96, 208), (74, 146, 246), (156, 204, 255)),
        'boots': _ramp((14, 22, 48), (28, 44, 88), (54, 78, 138), (98, 130, 194)),
        'outline': (14, 22, 42), 'rim': (210, 242, 255),
        'aura1': (238, 248, 255), 'aura2': (96, 186, 255), 'corner': (214, 242, 255),
        'extras': (),
    },
    'ssj3-bardock': {
        'label': 'SSJ3 BARDOCK', 'build': 'muscular',
        'skin': _ramp((166, 106, 76), (218, 158, 120), (246, 196, 158), (255, 224, 192)),
        'hair': _ramp((132, 78, 8), (208, 148, 18), (250, 210, 52), (255, 248, 174)),
        'hair_style': 'ssj3_mane', 'eyes': (58, 226, 210),
        'outfit': 'armor_steel',
        'top': _ramp((18, 20, 30), (44, 50, 66), (80, 88, 110), (128, 138, 166)),
        'pants': _ramp((16, 18, 26), (38, 42, 56), (68, 74, 96), (110, 118, 146)),
        'trim': _ramp((92, 10, 18), (172, 22, 34), (228, 42, 54), (255, 116, 108)),
        'belt': _ramp((92, 10, 18), (172, 22, 34), (228, 42, 54), (255, 116, 108)),
        'boots': _ramp((18, 20, 28), (44, 48, 64), (78, 86, 108), (124, 134, 162)),
        'outline': (28, 16, 8), 'rim': (255, 224, 96),
        'aura1': (255, 218, 68), 'aura2': (242, 58, 52), 'corner': (255, 214, 58),
        'extras': ('bandana', 'scar', 'tail'),
    },
    'janemba-black': {
        'label': 'BLK JANEMBA', 'build': 'muscular',
        'skin': _ramp((92, 12, 18), (160, 24, 32), (218, 44, 50), (252, 106, 108)),
        'hair': _ramp((14, 18, 28), (34, 44, 60), (62, 78, 100), (138, 168, 198)),
        'hair_style': 'janemba_demon', 'eyes': (255, 232, 72),
        'outfit': 'demon_carapace',
        'top': _ramp((14, 18, 28), (34, 44, 60), (62, 78, 100), (128, 158, 190)),
        'pants': _ramp((12, 16, 24), (30, 38, 52), (56, 70, 92), (114, 142, 174)),
        'trim': _ramp((92, 12, 18), (160, 24, 32), (218, 44, 50), (252, 106, 108)),
        'belt': _ramp((14, 18, 28), (34, 44, 60), (62, 78, 100), (128, 158, 190)),
        'boots': _ramp((14, 18, 26), (32, 42, 58), (58, 74, 96), (118, 148, 180)),
        'outline': (14, 12, 22), 'rim': (162, 198, 232),
        'aura1': (158, 198, 232), 'aura2': (238, 56, 62), 'corner': (146, 192, 228),
        'extras': ('demon_tail', 'dimension_sword'),
    },
    'god-kid-buu': {
        'label': 'GOD KID BUU', 'build': 'compact',
        'skin': _ramp((112, 94, 148), (170, 150, 212), (218, 204, 244), (248, 244, 255)),
        'hair': _ramp((112, 94, 148), (170, 150, 212), (218, 204, 244), (248, 244, 255)),
        'hair_style': 'kidbuu_tentacle', 'eyes': (116, 244, 255),
        'outfit': 'majin_pants',
        'top': _ramp((112, 94, 148), (170, 150, 212), (218, 204, 244), (248, 244, 255)),
        'pants': _ramp((18, 16, 48), (44, 38, 98), (78, 74, 156), (122, 118, 202)),
        'trim': _ramp((128, 82, 8), (208, 154, 24), (250, 218, 86), (255, 248, 186)),
        'belt': _ramp((128, 82, 8), (208, 154, 24), (250, 218, 86), (255, 248, 186)),
        'boots': _ramp((22, 18, 48), (46, 40, 92), (78, 72, 144), (126, 118, 194)),
        'outline': (22, 12, 38), 'rim': (172, 242, 255),
        'aura1': (208, 182, 255), 'aura2': (112, 242, 255), 'corner': (198, 168, 255),
        'extras': ('halo',),
    },
}

_BUILD_PARAMS = {
    'heroic':   {'sh_w': 0.165, 'waist_w': 0.105, 'limb': 0.068, 'head_r': 0.118},
    'agile':    {'sh_w': 0.145, 'waist_w': 0.095, 'limb': 0.060, 'head_r': 0.116},
    'muscular': {'sh_w': 0.195, 'waist_w': 0.118, 'limb': 0.080, 'head_r': 0.118},
    'compact':  {'sh_w': 0.160, 'waist_w': 0.105, 'limb': 0.072, 'head_r': 0.128},
    'hulking':  {'sh_w': 0.230, 'waist_w': 0.142, 'limb': 0.095, 'head_r': 0.115},
    'kaiju':    {'sh_w': 0.245, 'waist_w': 0.150, 'limb': 0.100, 'head_r': 0.120},
}

_POSE_RULES = [
    (re.compile(r'ultimate|dramatic|destruct|supernova|spirit.?bomb|final.?flash|big.?bang', re.I), 'ultimate'),
    (re.compile(r'kamehameha.*(pt[2345]|final|fire|beam)|beam.*(fire|final)|galick.*final|makanko.*final', re.I), 'beam_fire'),
    (re.compile(r'kamehameha|galick|beam|laser|makanko|masenko|special.*pt1', re.I), 'beam_charge'),
    (re.compile(r'sword|blade|scythe|slicer|slash|cut|rebellion', re.I), 'slash'),
    (re.compile(r'charge|ki_?up|carreg|aura|transform|power.?up|scream', re.I), 'ki_charge'),
    (re.compile(r'victory|vitoria|win|pose', re.I), 'victory'),
    (re.compile(r'intro|start|enter', re.I), 'intro'),
    (re.compile(r'down|ko\b|caido|derrot|mort|floor|dead', re.I), 'down'),
    (re.compile(r'dano|hurt|damage|hit|stun|knock|recuo|block.?break', re.I), 'hurt'),
    (re.compile(r'guard|defes|block|defend|parry', re.I), 'guard'),
    (re.compile(r'crouch|agach', re.I), 'crouch'),
    (re.compile(r'dash|rush|teleport|vanish|correr.*rapido|zanzoken|dragon.?rush', re.I), 'dash'),
    (re.compile(r'run|corr', re.I), 'run'),
    (re.compile(r'walk|and|move', re.I), 'walk'),
    (re.compile(r'fall|caindo|desc', re.I), 'fall'),
    (re.compile(r'jump|pulo|air|aereo|fly|voo', re.I), 'jump'),
    (re.compile(r'kick|chute|heel|knee', re.I), 'kick'),
    (re.compile(r'upper|cima|up\b|rising', re.I), 'uppercut'),
    (re.compile(r'heavy|forte|smash|slam|pesad|combo.*final', re.I), 'heavy'),
    (re.compile(r'light.*2|medium|medio|combo.*2|soco.*2|attack.*2|punch.*2', re.I), 'punch2'),
    (re.compile(r'light|soco|punch|attack|ataq|combo|jab', re.I), 'punch1'),
    (re.compile(r'blast|ki\b|esfera|ball|shot|special', re.I), 'blast'),
]


def infer_pose(anim_name: str) -> str:
    if not anim_name:
        return 'idle'
    for pat, pose in _POSE_RULES:
        if pat.search(anim_name):
            return pose
    return 'idle'


def _solid_ramp(rgb):
    return (rgb, rgb, rgb, rgb)


class _PixelCanvas:
    def __init__(self, w: int, h: int):
        self.w = max(8, int(w))
        self.h = max(8, int(h))
        self.img = Image.new('RGBA', (self.w, self.h), (0, 0, 0, 0))
        self.px = self.img.load()
        self.aura_img = Image.new('RGBA', (self.w, self.h), (0, 0, 0, 0))
        self.fx_img = Image.new('RGBA', (self.w, self.h), (0, 0, 0, 0))
        self.draw_aura = ImageDraw.Draw(self.aura_img)
        self.draw_fx = ImageDraw.Draw(self.fx_img)

    def put(self, x: int, y: int, rgb, a: int = 255):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[x, y] = (int(rgb[0]), int(rgb[1]), int(rgb[2]), int(a))

    def tone(self, ramp, light: float):
        if light >= 0.78:
            return ramp[3]
        if light >= 0.44:
            return ramp[2]
        if light >= 0.14:
            return ramp[1]
        return ramp[0]

    def capsule(self, x0, y0, x1, y1, r0, r1, ramp, light_bias: float = 0.0):
        dx = x1 - x0
        dy = y1 - y0
        len_sq = dx * dx + dy * dy
        rmax = max(r0, r1, 1.0)
        x_lo = max(0, int(math.floor(min(x0, x1) - rmax - 1)))
        x_hi = min(self.w - 1, int(math.ceil(max(x0, x1) + rmax + 1)))
        y_lo = max(0, int(math.floor(min(y0, y1) - rmax - 1)))
        y_hi = min(self.h - 1, int(math.ceil(max(y0, y1) + rmax + 1)))
        lx, ly = -0.58, -0.81
        for py in range(y_lo, y_hi + 1):
            for px in range(x_lo, x_hi + 1):
                if len_sq < 1e-4:
                    t = 0.0
                    cx, cy = x0, y0
                else:
                    t = max(0.0, min(1.0, ((px - x0) * dx + (py - y0) * dy) / len_sq))
                    cx = x0 + dx * t
                    cy = y0 + dy * t
                rr = r0 + (r1 - r0) * t
                vx = px - cx
                vy = py - cy
                if vx * vx + vy * vy <= rr * rr:
                    light = ((vx * lx + vy * ly) / max(rr, 0.5)) * 0.5 + 0.5 + light_bias
                    self.px[px, py] = (*self.tone(ramp, light), 255)

    def ellipse(self, cx, cy, rx, ry, ramp, light_bias: float = 0.0):
        rx = max(1.0, rx)
        ry = max(1.0, ry)
        x_lo = max(0, int(math.floor(cx - rx - 1)))
        x_hi = min(self.w - 1, int(math.ceil(cx + rx + 1)))
        y_lo = max(0, int(math.floor(cy - ry - 1)))
        y_hi = min(self.h - 1, int(math.ceil(cy + ry + 1)))
        lx, ly = -0.58, -0.81
        for py in range(y_lo, y_hi + 1):
            ny = (py - cy) / ry
            for px in range(x_lo, x_hi + 1):
                nx = (px - cx) / rx
                if nx * nx + ny * ny <= 1.0:
                    light = (nx * lx + ny * ly) * 0.5 + 0.5 + light_bias
                    self.px[px, py] = (*self.tone(ramp, light), 255)

    def poly(self, pts, ramp, light_bias: float = 0.0):
        if len(pts) < 3:
            return
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        x_lo, x_hi = min(xs), max(xs)
        y_lo, y_hi = min(ys), max(ys)
        sx = max(1.0, x_hi - x_lo)
        sy = max(1.0, y_hi - y_lo)
        mask = Image.new('L', (self.w, self.h), 0)
        ImageDraw.Draw(mask).polygon([(float(x), float(y)) for x, y in pts], fill=255)
        mpx = mask.load()
        for py in range(max(0, int(math.floor(y_lo))), min(self.h, int(math.ceil(y_hi)) + 1)):
            ty = (py - y_lo) / sy
            for px in range(max(0, int(math.floor(x_lo))), min(self.w, int(math.ceil(x_hi)) + 1)):
                if mpx[px, py]:
                    tx = (px - x_lo) / sx
                    light = 1.0 - (tx * 0.42 + ty * 0.58) + light_bias
                    self.px[px, py] = (*self.tone(ramp, light), 255)

    def line(self, x0, y0, x1, y1, rgb, width=1, a=255):
        ImageDraw.Draw(self.img).line([(x0, y0), (x1, y1)], fill=(*rgb, a), width=max(1, int(width)))

    def finish(self, outline_rgb, rim_rgb, rim_strength=0.28):
        r, g, b, alpha = self.img.split()
        opaque = alpha.point([255 if x >= 200 else 0 for x in range(256)])
        n = ImageChops.offset(opaque, 0, -1); n.paste(0, (0, self.h - 1, self.w, self.h))
        s = ImageChops.offset(opaque, 0, 1);  s.paste(0, (0, 0, self.w, 1))
        e = ImageChops.offset(opaque, 1, 0);  e.paste(0, (0, 0, 1, self.h))
        w = ImageChops.offset(opaque, -1, 0); w.paste(0, (self.w - 1, 0, self.w, self.h))
        border = ImageChops.subtract(
            ImageChops.lighter(ImageChops.lighter(n, s), ImageChops.lighter(e, w)),
            opaque,
        )
        ol_light = _mix(outline_rgb, rim_rgb, 0.24)
        ul = ImageChops.multiply(ImageChops.lighter(ImageChops.subtract(s, opaque), ImageChops.subtract(e, opaque)), border)
        inner_ul = ImageChops.lighter(
            ImageChops.subtract(opaque, ImageChops.offset(opaque, 1, 0)),
            ImageChops.subtract(opaque, ImageChops.offset(opaque, 0, 1)),
        )
        rgb = Image.merge('RGB', (r, g, b))
        rgb = Image.composite(Image.blend(rgb, Image.new('RGB', (self.w, self.h), tuple(rim_rgb)), rim_strength), rgb, inner_ul)
        out = Image.new('RGBA', (self.w, self.h), (0, 0, 0, 0))
        out.paste((*outline_rgb, 255), mask=border)
        out.paste((*ol_light, 255), mask=ul)
        fg = rgb.convert('RGBA')
        fg.putalpha(alpha)
        out = Image.alpha_composite(out, fg)
        final = Image.alpha_composite(self.aura_img, out)
        return Image.alpha_composite(final, self.fx_img)


# --- JOINT RIGS (always connected via torso shoulders/hips!) ---
def _pose_rig(pose: str, phase: float, bp: dict):
    s = math.sin(phase * math.tau)
    c = math.cos(phase * math.tau)
    bob = 0.012 * s
    sh_w = bp['sh_w']
    j = {
        'pelvis': (0.0, -0.37 + bob),
        'chest': (0.03, -0.63 + bob),
        'head': (0.06, -0.80 + bob),
        'elL': (sh_w * 0.65, -0.50 + bob), 'haL': (sh_w + 0.14, -0.56 + bob),
        'elR': (-sh_w * 0.50, -0.46 + bob), 'haR': (sh_w * 0.90, -0.48 + bob),
        'knL': (0.14, -0.18), 'ftL': (0.19, -0.02),
        'knR': (-0.15, -0.18), 'ftR': (-0.21, -0.02),
        'weapon_ang': -0.50, 'aura_power': 0.30, 'fx': None, 'shadow': True,
    }
    if pose == 'walk':
        st = s * 0.15
        j['pelvis'] = (0.0, -0.36 + abs(c) * 0.02)
        j['chest'] = (0.05, -0.62 + abs(c) * 0.02)
        j['head'] = (0.08, -0.79 + abs(c) * 0.02)
        j['ftL'] = (st, -0.02 - max(0.0, c) * 0.04); j['knL'] = (st * 0.4 + 0.05, -0.19)
        j['ftR'] = (-st, -0.02 - max(0.0, -c) * 0.04); j['knR'] = (-st * 0.4 + 0.05, -0.19)
        j['haL'] = (0.15 + st * 0.6, -0.50); j['haR'] = (-0.08 - st * 0.6, -0.48)
    elif pose == 'run':
        st = s * 0.22
        j['pelvis'] = (-0.02, -0.35 + abs(c) * 0.025)
        j['chest'] = (0.12, -0.58 + abs(c) * 0.025)
        j['head'] = (0.22, -0.74 + abs(c) * 0.025)
        j['elL'] = (0.22 + st * 0.3, -0.48); j['haL'] = (0.34 + st * 0.4, -0.52)
        j['elR'] = (-0.12 - st * 0.3, -0.46); j['haR'] = (-0.24 - st * 0.4, -0.52)
        j['ftL'] = (st, -0.04 - max(0.0, c) * 0.08); j['knL'] = (st * 0.3 + 0.08, -0.19)
        j['ftR'] = (-st, -0.04 - max(0.0, -c) * 0.08); j['knR'] = (-st * 0.3 + 0.06, -0.19)
        j['aura_power'] = 0.55; j['fx'] = 'speedlines'
    elif pose == 'dash':
        j['pelvis'] = (-0.08, -0.42); j['chest'] = (0.12, -0.56); j['head'] = (0.26, -0.68)
        j['elL'] = (0.28, -0.53); j['haL'] = (0.43, -0.54)
        j['elR'] = (-0.14, -0.52); j['haR'] = (-0.28, -0.56)
        j['knL'] = (-0.12, -0.25); j['ftL'] = (-0.24, -0.15)
        j['knR'] = (-0.26, -0.33); j['ftR'] = (-0.42, -0.28)
        j['aura_power'] = 0.85; j['fx'] = 'speedlines'; j['shadow'] = False
    elif pose == 'jump':
        j['pelvis'] = (0.0, -0.44); j['chest'] = (0.04, -0.69); j['head'] = (0.07, -0.85)
        j['elL'] = (0.14, -0.76); j['haL'] = (0.22, -0.86)
        j['elR'] = (-0.12, -0.54); j['haR'] = (-0.18, -0.44)
        j['knL'] = (0.18, -0.32); j['ftL'] = (0.10, -0.16)
        j['knR'] = (-0.08, -0.26); j['ftR'] = (-0.18, -0.12)
        j['shadow'] = False
    elif pose == 'fall':
        j['pelvis'] = (0.0, -0.42); j['chest'] = (-0.02, -0.67); j['head'] = (0.02, -0.83)
        j['elL'] = (0.18, -0.68); j['haL'] = (0.26, -0.74)
        j['elR'] = (-0.18, -0.66); j['haR'] = (-0.24, -0.74)
        j['knL'] = (0.14, -0.22); j['ftL'] = (0.20, -0.05)
        j['knR'] = (-0.14, -0.22); j['ftR'] = (-0.18, -0.06)
        j['shadow'] = False
    elif pose == 'crouch':
        j['pelvis'] = (0.0, -0.25); j['chest'] = (0.06, -0.48); j['head'] = (0.12, -0.64)
        j['elL'] = (0.18, -0.38); j['haL'] = (0.28, -0.44)
        j['elR'] = (0.02, -0.36); j['haR'] = (0.18, -0.40)
        j['knL'] = (0.20, -0.15); j['ftL'] = (0.22, -0.02)
        j['knR'] = (-0.18, -0.15); j['ftR'] = (-0.22, -0.02)
    elif pose == 'guard':
        j['pelvis'] = (-0.03, -0.35); j['chest'] = (-0.01, -0.61); j['head'] = (0.03, -0.77)
        j['elL'] = (0.18, -0.56); j['haL'] = (0.19, -0.74)
        j['elR'] = (0.12, -0.54); j['haR'] = (0.14, -0.72)
        j['knL'] = (0.15, -0.19); j['ftL'] = (0.20, -0.02)
        j['knR'] = (-0.17, -0.19); j['ftR'] = (-0.23, -0.02)
        j['fx'] = 'shield'
    elif pose == 'punch1':
        j['pelvis'] = (0.02, -0.36); j['chest'] = (0.08, -0.61); j['head'] = (0.11, -0.78)
        j['elL'] = (0.24, -0.60); j['haL'] = (0.45, -0.60)
        j['elR'] = (-0.10, -0.49); j['haR'] = (-0.18, -0.46)
        j['ftL'] = (0.25, -0.02); j['ftR'] = (-0.24, -0.02); j['fx'] = 'punch_arc'
    elif pose == 'punch2':
        j['pelvis'] = (0.04, -0.36); j['chest'] = (0.10, -0.60); j['head'] = (0.14, -0.77)
        j['elL'] = (-0.08, -0.49); j['haL'] = (-0.14, -0.46)
        j['elR'] = (0.26, -0.58); j['haR'] = (0.48, -0.58)
        j['ftL'] = (0.25, -0.02); j['ftR'] = (-0.26, -0.02); j['fx'] = 'punch_arc'; j['aura_power'] = 0.5
    elif pose == 'uppercut':
        j['pelvis'] = (0.02, -0.39); j['chest'] = (0.07, -0.66); j['head'] = (0.08, -0.83)
        j['elL'] = (-0.12, -0.52); j['haL'] = (-0.20, -0.44)
        j['elR'] = (0.22, -0.80); j['haR'] = (0.26, -0.96)
        j['knL'] = (0.16, -0.26); j['ftL'] = (0.12, -0.09); j['fx'] = 'upper_arc'; j['aura_power'] = 0.65
    elif pose == 'heavy':
        j['pelvis'] = (0.06, -0.35); j['chest'] = (0.14, -0.58); j['head'] = (0.18, -0.75)
        j['elL'] = (0.29, -0.55); j['haL'] = (0.45, -0.56)
        j['elR'] = (0.26, -0.57); j['haR'] = (0.43, -0.58)
        j['ftL'] = (0.26, -0.02); j['ftR'] = (-0.28, -0.02); j['fx'] = 'heavy_burst'; j['aura_power'] = 0.78
    elif pose == 'kick':
        j['pelvis'] = (-0.02, -0.40); j['chest'] = (-0.06, -0.64); j['head'] = (-0.02, -0.80)
        j['elL'] = (0.08, -0.52); j['haL'] = (0.16, -0.48)
        j['elR'] = (-0.22, -0.56); j['haR'] = (-0.28, -0.46)
        j['knL'] = (0.21, -0.42); j['ftL'] = (0.46, -0.51)
        j['knR'] = (-0.06, -0.20); j['ftR'] = (-0.10, -0.02); j['fx'] = 'kick_arc'; j['aura_power'] = 0.55
    elif pose == 'slash':
        j['pelvis'] = (0.02, -0.36); j['chest'] = (0.10, -0.61); j['head'] = (0.14, -0.78)
        j['elL'] = (-0.10, -0.54); j['haL'] = (-0.20, -0.50)
        j['elR'] = (0.24, -0.58); j['haR'] = (0.38, -0.58)
        j['weapon_ang'] = -0.32; j['fx'] = 'slash_arc'; j['aura_power'] = 0.80
    elif pose == 'blast':
        j['pelvis'] = (0.0, -0.36); j['chest'] = (0.08, -0.62); j['head'] = (0.11, -0.79)
        j['elL'] = (0.23, -0.60); j['haL'] = (0.40, -0.60)
        j['elR'] = (-0.10, -0.48); j['haR'] = (-0.16, -0.44)
        j['fx'] = 'ki_muzzle'; j['aura_power'] = 0.72
    elif pose == 'beam_charge':
        j['pelvis'] = (-0.04, -0.34); j['chest'] = (-0.07, -0.58); j['head'] = (0.02, -0.75)
        j['elL'] = (-0.16, -0.50); j['haL'] = (-0.14, -0.42)
        j['elR'] = (-0.10, -0.48); j['haR'] = (-0.10, -0.40)
        j['fx'] = 'charge_orb'; j['aura_power'] = 0.88
    elif pose == 'beam_fire':
        j['pelvis'] = (0.04, -0.34); j['chest'] = (0.12, -0.58); j['head'] = (0.16, -0.75)
        j['elL'] = (0.24, -0.57); j['haL'] = (0.40, -0.57)
        j['elR'] = (0.22, -0.53); j['haR'] = (0.38, -0.54)
        j['fx'] = 'beam_muzzle'; j['aura_power'] = 1.0
    elif pose == 'ki_charge':
        j['pelvis'] = (0.0, -0.34 + 0.014 * s); j['chest'] = (0.0, -0.61 + 0.014 * s); j['head'] = (0.02, -0.78 + 0.014 * s)
        j['elL'] = (0.24, -0.50); j['haL'] = (0.20, -0.42)
        j['elR'] = (-0.24, -0.50); j['haR'] = (-0.20, -0.42)
        j['knL'] = (0.18, -0.17); j['ftL'] = (0.26, -0.02)
        j['knR'] = (-0.18, -0.17); j['ftR'] = (-0.26, -0.02)
        j['aura_power'] = 1.0; j['fx'] = 'lightning'
    elif pose == 'ultimate':
        j['pelvis'] = (0.0, -0.38); j['chest'] = (0.0, -0.64); j['head'] = (0.02, -0.81)
        j['elL'] = (0.26, -0.74); j['haL'] = (0.23, -0.92)
        j['elR'] = (-0.26, -0.74); j['haR'] = (-0.23, -0.92)
        j['knL'] = (0.17, -0.19); j['ftL'] = (0.24, -0.02)
        j['knR'] = (-0.17, -0.19); j['ftR'] = (-0.24, -0.02)
        j['aura_power'] = 1.0; j['fx'] = 'ultimate'
    elif pose == 'hurt':
        j['pelvis'] = (-0.06, -0.36); j['chest'] = (-0.16, -0.60); j['head'] = (-0.24, -0.76)
        j['elL'] = (0.04, -0.52); j['haL'] = (0.10, -0.62)
        j['elR'] = (-0.28, -0.56); j['haR'] = (-0.34, -0.66)
        j['ftL'] = (0.12, -0.04); j['ftR'] = (-0.26, -0.02)
        j['aura_power'] = 0.0
    elif pose == 'down':
        j['pelvis'] = (-0.06, -0.10); j['chest'] = (-0.26, -0.12); j['head'] = (-0.42, -0.14)
        j['elL'] = (-0.18, -0.05); j['haL'] = (-0.08, -0.04)
        j['elR'] = (-0.34, -0.06); j['haR'] = (-0.40, -0.04)
        j['knL'] = (0.22, -0.08); j['ftL'] = (0.38, -0.04)
        j['knR'] = (0.18, -0.12); j['ftR'] = (0.34, -0.05)
        j['aura_power'] = 0.0
    elif pose == 'intro':
        j['pelvis'] = (0.0, -0.37); j['chest'] = (0.0, -0.63); j['head'] = (0.02, -0.80)
        j['elL'] = (0.16, -0.52); j['haL'] = (-0.06, -0.54)
        j['elR'] = (-0.16, -0.52); j['haR'] = (0.08, -0.54)
        j['ftL'] = (0.19, -0.02); j['ftR'] = (-0.19, -0.02)
        j['aura_power'] = 0.88; j['fx'] = 'lightning'
    elif pose == 'victory':
        j['pelvis'] = (0.0, -0.37); j['chest'] = (0.02, -0.64); j['head'] = (0.04, -0.81)
        j['elL'] = (0.20, -0.78); j['haL'] = (0.18, -0.96)
        j['elR'] = (-0.18, -0.54); j['haR'] = (-0.16, -0.44)
        j['ftL'] = (0.19, -0.02); j['ftR'] = (-0.18, -0.02)
        j['aura_power'] = 0.72
    return j


def _draw_hair_layered(cv: _PixelCanvas, spec, hx, hy, hr, scale_x, phase, behind=False):
    """Multi-layer Dragon Ball style sweeping curved spikes, bangs, crowns, horns & helmets."""
    def pt(dx, dy):
        return (hx + dx * hr * scale_x, hy + dy * hr)

    def spike(bx0, by0, bx1, by1, tx, ty, ramp, lb=0.0):
        cv.poly([pt(bx0, by0), pt(tx, ty), pt(bx1, by1)], ramp, light_bias=lb)

    style = spec['hair_style']
    hair = spec['hair']
    hair_dark = _shade_shift(hair, -1)
    hair2 = spec.get('hair2', hair)
    sway = math.sin(phase * math.tau) * 0.12

    if behind:
        if style == 'ssj3_mane':
            cv.poly([pt(-0.8, -0.3), pt(-2.1 + sway, 1.0), pt(-1.6 + sway, 3.0),
                     pt(-0.3 + sway, 3.3), pt(0.5, 2.2), pt(0.65, 0.0)], hair, light_bias=-0.05)
            spike(-0.6, 0.0, -0.2, 1.8, -2.0 + sway, 2.6, hair_dark)
            spike(0.0, 0.0, 0.5, 1.2, -0.8 + sway, 3.4, hair)
        elif style == 'swept_ssj5':
            cv.poly([pt(-0.7, -0.6), pt(-2.2 + sway, 0.4), pt(-1.9 + sway, 2.5),
                     pt(-0.3 + sway, 3.1), pt(0.6, 1.7), pt(0.75, -0.2)], hair, light_bias=0.05)
            spike(-0.5, -0.3, 0.1, 1.0, -2.3 + sway, 1.6, hair_dark)
        elif style == 'broly_ssj4':
            cv.poly([pt(-0.7, -0.5), pt(-2.0 + sway, 0.3), pt(-1.7 + sway, 2.2),
                     pt(-0.3 + sway, 2.5), pt(0.7, 1.2), pt(0.75, -0.3)], hair)
        elif style == 'kidbuu_tentacle':
            cv.poly([pt(-0.15, -0.8), pt(-0.75, -1.7), pt(-1.55 + sway, -1.45),
                     pt(-2.05 + sway, -0.55), pt(-1.55 + sway, -0.05), pt(-0.95, -0.85), pt(0.15, -0.75)], hair)
        elif style == 'cell_max_crown':
            spike(-0.65, -0.45, -0.10, -0.70, -1.25, -2.35, hair, 0.12)
            spike(0.10, -0.65, 0.70, -0.40, 1.15, -2.40, hair, 0.18)
        elif style == 'cooler_mask':
            spike(-0.65, -0.40, -0.25, -0.70, -1.60, -1.75, spec['top'], 0.15)
            spike(0.25, -0.65, 0.72, -0.40, 1.48, -1.80, spec['top'], 0.18)
        elif style == 'janemba_demon':
            spike(-0.50, -0.60, -0.10, -0.82, -1.18, -2.05, spec['hair'], 0.12)
            spike(0.10, -0.82, 0.55, -0.58, 1.18, -2.05, spec['hair'], 0.16)
        elif style in ('gogito_twin', 'spiky_flame', 'vegeta_flame', 'rose_crown', 'beast_cone', 'mui_crown', 'kaioken_spikes', 'ssj_rage'):
            # Back layer silhouette spikes give real DBZ volume!
            spike(-0.95, 0.10, -0.25, -0.70, -1.75, -0.65, hair_dark)
            spike(0.10, -0.75, 0.85, -0.25, 1.35, -1.15, _shade_shift(hair2, -1))
        return

    # Foreground layered crown + swept bangs!
    if style == 'gogito_twin':
        # Cyan left fusion crown + Golden right fusion crown!
        spike(-0.85, -0.15, -0.35, -0.72, -1.62, -1.12, hair, 0.08)
        spike(-0.55, -0.58, 0.02, -0.80, -0.95, -2.08, hair, 0.16)
        spike(-0.30, -0.65, 0.06, -0.78, -0.28, -1.92, hair, 0.22)
        spike(-0.02, -0.78, 0.48, -0.62, 0.42, -2.22, hair2, 0.20)
        spike(0.28, -0.68, 0.84, -0.22, 1.48, -1.48, hair2, 0.14)
        spike(0.45, -0.45, 0.90, -0.05, 1.36, -0.62, hair2, 0.08)
        # Signature forehead bangs!
        spike(-0.22, -0.74, 0.08, -0.68, -0.02, 0.08, hair, 0.24)
        spike(0.08, -0.74, 0.38, -0.64, 0.56, 0.02, hair2, 0.24)
    elif style == 'beast_cone':
        spike(-0.90, -0.12, -0.30, -0.75, -1.85, -1.25, hair, 0.08)
        spike(-0.62, -0.52, -0.02, -0.85, -0.88, -2.70, hair, 0.18)
        spike(-0.18, -0.76, 0.44, -0.72, 0.38, -2.85, hair, 0.26)
        spike(0.22, -0.68, 0.86, -0.28, 1.55, -1.75, hair, 0.18)
        spike(0.18, -0.78, 0.52, -0.62, 0.68, 0.24, hair, 0.24)
    elif style == 'vegeta_flame':
        spike(-0.82, -0.18, -0.30, -0.78, -1.25, -1.45, hair, 0.08)
        spike(-0.48, -0.62, 0.05, -0.88, -0.22, -2.35, hair, 0.18)
        spike(-0.08, -0.82, 0.42, -0.74, 0.35, -2.25, hair, 0.22)
        spike(0.25, -0.70, 0.82, -0.26, 1.15, -1.30, hair, 0.14)
        # Signature widow's peak hairline!
        spike(-0.28, -0.74, 0.28, -0.74, 0.02, -0.26, hair_dark)
    elif style in ('spiky_flame', 'rose_crown', 'mui_crown', 'kaioken_spikes', 'ssj_rage', 'swept_ssj5', 'ssj3_mane', 'broly_ssj4'):
        tall = 2.25 if style in ('kaioken_spikes', 'ssj_rage', 'spiky_flame') else 1.88
        spike(-0.92, -0.05, -0.32, -0.65, -1.68, -0.78, hair, 0.05)
        spike(-0.70, -0.45, -0.10, -0.80, -1.10, -tall * 0.92, hair, 0.14)
        spike(-0.25, -0.72, 0.32, -0.78, 0.12, -tall, hair, 0.22)
        spike(0.18, -0.72, 0.72, -0.42, 1.05, -tall * 0.82, hair, 0.18)
        spike(0.45, -0.42, 0.92, 0.0, 1.38, -0.62, hair, 0.12)
        # Curved forehead bangs framing brow!
        spike(-0.35, -0.72, -0.02, -0.68, -0.22, -0.06, hair, 0.20)
        spike(0.08, -0.74, 0.42, -0.62, 0.56, 0.02, hair, 0.24)
    elif style == 'frieza_dome':
        cv.ellipse(hx, hy - hr * 0.44, hr * 0.80, hr * 0.56, hair, light_bias=0.18)
        cv.ellipse(hx - hr * 0.72 * scale_x, hy + hr * 0.04, hr * 0.24, hr * 0.30, spec['trim'])
        cv.ellipse(hx + hr * 0.72 * scale_x, hy + hr * 0.04, hr * 0.20, hr * 0.26, spec['trim'])
        cv.ellipse(hx - hr * 0.14 * scale_x, hy - hr * 0.56, hr * 0.26, hr * 0.16, _shade_shift(hair, 1), light_bias=0.25)
    elif style == 'cooler_mask':
        cv.ellipse(hx, hy - hr * 0.42, hr * 0.88, hr * 0.60, hair, light_bias=0.16)
        cv.poly([pt(-0.46, -0.46), pt(-0.18, -1.35), pt(0.28, -1.25), pt(0.62, -0.46)], spec['top'], 0.12)
    elif style == 'cell_max_crown':
        cv.poly([pt(-0.84, -0.28), pt(-0.86, -0.96), pt(0.86, -0.96), pt(0.84, -0.28)], hair, light_bias=0.06)
        cv.ellipse(hx, hy - hr * 0.60, hr * 0.42, hr * 0.26, spec['skin'], 0.2)
    elif style == 'janemba_demon':
        cv.ellipse(hx, hy - hr * 0.52, hr * 0.88, hr * 0.50, hair, light_bias=0.14)
        spike(-0.35, -0.68, 0.35, -0.68, 0.02, -1.28, hair, 0.2)
    elif style == 'piccolo_namek':
        cv.ellipse(hx, hy - hr * 0.44, hr * 0.82, hr * 0.54, spec['skin'], light_bias=0.16)
        if 'head_antennae' in spec['extras']:
            cv.line(*pt(0.25, -0.78), *pt(0.86, -1.48), spec['skin'][2], width=max(1, int(hr * 0.18)))
            cv.line(*pt(-0.10, -0.82), *pt(0.32, -1.56), spec['skin'][2], width=max(1, int(hr * 0.18)))
            cv.put(int(pt(0.86, -1.48)[0]), int(pt(0.86, -1.48)[1]), spec['skin'][3])
            cv.put(int(pt(0.32, -1.56)[0]), int(pt(0.32, -1.56)[1]), spec['skin'][3])
    elif style in ('jiren_alien', 'kidbuu_tentacle'):
        cv.ellipse(hx, hy - hr * 0.46, hr * 0.80, hr * 0.52, spec['skin'], light_bias=0.18)


def _draw_anime_head(cv: _PixelCanvas, spec, hx, hy, hr, scale_x):
    """3/4 fighting-game sculpted anime head with pointed chin, stern brows, ear & battle smirk."""
    def pt(dx, dy):
        return (hx + dx * hr * scale_x, hy + dy * hr)

    # Sculpted jawline polygon (pointed chin forward!)
    jaw = [
        pt(-0.78, -0.58), pt(0.68, -0.64),
        pt(0.86, -0.05), pt(0.70, 0.52),
        pt(0.24, 0.96), pt(-0.32, 0.78),
        pt(-0.80, 0.20),
    ]
    cv.poly(jaw, spec['skin'], light_bias=0.12)
    # Ear + inner shadow
    if spec['hair_style'] not in ('frieza_dome', 'jiren_alien', 'cell_max_crown'):
        cv.ellipse(hx - hr * 0.76 * scale_x, hy + hr * 0.10, hr * 0.24, hr * 0.34, spec['skin'])
        cv.put(int(hx - hr * 0.72 * scale_x), int(hy + hr * 0.12), spec['skin'][0])
    # Cheek/brow shadow tick + nose bridge
    cv.line(*pt(0.56, 0.10), *pt(0.68, 0.34), spec['skin'][0], width=1)
    # Confident smirk / grit mouth
    cv.line(*pt(0.18, 0.58), *pt(0.58, 0.50), spec['outline'], width=1)

    ey = hy + hr * 0.02
    if 'mask_visor' in spec['extras']:
        cv.poly([pt(-0.62, -0.34), pt(0.92, -0.26), pt(0.84, 0.36), pt(-0.48, 0.24)],
                _ramp((12, 12, 18), (24, 24, 34), (42, 42, 58), (74, 76, 98)))
        # Cracked Time-Breaker glowing eye slits!
        cv.line(*pt(0.06, -0.02), *pt(0.74, -0.08), spec['eyes'], width=max(1, int(hr * 0.22)))
        cv.line(*pt(-0.18, -0.18), *pt(0.10, 0.14), spec['aura1'], width=1)
    else:
        eh = max(1, int(round(hr * 0.17)))
        ew = max(2, int(round(hr * 0.28)))
        for ox in (0.04, 0.50):
            ex = int(round(hx + scale_x * hr * ox))
            for yy in range(int(ey - eh), int(ey + eh) + 1):
                for xx in range(ex - ew // 2, ex + ew // 2 + 1):
                    cv.put(xx, yy, (255, 255, 255))
            # Iris pupil + dark eyeliner
            cv.put(ex + int(scale_x), int(ey), spec['eyes'])
            if eh >= 2:
                cv.put(ex + int(scale_x), int(ey) - 1, spec['eyes'])
            # Stern angry angled brow sloping DOWN toward nose!
            cv.line(ex - int(scale_x * ew * 0.6), int(ey - eh - 2), ex + int(scale_x * ew * 0.7), int(ey - eh + 0.5), spec['outline'], width=1)

    if 'scar' in spec['extras']:
        cv.line(*pt(0.04, 0.22), *pt(0.56, 0.34), (176, 56, 56), width=1)
    if 'bandana' in spec['extras']:
        cv.capsule(hx - scale_x * hr * 0.88, hy - hr * 0.36, hx + scale_x * hr * 0.88, hy - hr * 0.36, hr * 0.20, hr * 0.20, spec['trim'])
        cv.line(hx - scale_x * hr * 0.88, hy - hr * 0.36, hx - scale_x * hr * 2.1, hy - hr * 0.14, spec['trim'][2], width=max(1, int(hr * 0.22)))
        cv.line(hx - scale_x * hr * 0.88, hy - hr * 0.30, hx - scale_x * hr * 1.85, hy + hr * 0.34, spec['trim'][1], width=max(1, int(hr * 0.18)))
    if 'potara' in spec['extras']:
        cv.ellipse(hx - scale_x * hr * 0.68, hy + hr * 0.34, max(1.2, hr * 0.17), max(1.2, hr * 0.17),
                   _ramp((164, 112, 16), (242, 200, 48), (255, 240, 148), (255, 255, 220)))
    if spec['hair_style'] == 'janemba_demon':
        # Glowing demonic yellow eyes under helm ridge
        for ox in (0.04, 0.50):
            ex = int(round(hx + scale_x * hr * ox))
            cv.line(ex - int(scale_x), int(ey), ex + int(scale_x * 2), int(ey - 1), spec['eyes'], width=max(1, int(hr * 0.22)))


def _draw_jagged_aura(cv: _PixelCanvas, spec, cx, gy, h_px, scale_x, phase, power):
    """Layered DBZ spiky jagged flame aura (never flat ellipses!)."""
    if power <= 0.1:
        return
    c1, c2 = spec['aura1'], spec['aura2']
    pulse = 0.88 + 0.12 * math.sin(phase * math.tau * 2.0)
    base_w = h_px * (0.28 + 0.18 * power) * pulse
    top_h = h_px * (0.94 + 0.24 * power) * pulse
    # Outer jagged spikes
    outer_pts = []
    n = 11
    for i in range(n):
        ang = math.pi * (i / (n - 1))
        jag = 1.0 + (0.28 if i % 2 == 1 else -0.10) + 0.08 * math.sin(phase * math.tau + i * 1.9)
        px = cx - math.cos(ang) * base_w * jag
        py = gy - math.sin(ang) * top_h * jag
        outer_pts.append((px, max(1, py)))
    outer_pts.append((cx + base_w * 0.8, gy))
    outer_pts.append((cx - base_w * 0.8, gy))
    cv.draw_aura.polygon(outer_pts, fill=(*c2, int(68 * power)))
    # Inner bright flame core
    inner_pts = []
    for i in range(n):
        ang = math.pi * (i / (n - 1))
        jag = 0.72 + (0.22 if i % 2 == 1 else -0.06) + 0.06 * math.cos(phase * math.tau + i * 1.6)
        px = cx - math.cos(ang) * base_w * jag
        py = gy - math.sin(ang) * top_h * jag
        inner_pts.append((px, max(1, py)))
    inner_pts.append((cx + base_w * 0.55, gy))
    inner_pts.append((cx - base_w * 0.55, gy))
    cv.draw_aura.polygon(inner_pts, fill=(*c1, int(82 * power)))
    # Rising ki embers
    for k in range(4):
        ex = cx + ((k - 1.5) * base_w * 0.52)
        ey = gy - h_px * (0.18 + ((phase + k * 0.27) % 1.0) * 0.82)
        cv.draw_aura.rectangle((ex - 1, ey - 1, ex + 1, ey + 1), fill=(255, 255, 255, int(190 * power)))


def _draw_combat_fx(cv: _PixelCanvas, spec, cx, gy, h_px, scale_x, pose, joints):
    fx = joints.get('fx')
    if not fx:
        return
    c1, c2 = spec['aura1'], spec['aura2']
    if fx == 'punch_arc':
        hx, hy = cx + joints['haL' if pose == 'punch1' else 'haR'][0] * h_px * scale_x, gy + joints['haL' if pose == 'punch1' else 'haR'][1] * h_px
        r = max(4, int(h_px * 0.12))
        cv.draw_fx.ellipse((hx - r, hy - r, hx + r, hy + r), fill=(*c1, 155))
        cv.draw_fx.ellipse((hx - r // 2, hy - r // 2, hx + r // 2, hy + r // 2), fill=(255, 255, 255, 235))
    elif fx in ('kick_arc', 'upper_arc', 'slash_arc'):
        rx = h_px * 0.34
        px = cx + scale_x * h_px * 0.26
        py = gy - h_px * (0.56 if fx == 'kick_arc' else 0.72 if fx == 'upper_arc' else 0.56)
        st, en = (280, 80) if scale_x > 0 else (100, 260)
        cv.draw_fx.arc((px - rx, py - rx, px + rx, py + rx), start=st, end=en, fill=(*c1, 225), width=max(2, int(h_px * 0.06)))
        cv.draw_fx.arc((px - rx * 0.86, py - rx * 0.86, px + rx * 0.86, py + rx * 0.86), start=st + 10, end=en - 10, fill=(255, 255, 255, 240), width=max(1, int(h_px * 0.025)))
    elif fx == 'heavy_burst':
        hx, hy = cx + joints['haL'][0] * h_px * scale_x, gy + joints['haL'][1] * h_px
        r = max(6, int(h_px * 0.18))
        cv.draw_fx.ellipse((hx - r, hy - r, hx + r, hy + r), outline=(*c1, 235), width=max(2, int(h_px * 0.04)))
        cv.draw_fx.ellipse((hx - r * 0.52, hy - r * 0.52, hx + r * 0.52, hy + r * 0.52), fill=(255, 255, 255, 235))
    elif fx in ('ki_muzzle', 'charge_orb', 'beam_muzzle'):
        key = 'haL' if fx == 'ki_muzzle' else 'haL'
        hx, hy = cx + joints[key][0] * h_px * scale_x, gy + joints[key][1] * h_px
        rad = max(5, int(h_px * (0.14 if fx == 'beam_muzzle' else 0.12)))
        if fx == 'beam_muzzle':
            # Clean forward-shooting Kamehameha/Final Flash plasma beam (no arrow head!).
            ex = min(cv.w - 1, hx + scale_x * h_px * 0.65) if scale_x > 0 else max(0, hx + scale_x * h_px * 0.65)
            x0, x1 = min(hx, ex), max(hx, ex)
            cv.draw_fx.rectangle((x0, hy - rad * 1.05, x1, hy + rad * 1.05), fill=(*c2, 165))
            cv.draw_fx.rectangle((x0, hy - rad * 0.72, x1, hy + rad * 0.72), fill=(*c1, 230))
            cv.draw_fx.rectangle((x0, hy - rad * 0.36, x1, hy + rad * 0.36), fill=(255, 255, 255, 250))
        cv.draw_fx.ellipse((hx - rad * 1.35, hy - rad * 1.35, hx + rad * 1.35, hy + rad * 1.35), fill=(*c2, 165))
        cv.draw_fx.ellipse((hx - rad * 0.95, hy - rad * 0.95, hx + rad * 0.95, hy + rad * 0.95), fill=(*c1, 235))
        cv.draw_fx.ellipse((hx - rad * 0.55, hy - rad * 0.55, hx + rad * 0.55, hy + rad * 0.55), fill=(255, 255, 255, 255))
    elif fx == 'shield':
        hx, hy = cx + scale_x * h_px * 0.28, gy - h_px * 0.56
        r = h_px * 0.30
        cv.draw_fx.arc((hx - r, hy - r, hx + r, hy + r), start=290 if scale_x > 0 else 110, end=70 if scale_x > 0 else 250, fill=(*c1, 225), width=max(2, int(h_px * 0.04)))
    elif fx == 'speedlines':
        for k in range(3):
            yy = gy - h_px * (0.28 + k * 0.20)
            cv.draw_fx.line([(cx - scale_x * h_px * 0.52, yy), (cx - scale_x * h_px * 0.14, yy)], fill=(*c1, 190), width=max(1, int(h_px * 0.025)))
    elif fx in ('lightning', 'ultimate'):
        for i in (-1, 1):
            bx = cx + i * h_px * 0.28
            pts = [(bx, gy - h_px * 0.92), (bx - i * 4, gy - h_px * 0.66), (bx + i * 5, gy - h_px * 0.44), (bx - i * 2, gy - h_px * 0.18)]
            cv.draw_fx.line(pts, fill=(*c1, 225), width=max(2, int(h_px * 0.03)))
            cv.draw_fx.line(pts, fill=(255, 255, 255, 245), width=1)


def _draw_boot(cv: _PixelCanvas, knee, foot, lr, scale_x, ramp):
    cv.poly([
        (knee[0] - scale_x * lr * 0.58, knee[1]),
        (knee[0] + scale_x * lr * 0.58, knee[1]),
        (foot[0] + scale_x * lr * 0.48, foot[1] - lr * 0.10),
        (foot[0] - scale_x * lr * 0.52, foot[1] - lr * 0.10),
    ], ramp)
    # Sharp flat-soled pointed combat boot!
    cv.poly([
        (foot[0] - scale_x * lr * 0.55, foot[1] - lr * 0.35),
        (foot[0] + scale_x * lr * 0.55, foot[1] - lr * 0.35),
        (foot[0] + scale_x * lr * 1.15, foot[1] + lr * 0.08),
        (foot[0] + scale_x * lr * 1.02, foot[1] + lr * 0.22),
        (foot[0] - scale_x * lr * 0.58, foot[1] + lr * 0.22),
    ], ramp, light_bias=0.05)


def _draw_trousers(cv: _PixelCanvas, hip, knee, lr, scale_x, ramp, puffy=False):
    m = 1.38 if puffy else 1.05
    cv.poly([
        (hip[0] - scale_x * lr * 0.72 * m, hip[1]),
        (hip[0] + scale_x * lr * 0.72 * m, hip[1]),
        (knee[0] + scale_x * lr * 0.76 * m, knee[1] + lr * 0.14),
        (knee[0] - scale_x * lr * 0.68 * m, knee[1] + lr * 0.10),
    ], ramp, light_bias=0.04)


def render_character_pose(
    spec: dict,
    w: int,
    h: int,
    pose: str = 'idle',
    frame_idx: int = 0,
    facing: int = 1,
    hx_ratio: float = 0.5,
    hy_ratio: float = 0.90,
) -> Image.Image:
    """Render one completely original anime pixel-art fighter frame."""
    cv = _PixelCanvas(w, h)
    scale_x = 1.0 if facing >= 0 else -1.0
    bp = _BUILD_PARAMS.get(spec['build'], _BUILD_PARAMS['heroic'])
    h_px = max(14.0, min(h * 0.72, w * 0.76))
    if pose == 'down':
        h_px = max(14.0, min(h * 0.78, w * 0.72))
    cx = w * max(0.28, min(0.72, hx_ratio))
    gy = h * max(0.74, min(0.95, hy_ratio))
    phase = (frame_idx % 8) / 8.0
    j = _pose_rig(pose, phase, bp)

    def P(key_or_tuple):
        px, py = j[key_or_tuple] if isinstance(key_or_tuple, str) else key_or_tuple
        return (cx + px * h_px * scale_x, gy + py * h_px)

    pelvis = P('pelvis')
    chest = P('chest')
    head = P('head')
    lr = bp['limb'] * h_px
    sh_w = bp['sh_w'] * h_px
    wa_w = bp['waist_w'] * h_px
    hr = bp['head_r'] * h_px
    shL = (chest[0] + scale_x * sh_w * 0.85, chest[1] - h_px * 0.01)
    shR = (chest[0] - scale_x * sh_w * 0.85, chest[1] - h_px * 0.01)
    hipL = (pelvis[0] + scale_x * wa_w * 0.62, pelvis[1] + h_px * 0.02)
    hipR = (pelvis[0] - scale_x * wa_w * 0.62, pelvis[1] + h_px * 0.02)
    sway = math.sin(phase * math.tau) * h_px * 0.04
    extras = spec['extras']

    # Aura + Ground shadow
    _draw_jagged_aura(cv, spec, cx, gy, h_px, scale_x, phase, j['aura_power'])
    if j['shadow']:
        sw = h_px * 0.28
        cv.draw_aura.ellipse((cx - sw, gy - max(2, h_px * 0.045), cx + sw, gy + max(2, h_px * 0.03)), fill=(0, 0, 0, 105))

    # --- 1. REAR EXTRAS ---
    if 'beetle_wings' in extras:
        cv.poly([chest, (chest[0] - scale_x * h_px * 0.36, chest[1] - h_px * 0.10),
                 (pelvis[0] - scale_x * h_px * 0.42, pelvis[1] + h_px * 0.16), pelvis], _shade_shift(spec['trim'], -1))
    if 'cape' in extras:
        cv.poly([shR, shL,
                 (pelvis[0] - scale_x * sh_w * 1.45 + sway, gy - h_px * 0.12),
                 (pelvis[0] - scale_x * sh_w * 2.25 + sway, gy - h_px * 0.18)],
                _ramp((146, 152, 168), (198, 204, 218), (236, 240, 248), (255, 255, 255)))
    if 'tail' in extras or 'demon_tail' in extras or 'club_tail' in extras:
        t_ramp = spec['hair'] if 'tail' in extras and spec['outfit'] == 'gi_open' else spec['top']
        tx1, ty1 = pelvis[0] - scale_x * h_px * 0.22, pelvis[1] + h_px * 0.06
        tx2, ty2 = pelvis[0] - scale_x * h_px * 0.40, pelvis[1] - h_px * 0.10 + sway
        cv.capsule(pelvis[0], pelvis[1], tx1, ty1, lr * 0.40, lr * 0.30, t_ramp)
        cv.capsule(tx1, ty1, tx2, ty2, lr * 0.30, lr * 0.20, t_ramp)
        if 'club_tail' in extras:
            cv.ellipse(tx2, ty2, lr * 0.56, lr * 0.44, spec['trim'])
    if 'halo' in extras:
        cv.draw_aura.ellipse((head[0] - hr * 0.88, head[1] - hr * 2.30, head[0] + hr * 0.88, head[1] - hr * 1.88),
                             outline=(255, 232, 92, 235), width=max(1, int(hr * 0.22)))
    if 'scarf' in extras:
        cv.poly([(chest[0] - scale_x * sh_w * 0.4, chest[1] - h_px * 0.04),
                 (chest[0] - scale_x * h_px * 0.30 + sway, chest[1] - h_px * 0.02),
                 (chest[0] - scale_x * h_px * 0.38 + sway, chest[1] + h_px * 0.10),
                 (chest[0] - scale_x * sh_w * 0.15, chest[1] + h_px * 0.04)], spec['trim'])

    _draw_hair_layered(cv, spec, head[0], head[1], hr, scale_x, phase, behind=True)

    # --- 2. FAR ARM & FAR LEG ---
    puffy = spec['outfit'] in ('majin_pants', 'metamoran_vest', 'gi_open', 'gi_demon', 'gi_torn', 'potara_gi')
    _draw_trousers(cv, hipL, P('knL'), lr, scale_x, _shade_shift(spec['pants'], -1), puffy=puffy)
    _draw_boot(cv, P('knL'), P('ftL'), lr, scale_x, _shade_shift(spec['boots'], -1))

    arm_back = _shade_shift(spec['top'], -1) if spec['outfit'] in ('trench_coat', 'pride_suit', 'capsule_jacket', 'bio_frieza', 'bio_cooler', 'bio_cell', 'demon_carapace') else _shade_shift(spec['skin'], -1)
    wrist_back = _shade_shift(spec['trim'], -1) if spec['outfit'] in ('gi_open', 'gi_torn', 'gi_demon', 'potara_gi', 'metamoran_vest', 'armor_saiyan', 'armor_steel', 'majin_pants') else arm_back
    cv.capsule(*shL, *P('elL'), lr * 0.56, lr * 0.48, arm_back)
    cv.capsule(*P('elL'), *P('haL'), lr * 0.48, lr * 0.42, wrist_back)
    cv.ellipse(*P('haL'), lr * 0.48, lr * 0.44, _shade_shift(spec['skin'], -1))

    # --- 3. SCULPTED V-TAPERED TORSO, COAT, ARMOR, BELT ---
    if spec['outfit'] == 'trench_coat':
        cv.poly([shR, shL,
                 (pelvis[0] + scale_x * sh_w * 1.15, gy - h_px * 0.14),
                 (pelvis[0] - scale_x * sh_w * 1.35 + sway, gy - h_px * 0.10)], _shade_shift(spec['top'], -1))
    torso_ramp = spec['skin'] if spec['outfit'] in ('gi_torn', 'majin_pants') else spec['top']
    torso_pts = [
        (shR[0], shR[1] - h_px * 0.03),
        (shL[0], shL[1] - h_px * 0.03),
        (hipL[0] + scale_x * wa_w * 0.35, pelvis[1] + h_px * 0.02),
        (hipR[0] - scale_x * wa_w * 0.35, pelvis[1] + h_px * 0.02),
    ]
    cv.poly(torso_pts, torso_ramp, light_bias=0.06)
    # Sculpted pectoral crease line for muscular DBZ anatomy!
    cv.line(chest[0] - scale_x * sh_w * 0.55, chest[1] + h_px * 0.08, chest[0] + scale_x * sh_w * 0.65, chest[1] + h_px * 0.08, torso_ramp[0], width=1)
    if spec['outfit'] == 'metamoran_vest':
        cv.ellipse(shL[0] - scale_x * sh_w * 0.18, shL[1] - h_px * 0.04, sh_w * 0.48, h_px * 0.055, spec['trim'], 0.12)
        cv.ellipse(shR[0] + scale_x * sh_w * 0.18, shR[1] - h_px * 0.04, sh_w * 0.48, h_px * 0.055, spec['trim'], 0.12)
        cv.poly([(chest[0] - scale_x * sh_w * 0.20, chest[1] - h_px * 0.03),
                 (chest[0] + scale_x * sh_w * 0.36, chest[1] - h_px * 0.03),
                 (pelvis[0] + scale_x * wa_w * 0.18, pelvis[1] - h_px * 0.02),
                 (pelvis[0] - scale_x * wa_w * 0.12, pelvis[1] - h_px * 0.02)], spec['skin'], 0.10)
    elif spec['outfit'] in ('armor_saiyan', 'armor_steel', 'bio_cooler', 'demon_carapace'):
        cv.poly([(shR[0] - scale_x * sh_w * 0.2, shR[1] - h_px * 0.04), (shR[0] + scale_x * sh_w * 0.35, shR[1] - h_px * 0.06), (shR[0] + scale_x * sh_w * 0.28, shR[1] + h_px * 0.05), (shR[0] - scale_x * sh_w * 0.22, shR[1] + h_px * 0.04)], spec['trim'], 0.18)
        cv.poly([(shL[0] - scale_x * sh_w * 0.35, shL[1] - h_px * 0.06), (shL[0] + scale_x * sh_w * 0.2, shL[1] - h_px * 0.04), (shL[0] + scale_x * sh_w * 0.22, shL[1] + h_px * 0.04), (shL[0] - scale_x * sh_w * 0.28, shL[1] + h_px * 0.05)], spec['trim'], 0.18)
    elif spec['outfit'] == 'gi_open' and 'fur_torso' in extras:
        cv.poly([(chest[0] - scale_x * sh_w * 0.20, chest[1] - h_px * 0.03),
                 (chest[0] + scale_x * sh_w * 0.38, chest[1] - h_px * 0.03),
                 (pelvis[0] + scale_x * wa_w * 0.18, pelvis[1] - h_px * 0.02),
                 (pelvis[0] - scale_x * wa_w * 0.10, pelvis[1] - h_px * 0.02)], spec['skin'], 0.10)
    elif spec['outfit'] in ('gi_open', 'gi_demon', 'potara_gi'):
        cv.poly([(chest[0] - scale_x * sh_w * 0.30, chest[1] - h_px * 0.04),
                 (chest[0] + scale_x * sh_w * 0.44, chest[1] - h_px * 0.04),
                 (chest[0] + scale_x * sh_w * 0.08, chest[1] + h_px * 0.11)], spec['trim'], 0.12)
    if 'collar_shackles' in extras:
        cv.capsule(shR[0], shR[1] - h_px * 0.06, shL[0], shL[1] - h_px * 0.06, lr * 0.26, lr * 0.26, spec['trim'], 0.18)
    if 'chest_gems' in extras:
        cv.ellipse(chest[0] + scale_x * sh_w * 0.15, chest[1] + h_px * 0.04, sh_w * 0.34, h_px * 0.045, spec['trim'], 0.2)
    if 'chest_core' in extras:
        cv.ellipse(chest[0] + scale_x * sh_w * 0.18, chest[1] + h_px * 0.03, sh_w * 0.32, h_px * 0.045, spec['skin'], 0.3)

    # Belt / sash with fluttering tail!
    cv.capsule(hipR[0] - scale_x * wa_w * 0.45, pelvis[1], hipL[0] + scale_x * wa_w * 0.45, pelvis[1], lr * 0.38, lr * 0.38, spec['belt'], 0.10)
    if spec['outfit'] == 'majin_pants':
        cv.ellipse(pelvis[0] + scale_x * wa_w * 0.18, pelvis[1], lr * 0.38, lr * 0.32, _solid_ramp(spec['outline']))
    elif spec['outfit'] in ('metamoran_vest', 'gi_open', 'potara_gi', 'gi_demon', 'gi_torn'):
        cv.poly([(pelvis[0] + scale_x * wa_w * 0.20, pelvis[1]),
                 (pelvis[0] + scale_x * wa_w * 0.55 + sway, pelvis[1] + h_px * 0.14),
                 (pelvis[0] + scale_x * wa_w * 0.28 + sway, pelvis[1] + h_px * 0.17)], spec['belt'])

    # --- 4. NEAR LEG & BOOT ---
    _draw_trousers(cv, hipR, P('knR'), lr, scale_x, spec['pants'], puffy=puffy)
    _draw_boot(cv, P('knR'), P('ftR'), lr, scale_x, spec['boots'])

    # --- 5. NECK, ANIME HEAD & LAYERED HAIR ---
    cv.capsule(chest[0], chest[1] - h_px * 0.02, head[0], head[1] + hr * 0.5, hr * 0.48, hr * 0.44, _shade_shift(spec['skin'], -1))
    _draw_anime_head(cv, spec, head[0], head[1], hr, scale_x)
    _draw_hair_layered(cv, spec, head[0], head[1], hr, scale_x, phase, behind=False)

    # --- 6. NEAR ARM, GAUNTLET, FIST & WEAPONS ---
    arm_front = spec['top'] if spec['outfit'] in ('trench_coat', 'pride_suit', 'capsule_jacket', 'bio_frieza', 'bio_cooler', 'bio_cell', 'demon_carapace') else spec['skin']
    wrist_front = spec['trim'] if spec['outfit'] in ('gi_open', 'gi_torn', 'gi_demon', 'potara_gi', 'metamoran_vest', 'armor_saiyan', 'armor_steel', 'majin_pants') else arm_front
    cv.capsule(*shR, *P('elR'), lr * 0.60, lr * 0.50, arm_front, 0.06)
    cv.capsule(*P('elR'), *P('haR'), lr * 0.50, lr * 0.44, wrist_front, 0.08)
    cv.ellipse(*P('haR'), lr * 0.50, lr * 0.46, spec['skin'], 0.12)

    ha = P('haR') if pose in ('slash', 'victory') else P('haL')
    wang = j['weapon_ang']
    if 'energy_sword' in extras and pose in ('slash', 'heavy', 'ultimate', 'punch2', 'victory'):
        tip = (ha[0] + scale_x * math.cos(wang) * h_px * 0.50, ha[1] + math.sin(wang) * h_px * 0.50)
        cv.draw_fx.line([ha, tip], fill=(*spec['aura1'], 235), width=max(2, int(h_px * 0.068)))
        cv.draw_fx.line([ha, tip], fill=(255, 255, 255, 250), width=max(1, int(h_px * 0.026)))
    elif 'spirit_sword' in extras or 'dimension_sword' in extras:
        hilt_end = (ha[0] + scale_x * math.cos(wang) * h_px * 0.52, ha[1] + math.sin(wang) * h_px * 0.52)
        bcol = spec['aura1'] if 'spirit_sword' in extras else (188, 224, 255)
        cv.draw_fx.line([ha, hilt_end], fill=(*bcol, 235), width=max(2, int(h_px * 0.056)))
        cv.draw_fx.line([ha, hilt_end], fill=(255, 255, 255, 250), width=max(1, int(h_px * 0.022)))
    elif 'energy_scythe' in extras and pose in ('slash', 'heavy', 'ultimate', 'intro', 'victory', 'idle'):
        p1 = (ha[0] + scale_x * h_px * 0.36, ha[1] - h_px * 0.28)
        cv.draw_fx.line([ha, p1], fill=(*spec['aura1'], 235), width=max(2, int(h_px * 0.038)))
        cv.draw_fx.polygon([p1, (p1[0] - scale_x * h_px * 0.26, p1[1] - h_px * 0.14), (p1[0] - scale_x * h_px * 0.04, p1[1] + h_px * 0.09)], fill=(*spec['aura1'], 230))
        cv.draw_fx.line([p1, (p1[0] - scale_x * h_px * 0.26, p1[1] - h_px * 0.14)], fill=(255, 255, 255, 245), width=1)

    _draw_combat_fx(cv, spec, cx, gy, h_px, scale_x, pose, j)
    return cv.finish(spec['outline'], spec['rim'], rim_strength=0.30)


def _draw_pixel_text(draw: ImageDraw.ImageDraw, text: str, x: int, y: int, scale: int, fill, shadow=None):
    cx = x
    for ch in text.upper():
        glyph = _FONT_5X5.get(ch, _FONT_5X5[' '])
        gw = len(glyph[0])
        for gy, row in enumerate(glyph):
            for gx, bit in enumerate(row):
                if bit == '1':
                    rx = cx + gx * scale
                    ry = y + gy * scale
                    if shadow:
                        draw.rectangle((rx + scale, ry + scale, rx + scale * 2 - 1, ry + scale * 2 - 1), fill=shadow)
                    draw.rectangle((rx, ry, rx + scale - 1, ry + scale - 1), fill=fill)
        cx += (gw + 1) * scale


def render_character_portrait(spec: dict, size=(40, 56)) -> Image.Image:
    """Crisp fighting-game bust portrait filling the full 40x56 slot (zero floating bobbleheads!)."""
    w, h = size
    cv = _PixelCanvas(w, h)
    c1, c2 = spec['aura1'], spec['aura2']
    bg = Image.new('RGBA', (w, h), (10, 14, 24, 255))
    bd = ImageDraw.Draw(bg)
    for yy in range(h):
        t = yy / max(1, h - 1)
        col = _mix((10, 14, 26), _mix(c2, (12, 10, 22), 0.45), t)
        bd.line([(0, yy), (w, yy)], fill=(*col, 255))
    # Dynamic diagonal energy streaks behind fighter
    for i in range(-1, 4):
        bd.line([(i * 10, h), (i * 10 + 18, 0)], fill=(*c1, 48), width=2)
    bd.ellipse((2, 8, w - 2, h + 10), fill=(*c1, 62))

    cx = w * 0.50
    head_y = h * 0.48
    hr = w * 0.255
    extras = spec['extras']

    if 'halo' in extras:
        cv.draw_aura.ellipse((cx - hr * 0.92, head_y - hr * 2.05, cx + hr * 0.92, head_y - hr * 1.62), outline=(255, 232, 92, 240), width=2)
    if 'cape' in extras:
        cv.poly([(1, h * 0.64), (w - 2, h * 0.64), (w - 1, h), (0, h)],
                _ramp((146, 152, 168), (198, 204, 218), (236, 240, 248), (255, 255, 255)))
    if 'beetle_wings' in extras:
        cv.poly([(0, h * 0.58), (w - 1, h * 0.58), (w - 1, h), (0, h)], _shade_shift(spec['trim'], -1))

    _draw_hair_layered(cv, spec, cx, head_y, hr, 1.0, 0.0, behind=True)

    # Full-width heroic shoulders + chest connected solidly to neck!
    torso_ramp = spec['skin'] if spec['outfit'] in ('gi_torn', 'majin_pants') else spec['top']
    cv.poly([(1, h), (3, h * 0.72), (w * 0.28, h * 0.66), (w * 0.72, h * 0.66), (w - 4, h * 0.72), (w - 2, h)], torso_ramp, 0.08)
    if spec['outfit'] in ('metamoran_vest', 'armor_saiyan', 'armor_steel', 'bio_cooler', 'demon_carapace'):
        cv.poly([(2, h * 0.68), (w * 0.34, h * 0.63), (w * 0.38, h * 0.78), (2, h * 0.80)], spec['trim'], 0.16)
        cv.poly([(w - 3, h * 0.68), (w * 0.66, h * 0.63), (w * 0.62, h * 0.78), (w - 3, h * 0.80)], spec['trim'], 0.16)
    elif spec['outfit'] == 'metamoran_vest' or (spec['outfit'] == 'gi_open' and 'fur_torso' in extras):
        cv.poly([(w * 0.32, h * 0.66), (w * 0.68, h * 0.66), (w * 0.58, h), (w * 0.42, h)], spec['skin'], 0.12)
    if spec['outfit'] == 'metamoran_vest':
        cv.poly([(w * 0.34, h * 0.66), (w * 0.66, h * 0.66), (w * 0.56, h), (w * 0.44, h)], spec['skin'], 0.12)
    elif spec['outfit'] in ('gi_open', 'gi_demon', 'potara_gi'):
        cv.poly([(w * 0.32, h * 0.65), (w * 0.68, h * 0.65), (w * 0.50, h * 0.90)], spec['trim'], 0.12)
    if 'scarf' in extras:
        cv.poly([(w * 0.14, h * 0.62), (w * 0.86, h * 0.62), (w * 0.80, h * 0.76), (w * 0.20, h * 0.76)], spec['trim'], 0.14)
    if 'chest_gems' in extras or 'chest_core' in extras:
        cv.ellipse(cx, h * 0.87, w * 0.16, h * 0.08, spec['skin'] if 'chest_core' in extras else spec['trim'], 0.25)
    # Muscular pectoral curve arcs (not a flat line!)
    cv.line(w * 0.16, h * 0.85, w * 0.42, h * 0.89, torso_ramp[0], width=1)
    cv.line(w * 0.84, h * 0.85, w * 0.58, h * 0.89, torso_ramp[0], width=1)
    cv.line(w * 0.50, h * 0.88, w * 0.50, h * 0.96, torso_ramp[0], width=1)
    # Strong connected neck + clavicles!
    cv.poly([(cx - hr * 0.44, head_y + hr * 0.55), (cx + hr * 0.44, head_y + hr * 0.55),
             (cx + hr * 0.60, h * 0.72), (cx - hr * 0.60, h * 0.72)], _shade_shift(spec['skin'], -1))
    # Front-facing sharp anime jaw & face!
    face_pts = [
        (cx - hr * 0.84, head_y - hr * 0.52),
        (cx + hr * 0.84, head_y - hr * 0.52),
        (cx + hr * 0.82, head_y + hr * 0.20),
        (cx + hr * 0.52, head_y + hr * 0.74),
        (cx, head_y + hr * 0.98),
        (cx - hr * 0.52, head_y + hr * 0.74),
        (cx - hr * 0.82, head_y + hr * 0.20),
    ]
    cv.poly(face_pts, spec['skin'], 0.12)
    ey = int(round(head_y + hr * 0.10))
    if 'mask_visor' in extras:
        cv.poly([(cx - hr * 0.82, ey - hr * 0.34), (cx + hr * 0.82, ey - hr * 0.34),
                 (cx + hr * 0.74, ey + hr * 0.32), (cx - hr * 0.74, ey + hr * 0.32)],
                _ramp((12, 12, 18), (24, 24, 34), (42, 42, 58), (74, 76, 98)))
        cv.line(cx - hr * 0.56, ey - 1, cx - hr * 0.14, ey + 1, spec['eyes'], width=2)
        cv.line(cx + hr * 0.14, ey + 1, cx + hr * 0.56, ey - 1, spec['eyes'], width=2)
    else:
        for side in (-1, 1):
            ex = int(round(cx + side * hr * 0.36))
            for yy in range(ey - 1, ey + 2):
                for xx in range(ex - 2, ex + 3):
                    cv.put(xx, yy, (255, 255, 255))
            cv.put(ex, ey, spec['eyes'])
            # Fierce angled Dragon Ball scowl: inner brow SLOPES DOWN toward nose (\ /)!!
            cv.line(ex - side * 2, ey - 2, ex + side * 2, ey - 4, spec['outline'], width=1)
        # Nose tick + confident battle smirk
        cv.put(int(cx), ey + 4, spec['skin'][0])
        cv.line(cx - 3, ey + 7, cx + 4, ey + 6, spec['outline'], width=1)
    if 'scar' in extras:
        cv.line(cx + 2, ey + 3, cx + 7, ey + 6, (176, 56, 56), width=1)
    if 'bandana' in extras:
        cv.capsule(cx - hr * 0.90, head_y - hr * 0.36, cx + hr * 0.90, head_y - hr * 0.36, hr * 0.22, hr * 0.22, spec['trim'])
    if 'potara' in extras:
        cv.ellipse(cx - hr * 0.88, head_y + hr * 0.28, 2.0, 2.0, _ramp((164, 112, 16), (242, 200, 48), (255, 240, 148), (255, 255, 220)))
    _draw_hair_layered(cv, spec, cx, head_y, hr, 1.0, 0.0, behind=False)
    # Re-draw fierce glowing yellow eyes OVER Janemba's low helm edge so they pop menacingly!
    if spec['hair_style'] == 'janemba_demon':
        for side in (-1, 1):
            ex = int(round(cx + side * hr * 0.36))
            cv.line(ex - side * 2, ey, ex + side * 2, ey - 1, spec['eyes'], width=2)

    fg = cv.finish(spec['outline'], spec['rim'], rim_strength=0.32)
    out = Image.alpha_composite(bg, fg)
    corner = (*spec['corner'], 235)
    for px, py in (
        (0, 0), (1, 0), (0, 1),
        (w - 1, 0), (w - 2, 0), (w - 1, 1),
        (0, h - 1), (1, h - 1), (0, h - 2),
        (w - 1, h - 1), (w - 2, h - 1), (w - 1, h - 2),
    ):
        out.putpixel((px, py), corner)
    for x in range(2, w - 2):
        out.putpixel((x, 0), (*spec['corner'], 170 if x % 2 == 0 else 100))
        out.putpixel((x, h - 1), (*spec['corner'], 200))
    return out


def render_cutin_card(spec: dict, size=(256, 144)) -> Image.Image:
    """Crisp 16:9 anime dramatic cut-in card w/ zoomed-in bust (zero 2048x2048 OOM!)."""
    w, h = size
    c1, c2 = spec['aura1'], spec['aura2']
    out = Image.new('RGBA', (w, h), (10, 10, 20, 255))
    d = ImageDraw.Draw(out)
    for yy in range(h):
        t = yy / max(1, h - 1)
        col = _mix((10, 12, 24), _mix(c2, (12, 10, 22), 0.45), t)
        d.line([(0, yy), (w, yy)], fill=(*col, 255))
    # Manga horizontal speed lines!
    for i in range(0, h, 5):
        lw = 1 if i % 10 else 2
        d.line([(0, i), (w, i)], fill=(*c1, 56 if i % 10 else 92), width=lw)
    # Huge zoomed-in hero bust on right with clean transparent edge blend (no dark box seam!)
    bust = render_character_portrait(spec, (40, 56)).resize((96, 134), Image.NEAREST)
    # Strip the opaque rectangle background edge pixels by drawing subtle gradient frame
    bd = ImageDraw.Draw(out)
    bd.rectangle((w - 114, 5, w - 12, 139), outline=(*spec['corner'], 210), width=2)
    out.alpha_composite(bust, (w - 111, 5))
    d.rectangle((0, 0, w - 1, 5), fill=(*spec['corner'], 245))
    d.rectangle((0, h - 5, w - 1, h - 1), fill=(*spec['corner'], 245))
    _draw_pixel_text(d, spec['label'][:12], 14, 42, scale=2, fill=(255, 255, 255, 255), shadow=(*spec['outline'], 255))
    _draw_pixel_text(d, 'MADE AND PORTED', 14, 86, scale=1, fill=(*c1, 245))
    _draw_pixel_text(d, 'BY NDX', 14, 96, scale=1, fill=(255, 255, 255, 240))
    return out


def render_preview_poses(spec: dict, out_dir: Path):
    out_dir.mkdir(parents=True, exist_ok=True)
    render_character_pose(spec, 128, 128, pose='idle', frame_idx=0, facing=1).save(out_dir / '0.png', optimize=False, compress_level=4)
    render_character_pose(spec, 128, 128, pose='idle', frame_idx=4, facing=1).save(out_dir / '1.png', optimize=False, compress_level=4)
    render_character_pose(spec, 128, 128, pose='slash', frame_idx=2, facing=1).save(out_dir / 'attack.png', optimize=False, compress_level=4)
    render_character_pose(spec, 128, 128, pose='ultimate', frame_idx=0, facing=1).save(out_dir / 'power.png', optimize=False, compress_level=4)
    render_cutin_card(spec).save(out_dir / 'cutin.png', optimize=False, compress_level=4)


def bake_mod_sheet(
    sheet_size: tuple[int, int],
    spec: dict,
    frames_meta: list[dict] | None = None,
    orig_sheet: Image.Image | None = None,
) -> Image.Image:
    """Create a 100% original pixel-art sprite sheet aligned to exact data.js frame rects."""
    w, h = sheet_size
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    if frames_meta:
        seen = set()
        for f in frames_meta:
            fx = int(f['x'])
            fy = int(f['y'])
            fw = int(f['w'])
            fh = int(f['h'])
            if fw < 4 or fh < 4 or fx >= w or fy >= h:
                continue
            key = (fx, fy, fw, fh)
            if key in seen:
                continue
            seen.add(key)
            cw = min(fw, w - fx)
            ch = min(fh, h - fy)
            if cw < 4 or ch < 4:
                continue
            hx = float(f.get('hx', 0.5))
            hy = float(f.get('hy', 0.90))
            if not (0.15 <= hx <= 0.85):
                hx = 0.5
            if not (0.50 <= hy <= 0.98):
                hy = 0.90
            pose = infer_pose(str(f.get('anim', '')))
            frame_idx = int(f.get('frame_idx', 0))
            sprite = render_character_pose(spec, cw, ch, pose=pose, frame_idx=frame_idx, facing=1, hx_ratio=hx, hy_ratio=hy)
            out.paste(sprite, (fx, fy))
    else:
        sprite = render_character_pose(spec, w, h, pose='idle', frame_idx=0, facing=1)
        out.paste(sprite, (0, 0))
    return out
