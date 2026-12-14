"""Create optional purple fan costumes from the game's own fusion sprite sheets."""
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


def build_fan_sprites(root: Path):
    source_dir = root / 'images'
    output_dir = root / 'fan-sprites'
    output_dir.mkdir(exist_ok=True)
    paths = sorted(p for p in source_dir.glob('*.png') if p.name.startswith(PREFIXES) and ('_inimigo-' in p.name or '_jogador-' in p.name))
    if len(paths) != 10:
        raise ValueError(f'Expected 10 fusion sprite sheets, found {len(paths)}')
    for path in paths:
        with Image.open(path) as image:
            tint_purple(image).save(output_dir / path.name, optimize=False)
    print(f'Created {len(paths)} optional fan costume sheets.', flush=True)
