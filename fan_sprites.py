"""Create optional purple fan costumes and Gogito fusion sheets from fusion sprites."""
from pathlib import Path
from PIL import Image, ImageChops

PREFIXES = ('gogetassjblue_', 'vegettossjblue_')


def tint_purple(image):
    """Recolor saturated cyan/blue pixels only; preserve alpha and geometry."""
    rgba = image.convert('RGBA')
    r, g, b, alpha = rgba.split()
    h, s, v = Image.merge('RGB', (r, g, b)).convert('HSV').split()
    # Blue/cyan hue, excluding desaturated highlights, with a purple/magenta ramp.
    hue_mask = h.point(lambda x: 255 if 115 <= x <= 175 else 0)
    sat_mask = s.point(lambda x: 255 if x >= 70 else 0)
    mask = ImageChops.multiply(hue_mask, sat_mask)
    purple_hue = h.point(lambda x: max(0, min(255, int(188 + (x - 115) * 0.30))))
    h.paste(purple_hue, (0, 0), mask)
    recolored = Image.merge('HSV', (h, s, v)).convert('RGB')
    result = Image.composite(recolored, Image.merge('RGB', (r, g, b)), mask).convert('RGBA')
    result.putalpha(alpha)
    return result


def tint_gogito(image):
    """Recolor fusion fighter sheets to Gogito's cosmic cyan-gold-violet palette."""
    rgba = image.convert('RGBA')
    r, g, b, alpha = rgba.split()
    rgb = Image.merge('RGB', (r, g, b))
    h, s, v = rgb.convert('HSV').split()
    # 1) Deep blue clothing/shadows (darker blues) -> cosmic royal violet-navy.
    dark_blue_hue = h.point(lambda x: 255 if 140 <= x <= 178 else 0)
    sat_mask = s.point(lambda x: 255 if x >= 60 else 0)
    dark_val = v.point(lambda x: 255 if x <= 175 else 0)
    cloth_mask = ImageChops.multiply(ImageChops.multiply(dark_blue_hue, sat_mask), dark_val)
    violet_hue = h.point(lambda x: max(0, min(255, int(196 + (x - 140) * 0.28))))
    h_new = h.copy()
    v_new = v.copy()
    h_new.paste(violet_hue, (0, 0), cloth_mask)

    # 2) Bright cyan/blue hair & aura -> radiant cyan-gold-violet fusion highlights.
    bright_cyan = h.point(lambda x: 255 if 112 <= x <= 148 else 0)
    bright_val = v.point(lambda x: 255 if x >= 176 else 0)
    hair_mask = ImageChops.multiply(ImageChops.multiply(bright_cyan, sat_mask), bright_val)
    # Shift upper cyan energy toward luminous electric teal/gold-kissed sheen while preserving outline contrast.
    hair_hue = h.point(lambda x: max(0, min(255, int(124 + (x - 112) * 1.45))))
    s_new = s.copy()
    boosted_sat = s.point(lambda x: min(255, int(x * 1.12)))
    boosted_val = v.point(lambda x: min(255, int(x * 1.08)))
    h_new.paste(hair_hue, (0, 0), hair_mask)
    s_new.paste(boosted_sat, (0, 0), hair_mask)
    v_new.paste(boosted_val, (0, 0), hair_mask)

    # 3) Saturated orange/amber vest trim & sash -> richer metallic gold (excluding skin tones).
    gold_hue_mask = h.point(lambda x: 255 if 20 <= x <= 42 else 0)
    gold_sat_mask = s.point(lambda x: 255 if x >= 195 else 0)
    gold_mask = ImageChops.multiply(gold_hue_mask, gold_sat_mask)
    gold_hue = h.point(lambda x: max(0, min(255, int(32 + (x - 20) * 0.35))))
    h_new.paste(gold_hue, (0, 0), gold_mask)

    total_mask = ImageChops.lighter(ImageChops.lighter(cloth_mask, hair_mask), gold_mask)
    recolored = Image.merge('HSV', (h_new, s_new, v_new)).convert('RGB')
    result = Image.composite(recolored, rgb, total_mask).convert('RGBA')
    result.putalpha(alpha)
    return result


def build_fan_sprites(root: Path):
    source_dir = root / 'images'
    output_dir = root / 'fan-sprites'
    gogito_dir = output_dir / 'gogito'
    output_dir.mkdir(exist_ok=True)
    gogito_dir.mkdir(exist_ok=True)
    paths = sorted(p for p in source_dir.glob('*.png') if p.name.startswith(PREFIXES) and ('_inimigo-' in p.name or '_jogador-' in p.name))
    if len(paths) != 10:
        raise ValueError(f'Expected 10 fusion sprite sheets, found {len(paths)}')
    for path in paths:
        with Image.open(path) as image:
            tint_purple(image).save(output_dir / path.name, optimize=False)
            tint_gogito(image).save(gogito_dir / path.name, optimize=False)
    print(f'Created {len(paths)} fan costume sheets and {len(paths)} Gogito fusion sheets.', flush=True)
