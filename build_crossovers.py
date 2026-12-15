#!/usr/bin/env python3
"""Process raw green-screen pixel-art sprites in assets/crossovers/src/ into clean, crisp,
chroma-keyed transparent RGBA assets inside assets/crossovers/<id>/ + manifest.json.

Produces:
  - assets/crossovers/<id>/portrait-0.png  (40x56 exact Z Legends 3 t240/t247 size)
  - assets/crossovers/<id>/portrait-1..3.png (40x56 4-zone modded crossover forms!)
  - assets/crossovers/<id>/preview.png     (128x176 crisp t236 Character Select preview)
  - assets/crossovers/<id>/idle.png        (128x128 full-body battle sprite when src/<id>-idle.png exists)
  - assets/crossovers/manifest.json        (exact roster, hostFighterId, selectPos, forms & move labels)
"""
from __future__ import annotations

import json
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import fan_sprites

CROSSOVERS = [
    {
        'id': 'naruto',
        'name': 'Naruto',
        'fullName': 'Naruto Uzumaki',
        'series': 'Naruto Shippuden',
        'hostFighterId': 17,  # Goku Base (t71) — Kamehameha/Spirit Bomb -> Rasengan/Rasenshuriken!
        'hostType': 't71',
        'baseHair': 'gold',
        'selectPos': [246, 418],
        'archetype': 'Rasengan Ninja',
        'forms': [
            ('Sage Mode Naruto', 'Giant Rasenshuriken', 'inferno-orange', 1.32, 1.18, 1.44, 1.66, [255, 168, 52], [118, 224, 255], '#ffa834', 'sparks', ['Rasengan', 'Shadow Clone Barrage', 'Giant Rasenshuriken']),
            ('Six Paths Kurama', 'Tailed Beast Rasenshuriken', 'ssj3-gold', 1.40, 1.20, 1.50, 1.72, [255, 226, 72], [255, 128, 36], '#ffe248', 'halo', ['Kurama Claw', 'Bijuu Bomb', 'Six Paths Rasenshuriken']),
            ('Baryon Mode Naruto', 'Nuclear Baryon Finale', 'ssj4-crimson', 1.46, 1.22, 1.56, 1.80, [255, 76, 48], [255, 206, 62], '#ff4c30', 'lightning', ['Baryon Blitz', 'Lifespan Drain', 'Nuclear Baryon Nova']),
        ],
    },
    {
        'id': 'genos',
        'name': 'Genos',
        'fullName': 'Genos (Demon Cyborg)',
        'series': 'One-Punch Man',
        'hostFighterId': 31,  # Android 17 (t85) — Barriers & Blasts -> Incinerate Cannons!
        'hostType': 't85',
        'baseHair': 'gold',
        'selectPos': [316, 418],
        'archetype': 'Demon Cyborg',
        'forms': [
            ('Arms Mode Genos', 'Max Incinerate Cannon', 'inferno-orange', 1.36, 1.18, 1.46, 1.68, [255, 148, 42], [255, 226, 92], '#ff942a', 'lightning', ['Machine Gun Blow', 'Incinerate Beam', 'Max Incinerate Cannon']),
            ('Thunder Drill Genos', 'Jet Drive Arrow EX', 'neon-cyber', 1.40, 1.20, 1.48, 1.70, [88, 240, 255], [255, 198, 72], '#58f0ff', 'lightning', ['Rocket Stomp', 'Lightning Core', 'Jet Drive Arrow EX']),
            ('10-Sec Blue Dragon', 'True Spiral Incinerate', 'cosmic-blue', 1.46, 1.22, 1.58, 1.82, [96, 226, 255], [255, 244, 148], '#60e2ff', 'sparks', ['Blue Dragon Surge', 'Spiral Overload', 'True Spiral Incinerate']),
        ],
    },
    {
        'id': 'saitama',
        'name': 'Saitama',
        'fullName': 'Saitama (Caped Baldy)',
        'series': 'One-Punch Man',
        'hostFighterId': 22,  # Jiren (t76) — Heavy Uppercut / Shockwaves / Counters -> Serious Punch!
        'hostType': 't76',
        'baseHair': 'bald',
        'selectPos': [386, 418],
        'archetype': 'One Punch Hero',
        'forms': [
            ('Serious Series', 'Serious Punch', 'inferno-orange', 1.40, 1.20, 1.58, 1.82, [255, 224, 92], [255, 86, 52], '#ffe05c', 'sparks', ['Consecutive Punches', 'Serious Side Hops', 'Serious Punch']),
            ('Zero Limiter', 'Serious Table Flip', 'golden-divine', 1.44, 1.22, 1.62, 1.88, [255, 240, 128], [255, 142, 42], '#fff080', 'lightning', ['Normal Strike', 'Killer Table Flip', 'Death Counter Punch']),
            ('Cosmic Saitama', 'Serious Sneeze Nova', 'omni-ui', 1.50, 1.24, 1.70, 1.98, [255, 252, 232], [116, 228, 255], '#fffce8', 'halo', ['Omni-Dir Serious', 'Starlight Leap', 'Serious Nova Punch']),
        ],
    },
    {
        'id': 'ichigo',
        'name': 'Ichigo',
        'fullName': 'Ichigo Kurosaki',
        'series': 'Bleach',
        'hostFighterId': 20,  # Future Trunks (t74) — Sword & Beams -> Getsuga Tensho!
        'hostType': 't74',
        'baseHair': 'gold',
        'selectPos': [698, 418],
        'archetype': 'Bankai Blade',
        'forms': [
            ('Bankai Tensa', 'Black Getsuga Tensho', 'black-obsidian', 1.40, 1.20, 1.48, 1.70, [242, 56, 72], [186, 58, 255], '#f23848', 'lightning', ['Flash Step Cut', 'Getsuga Tensho', 'Black Getsuga']),
            ('Hollow Vizard', 'Gran Rey Cero', 'void-crimson', 1.42, 1.20, 1.52, 1.74, [255, 62, 92], [255, 238, 242], '#ff3e5c', 'sparks', ['Hollow Slash', 'Vizard Cero', 'Gran Rey Cero']),
            ('Mugetsu Final', 'Final Getsuga Tensho', 'shadow-ui', 1.48, 1.22, 1.60, 1.84, [156, 178, 255], [40, 44, 78], '#9cb2ff', 'halo', ['Abyssal Cleave', 'Silent Edge', 'Mugetsu Final']),
        ],
    },
    {
        'id': 'sasuke',
        'name': 'Sasuke',
        'fullName': 'Sasuke Uchiha',
        'series': 'Naruto Shippuden',
        'hostFighterId': 19,  # Goku Black Rosé (t73) — Scythe/Sword & Purple Beams -> Chidori / Susanoo!
        'hostType': 't73',
        'baseHair': 'black',
        'selectPos': [768, 418],
        'archetype': 'Sharingan Blade',
        'forms': [
            ('Curse Mark Sasuke', 'Chidori Lament', 'hakai-dark', 1.38, 1.18, 1.46, 1.68, [186, 92, 255], [96, 212, 255], '#ba5cff', 'lightning', ['Chidori Spear', 'Amaterasu Flame', 'Chidori Lament']),
            ('Rinnegan Shadow', 'Amenotejikara Kirin', 'cosmic-blue', 1.42, 1.20, 1.50, 1.74, [96, 204, 255], [198, 92, 255], '#60ccff', 'lightning', ['Swap Strike', 'Planetary Devastation', 'Lightning Kirin']),
            ('Indra Susanoo', 'Indra Arrow', 'ue-purple', 1.46, 1.22, 1.58, 1.82, [218, 92, 255], [255, 224, 96], '#da5cff', 'halo', ['Susanoo Slash', 'Kagutsuchi Surge', 'Indra Arrow']),
        ],
    },
    {
        'id': 'gojo',
        'name': 'Gojo',
        'fullName': 'Satoru Gojo',
        'series': 'Jujutsu Kaisen',
        'hostFighterId': 1,  # Goku UI (t55) — Auto-Dodge / Teleports -> Infinity / Hollow Purple!
        'hostType': 't55',
        'baseHair': 'silver',
        'selectPos': [838, 418],
        'archetype': 'Limitless God',
        'forms': [
            ('Limitless Gojo', 'Lapse: Blue Max', 'cosmic-blue', 1.42, 1.20, 1.48, 1.70, [96, 224, 255], [238, 248, 255], '#60e0ff', 'sparks', ['Infinity Warp', 'Cursed Lapse Blue', 'Maximum Output Blue']),
            ('Six Eyes Awakened', 'Reversal: Red', 'rose-crimson', 1.44, 1.22, 1.52, 1.76, [255, 76, 98], [108, 226, 255], '#ff4c62', 'lightning', ['Warp Counter', 'Reversal Red', 'Domain Overload']),
            ('Hollow Purple Max', '200% Hollow Purple', 'ue-purple', 1.48, 1.24, 1.62, 1.88, [206, 92, 255], [104, 226, 255], '#ce5cff', 'halo', ['Blue + Red Merge', 'Unlimited Void', '200% Hollow Purple']),
        ],
    },
]


def chroma_key_green(im: Image.Image) -> Image.Image:
    """Remove solid neon #00FF00 chroma background cleanly with edge despill."""
    rgba = im.convert('RGBA')
    px = rgba.load()
    w, h = rgba.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            # Clear bright green background pixels cleanly
            if g >= 145 and g > r * 1.42 and g > b * 1.42:
                px[x, y] = (0, 0, 0, 0)
            elif g >= 100 and (g - max(r, b)) >= 48:
                px[x, y] = (0, 0, 0, 0)
            elif g > max(r, b) + 18:
                # Subtle despill on anti-aliased border edges
                ng = max(r, b)
                px[x, y] = (r, ng, b, a)
    bbox = rgba.getbbox()
    return rgba.crop(bbox) if bbox else rgba


def fit_on_canvas(sprite: Image.Image, target_w: int, target_h: int, align: str = 'bottom', pad: int = 2) -> Image.Image:
    sw, sh = sprite.size
    avail_w = max(1, target_w - pad * 2)
    avail_h = max(1, target_h - pad * 2)
    scale = min(avail_w / max(1, sw), avail_h / max(1, sh))
    nw = max(1, int(round(sw * scale)))
    nh = max(1, int(round(sh * scale)))
    resized = sprite.resize((nw, nh), Image.NEAREST)
    canvas = Image.new('RGBA', (target_w, target_h), (0, 0, 0, 0))
    ox = (target_w - nw) // 2
    oy = (target_h - nh - pad) if align == 'bottom' else (target_h - nh) // 2
    canvas.paste(resized, (ox, oy), resized)
    return canvas


def fit_cover_bust(sprite: Image.Image, target_w: int, target_h: int, x_bias: float = 0.5) -> Image.Image:
    """Fit portrait bust cleanly inside 40x56 with configurable horizontal face bias."""
    sw, sh = sprite.size
    scale = max(target_w / max(1, sw), target_h / max(1, sh))
    nw = max(target_w, int(round(sw * scale)))
    nh = max(target_h, int(round(sh * scale)))
    resized = sprite.resize((nw, nh), Image.NEAREST)
    ox = max(0, min(nw - target_w, int(round((nw - target_w) * x_bias))))
    oy = max(0, min(nh - target_h, int(round((nh - target_h) * 0.18))))
    return resized.crop((ox, oy, ox + target_w, oy + target_h))


def add_portrait_frame(bust: Image.Image, border_rgb: tuple[int, int, int]) -> Image.Image:
    w, h = bust.size
    out = Image.new('RGBA', (w, h), (10, 14, 24, 235))
    out = Image.alpha_composite(out, bust)
    op = out.load()
    for x in range(w):
        op[x, 0] = (*border_rgb, 255)
        op[x, h - 1] = (*border_rgb, 255)
    for y in range(h):
        op[0, y] = (*border_rgb, 255)
        op[w - 1, y] = (*border_rgb, 255)
    return out


def build_all() -> dict:
    src_dir = ROOT / 'assets' / 'crossovers' / 'src'
    out_root = ROOT / 'assets' / 'crossovers'
    out_root.mkdir(parents=True, exist_ok=True)
    manifest_fighters = []

    for cf in CROSSOVERS:
        cid = cf['id']
        port_src = src_dir / f'{cid}-portrait.png'
        idle_src = src_dir / f'{cid}-idle.png'
        fdir = out_root / cid
        fdir.mkdir(parents=True, exist_ok=True)

        if not port_src.is_file():
            raise FileNotFoundError(f'Missing portrait source: {port_src}')

        with Image.open(port_src) as raw_p:
            keyed_p = chroma_key_green(raw_p)
        # Keep portrait-0 crisp at exact Z Legends 3 40x56 portrait dimensions
        bust_40 = fit_cover_bust(keyed_p, 40, 56, x_bias=0.72 if cid == 'saitama' else 0.5)
        base_portrait = add_portrait_frame(bust_40, (110, 224, 255))
        base_portrait.save(fdir / 'portrait-0.png', optimize=True)

        # High-detail t236 preview (use full-body idle when available, else crisp bust!)
        has_idle = idle_src.is_file()
        if has_idle:
            with Image.open(idle_src) as raw_i:
                keyed_i = chroma_key_green(raw_i)
            idle_128 = fit_on_canvas(keyed_i, 128, 128, align='bottom', pad=4)
            idle_128.save(fdir / 'idle.png', optimize=True)
            preview_img = fit_on_canvas(keyed_i, 144, 168, align='bottom', pad=4)
            preview_img.save(fdir / 'preview.png', optimize=True)
        else:
            preview_img = fit_on_canvas(keyed_p, 144, 168, align='bottom', pad=2)
            preview_img.save(fdir / 'preview.png', optimize=True)

        forms_out = []
        for idx, ft in enumerate(cf['forms'], start=1):
            fname, ult_name, pmode, spd, jmp, bdmg, umult, a1, a2, accent, fx, move_labels = ft
            form_dict = {
                'id': f'xo-{cid}-m{idx}',
                'crossoverId': cid,
                'fighterId': cf['hostFighterId'],
                'formIdx': idx,
                'name': fname,
                'ultName': ult_name,
                'paletteMode': pmode,
                'speed': spd,
                'jump': jmp,
                'beamDmg': bdmg,
                'ultMult': umult,
                'aura1': list(a1),
                'aura2': list(a2),
                'accent': accent,
                'fx': fx,
                'moveLabels': list(move_labels),
            }
            mod_p = fan_sprites.build_form_portrait_from_tile(bust_40, form_dict, base_hair=cf['baseHair'])
            mod_p.save(fdir / f'portrait-{idx}.png', optimize=True)
            forms_out.append(form_dict)

        manifest_fighters.append({
            'id': cid,
            'name': cf['name'],
            'fullName': cf['fullName'],
            'series': cf['series'],
            'hostFighterId': cf['hostFighterId'],
            'hostType': cf['hostType'],
            'baseHair': cf['baseHair'],
            'selectPos': cf['selectPos'],
            'archetype': cf['archetype'],
            'hasIdle': has_idle,
            'portrait': f'assets/crossovers/{cid}/portrait-0.png',
            'preview': f'assets/crossovers/{cid}/preview.png',
            'idle': f'assets/crossovers/{cid}/idle.png' if has_idle else f'assets/crossovers/{cid}/preview.png',
            'forms': forms_out,
        })
        print(f'Processed crossover {cid}: has_idle={has_idle}, portraits=4, preview=ok', flush=True)

    manifest = {
        'version': 1,
        'count': len(manifest_fighters),
        'fighters': manifest_fighters,
    }
    (out_root / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    return manifest


if __name__ == '__main__':
    build_all()
