"""Half-size large sprite textures while preserving Construct 2 sprite coordinates."""
import json
from pathlib import Path
from PIL import Image


def optimize(root: Path):
    with (root / 'data.js').open(encoding='utf-8-sig') as f:
        project = json.load(f)['project']
    types = project[3]
    excluded = {t[6][0] for t in types if t[6]}
    images = {frame[0] for t in types if t[1] == 9 and t[7]
              for anim in t[7] for frame in anim[7]}
    del project, types
    # Preserve small fusion sheets, roster portraits and key HUD art at source resolution.
    sharp_prefixes = ('images/gogetassjblue_', 'images/vegettossjblue_')
    sharp_images = {
        'images/personagem_select_sprite-sheet0.png',
        'images/hud_botoes_sprite-sheet0.png',
        'images/hud_botoes_sprite-sheet1.png',
        'images/hud_botoes_sprite-sheet2.png',
        'images/hud_control_sprite-sheet0.png',
        'images/hud_painel_sprite-sheet0.png',
    }
    scaled = {}
    for name in sorted(images - excluded):
        path = root / name
        if not path.is_file():
            raise ValueError(f'Missing sprite texture: {name}')
        with Image.open(path) as image:
            w, h = image.size
            if name in sharp_images or (name.startswith(sharp_prefixes) and w * h <= 512 * 512):
                continue
            if w * h < 512 * 512 or w % 2 or h % 2:
                continue
            # Preserve crisp pixel edges for fighter atlases instead of blurring them.
            is_pixel_sheet = name.startswith(sharp_prefixes) or '_inimigo-' in name or '_jogador-' in name
            sampling = Image.Resampling.NEAREST if is_pixel_sheet else Image.Resampling.LANCZOS
            image.resize((w // 2, h // 2), sampling).save(path, optimize=False)
            scaled[name] = 2
    (root / 'low-memory.js').write_text('window.c2ImageScale=' + json.dumps(scaled, separators=(',', ':')) + ';\n', encoding='utf-8')
    runtime = root / 'c2runtime.js'
    source = runtime.read_text(encoding='utf-8')
    replacements = [
        ('frame.width = frame.texture_img.width;', 'frame.width = frame.texture_img.width * (window.c2ImageScale[frame.texture_file] || 1);', 1),
        ('frame.height = frame.texture_img.height;', 'frame.height = frame.texture_img.height * (window.c2ImageScale[frame.texture_file] || 1);', 1),
        ('frame.offx / maintex.width', 'frame.offx / (maintex.width * (window.c2ImageScale[frame.texture_file] || 1))', 1),
        ('frame.offy / maintex.height', 'frame.offy / (maintex.height * (window.c2ImageScale[frame.texture_file] || 1))', 1),
        ('(frame.offx + frame.width) / maintex.width', '(frame.offx + frame.width) / (maintex.width * (window.c2ImageScale[frame.texture_file] || 1))', 1),
        ('(frame.offy + frame.height) / maintex.height', '(frame.offy + frame.height) / (maintex.height * (window.c2ImageScale[frame.texture_file] || 1))', 1),
        ('frame.width === maintex.width && frame.height === maintex.height', 'frame.width === maintex.width * (window.c2ImageScale[frame.texture_file] || 1) && frame.height === maintex.height * (window.c2ImageScale[frame.texture_file] || 1)', 1),
        ('cur_frame.offx, cur_frame.offy, cur_frame.width, cur_frame.height,', 'cur_frame.offx / (window.c2ImageScale[cur_frame.texture_file] || 1), cur_frame.offy / (window.c2ImageScale[cur_frame.texture_file] || 1), cur_frame.width / (window.c2ImageScale[cur_frame.texture_file] || 1), cur_frame.height / (window.c2ImageScale[cur_frame.texture_file] || 1),', 2),
        ('this.texture_img, this.offx, this.offy, this.width, this.height,', 'this.texture_img, this.offx / (window.c2ImageScale[this.texture_file] || 1), this.offy / (window.c2ImageScale[this.texture_file] || 1), this.width / (window.c2ImageScale[this.texture_file] || 1), this.height / (window.c2ImageScale[this.texture_file] || 1),', 1),
    ]
    for before, after, expected in replacements:
        actual = source.count(before)
        if actual != expected:
            raise ValueError(f'Unexpected runtime patch count {actual}, expected {expected}: {before}')
        source = source.replace(before, after)
    runtime.write_text(source, encoding='utf-8')
    print(f'Optimized {len(scaled)} sprite textures for lower memory.', flush=True)
