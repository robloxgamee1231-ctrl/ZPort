"""Create optional purple fan costumes, Gogito fusion sheets, and real pixel-art roster portraits."""
from pathlib import Path
from PIL import Image, ImageChops, ImageEnhance

PREFIXES = ('gogetassjblue_', 'vegettossjblue_')

# Exact personagem_select_sprite-sheet0.png cell geometry (1024x1024 atlas, verified from select-layout.json).
CELL_W = 40
CELL_H = 56
STEP_X = 42
STEP_Y = 58
COLS = 24

# (mod_id, base_fighter_id, mode, hue_deg, sat_pct, bright_pct, contrast_pct)
MOD_PORTRAITS = [
    ('gogito', 2, 'gogito-fusion', 0, 100, 100, 100),
    ('lol', 3, 'purple', 0, 100, 100, 100),
    ('ndx', 2, 'purple', 0, 100, 100, 100),
    ('ue-vegito', 3, 'hsv', 78, 165, 96, 112),
    ('ue-gogeta', 2, 'hsv', 85, 175, 94, 114),
    ('black-frieza', 35, 'hsv', 15, 90, 68, 138),
    ('golden-cooler', 41, 'hsv', -215, 185, 114, 115),
    ('shadow-ui-goku', 1, 'hsv', 210, 135, 88, 122),
    ('ssj5-goku', 45, 'hsv', 180, 45, 124, 118),
    ('broly-ssj4-berserk', 9, 'hsv', -40, 165, 96, 118),
    ('xeno-goku-black', 19, 'hsv', 26, 170, 84, 124),
    ('gohan-beast-max', 15, 'hsv', -24, 145, 112, 116),
    ('kaioken-100', 18, 'hsv', -52, 205, 102, 118),
    ('void-jiren', 22, 'hsv', 245, 135, 78, 132),
    ('shadow-trunks', 20, 'hsv', 140, 145, 88, 120),
]


def tint_purple(image):
    """Recolor saturated cyan/blue pixels only; preserve alpha and geometry."""
    rgba = image.convert('RGBA')
    r, g, b, alpha = rgba.split()
    h, s, v = Image.merge('RGB', (r, g, b)).convert('HSV').split()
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


def shift_hsv_filter(image, hue_deg=0, sat_pct=100, bright_pct=100, contrast_pct=100):
    """Apply CSS-equivalent hue/saturation/brightness/contrast to a real pixel portrait."""
    rgba = image.convert('RGBA')
    r, g, b, alpha = rgba.split()
    rgb = Image.merge('RGB', (r, g, b))
    if hue_deg:
        h, s, v = rgb.convert('HSV').split()
        shift = int(round((hue_deg % 360) * 255 / 360))
        h = h.point(lambda x: (x + shift) % 256)
        rgb = Image.merge('HSV', (h, s, v)).convert('RGB')
    if sat_pct != 100:
        rgb = ImageEnhance.Color(rgb).enhance(sat_pct / 100.0)
    if bright_pct != 100:
        rgb = ImageEnhance.Brightness(rgb).enhance(bright_pct / 100.0)
    if contrast_pct != 100:
        rgb = ImageEnhance.Contrast(rgb).enhance(contrast_pct / 100.0)
    out = rgb.convert('RGBA')
    out.putalpha(alpha)
    return out


def crop_select_tile(atlas: Image.Image, fighter_id: int) -> Image.Image:
    """Crop one 40x56 pixel portrait cell from personagem_select_sprite-sheet0.png."""
    x = (fighter_id % COLS) * STEP_X + 1
    y = (fighter_id // COLS) * STEP_Y + 1
    return atlas.crop((x, y, x + CELL_W, y + CELL_H)).convert('RGBA')


def build_mod_portrait(atlas: Image.Image, mode: str, fighter_id: int, hue_deg=0, sat_pct=100, bright_pct=100, contrast_pct=100) -> Image.Image:
    if mode == 'gogito-fusion':
        # Real pixel-art split fusion: left half Gogeta Blue (2), right half Vegito Blue (3).
        left = tint_gogito(crop_select_tile(atlas, 2)).crop((0, 0, CELL_W // 2, CELL_H))
        right = tint_gogito(crop_select_tile(atlas, 3)).crop((CELL_W // 2, 0, CELL_W, CELL_H))
        out = Image.new('RGBA', (CELL_W, CELL_H), (0, 0, 0, 0))
        out.paste(left, (0, 0))
        out.paste(right, (CELL_W // 2, 0))
        # Subtle 1px cosmic cyan-gold fusion seam in the middle vertical border pixels.
        for y in range(CELL_H):
            seam_color = (110, 242, 255, 210) if y % 2 == 0 else (255, 210, 77, 190)
            out.putpixel((CELL_W // 2, y), seam_color)
        return out
    base = crop_select_tile(atlas, fighter_id)
    if mode == 'purple':
        return tint_purple(base)
    return shift_hsv_filter(base, hue_deg, sat_pct, bright_pct, contrast_pct)


def build_mod_portraits(root: Path) -> int:
    atlas_path = root / 'images' / 'personagem_select_sprite-sheet0.png'
    if not atlas_path.is_file():
        print('Skipping mod portraits: personagem_select_sprite-sheet0.png not found.', flush=True)
        return 0
    out_dir = root / 'mod-portraits'
    out_dir.mkdir(exist_ok=True)
    with Image.open(atlas_path) as atlas:
        for mod_id, fighter_id, mode, hue_deg, sat_pct, bright_pct, contrast_pct in MOD_PORTRAITS:
            portrait = build_mod_portrait(atlas, mode, fighter_id, hue_deg, sat_pct, bright_pct, contrast_pct)
            portrait.save(out_dir / f'{mod_id}.png', optimize=False)
    print(f'Created {len(MOD_PORTRAITS)} real pixel-art modded portraits in mod-portraits/.', flush=True)
    return len(MOD_PORTRAITS)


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
    portrait_count = build_mod_portraits(root)
    print(f'Created {len(paths)} fan costume sheets, {len(paths)} Gogito fusion sheets, and {portrait_count} pixel-art portraits.', flush=True)
