"""Generate 100% original hand-modeled pixel-art sprite sheets, portraits, previews,
and widescreen cut-in cards for all 24 Z Legends 3 modded fighters.

Zero palette/hue recolors of base sprites: every frame is freshly modeled with
pixel_models.py and aligned to Construct 2's exact data.js frame rects & anim names."""
from __future__ import annotations

import json
from pathlib import Path
from PIL import Image

from pixel_models import (
    CHARACTER_SPECS,
    bake_mod_sheet,
    render_character_portrait,
    render_preview_poses,
)

LEGACY_PREFIXES = ('gogetassjblue_', 'vegettossjblue_')

# Exact personagem_select_sprite-sheet0.png cell geometry (1024x1024 atlas, verified from select-layout.json).
# Frames 46..69 fit cleanly inside rows 1..2 (max y = 173px << 1024px).
CELL_W = 40
CELL_H = 56
STEP_X = 42
STEP_Y = 58
COLS = 24
FIRST_MOD_FRAME = 46

# 24 playable modded fighters -> frames 46..69 inside personagem_select_sprite-sheet0.png (3 full 8-slot pages!)
# Every fighter writes cleanly into its own fan-sprites/<mod_id>/ directory.
# (mod_id, base_fighter_id, model_key, out_subdir, prefixes, spark_rgb_pair, corner_rgb)
MOD_FIGHTERS = [
    ('gogito', 2, 'gogito', 'gogito', ('gogetassjblue_', 'vegettossjblue_'), ((100, 240, 255), (255, 216, 76)), (110, 242, 255)),
    ('lol', 3, 'lol', 'lol', ('vegettossjblue_',), ((192, 112, 255), (112, 216, 255)), (192, 107, 255)),
    ('ndx', 2, 'ndx', 'ndx', ('gogetassjblue_',), ((180, 118, 255), (98, 236, 255)), (192, 107, 255)),
    ('ue-vegito', 3, 'ue-vegito', 'ue-vegito', ('vegettossjblue_',), ((210, 88, 255), (255, 212, 88)), (192, 107, 255)),
    ('ue-gogeta', 2, 'ue-gogeta', 'ue-gogeta', ('gogetassjblue_',), ((224, 84, 255), (255, 196, 88)), (184, 92, 255)),
    ('black-frieza', 35, 'black-frieza', 'black-frieza', ('freeza_',), ((196, 92, 255), (130, 138, 176)), (168, 72, 232)),
    ('golden-cooler', 41, 'golden-cooler', 'golden-cooler', ('cooler_',), ((255, 220, 76), (152, 102, 244)), (248, 208, 62)),
    ('shadow-ui-goku', 1, 'shadow-ui-goku', 'shadow-ui-goku', ('gokuui_',), ((146, 214, 255), (92, 126, 255)), (153, 184, 255)),
    ('ssj5-goku', 45, 'ssj5-goku', 'ssj5-goku', ('gokugt_',), ((242, 246, 255), (242, 146, 46)), (232, 237, 247)),
    ('broly-ssj4-berserk', 9, 'broly-ssj4-berserk', 'broly-ssj4-berserk', ('brolyz_',), ((242, 56, 42), (255, 188, 56)), (232, 58, 48)),
    ('xeno-goku-black', 19, 'xeno-goku-black', 'xeno-goku-black', ('gokublackrose_',), ((255, 122, 188), (218, 42, 82)), (255, 110, 182)),
    ('gohan-beast-max', 15, 'gohan-beast-max', 'gohan-beast-max', ('gohanbeast_',), ((242, 104, 224), (226, 240, 255)), (242, 104, 224)),
    ('kaioken-100', 18, 'kaioken-100', 'kaioken-100', ('gokussj_',), ((255, 52, 48), (255, 158, 52)), (255, 59, 59)),
    ('void-jiren', 22, 'void-jiren', 'void-jiren', ('jiren_',), ((242, 56, 104), (118, 42, 74)), (242, 56, 104)),
    ('shadow-trunks', 20, 'shadow-trunks', 'shadow-trunks', ('miraitrunks_',), ((84, 230, 255), (224, 52, 68)), (84, 230, 255)),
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

# Backward-compatible summary tuple view.
MOD_PORTRAITS = [(m[0], m[1], m[2], 0, 100, 100, 100) for m in MOD_FIGHTERS]


def crop_select_tile(atlas: Image.Image, fighter_id: int) -> Image.Image:
    """Crop one 40x56 pixel portrait cell from personagem_select_sprite-sheet0.png."""
    x = (fighter_id % COLS) * STEP_X + 1
    y = (fighter_id // COLS) * STEP_Y + 1
    return atlas.crop((x, y, x + CELL_W, y + CELL_H)).convert('RGBA')


def portrait_cell_pos(frame_id: int) -> tuple[int, int]:
    """Return (x, y) top-left coordinate of a 40x56 frame inside personagem_select_sprite-sheet0.png."""
    return ((frame_id % COLS) * STEP_X + 1, (frame_id // COLS) * STEP_Y + 1)


def patch_select_atlas(atlas: Image.Image, portraits: list[tuple[str, Image.Image]]) -> tuple[Image.Image, list[dict]]:
    """Paste custom pixel-art portraits into unused frames 46..69 of the 1024x1024 Character Select atlas."""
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


def extract_sheet_frames(root: Path, scale_map: dict[str, int] | None = None) -> dict[str, list[dict]]:
    """Read exact Construct 2 sprite frame rects & animation names from data.js."""
    data_path = root / 'data.js'
    if not data_path.is_file():
        return {}
    with data_path.open(encoding='utf-8-sig') as f:
        project = json.load(f)['project']
    types = project[3] if len(project) > 3 and isinstance(project[3], list) else []
    by_sheet: dict[str, list[dict]] = {}
    smap = scale_map or {}
    for t in types:
        if not isinstance(t, list) or len(t) < 8 or t[1] != 9 or not isinstance(t[7], list):
            continue
        for anim in t[7]:
            if not isinstance(anim, list) or len(anim) < 8 or not isinstance(anim[7], list):
                continue
            anim_name = anim[0] if isinstance(anim[0], str) else ''
            for fi, fr in enumerate(anim[7]):
                if not isinstance(fr, list) or len(fr) < 6 or not isinstance(fr[0], str):
                    continue
                sheet_rel = fr[0]
                if '_inimigo-' not in sheet_rel and '_jogador-' not in sheet_rel:
                    continue
                div = max(1, int(smap.get(sheet_rel, 1)))
                by_sheet.setdefault(sheet_rel, []).append({
                    'x': int(fr[2]) // div,
                    'y': int(fr[3]) // div,
                    'w': max(1, int(fr[4]) // div),
                    'h': max(1, int(fr[5]) // div),
                    'hx': float(fr[7]) if len(fr) > 7 and isinstance(fr[7], (int, float)) else 0.5,
                    'hy': float(fr[8]) if len(fr) > 8 and isinstance(fr[8], (int, float)) else 0.90,
                    'anim': anim_name,
                    'frame_idx': fi,
                })
    return by_sheet


def build_mod_portrait(mod_id: str) -> Image.Image:
    spec = CHARACTER_SPECS[mod_id]
    return render_character_portrait(spec, (CELL_W, CELL_H))


def build_mod_portraits(root: Path, patch_atlas: bool = True) -> tuple[int, list[dict]]:
    atlas_path = root / 'images' / 'personagem_select_sprite-sheet0.png'
    if not atlas_path.is_file():
        print('Skipping mod portraits: personagem_select_sprite-sheet0.png not found.', flush=True)
        return 0, []
    out_dir = root / 'mod-portraits'
    out_dir.mkdir(exist_ok=True)
    rendered: list[tuple[str, Image.Image]] = []
    for mod_id, _, model_key, _, _, _, _ in MOD_FIGHTERS:
        portrait = render_character_portrait(CHARACTER_SPECS[model_key], (CELL_W, CELL_H))
        portrait.save(out_dir / f'{mod_id}.png', optimize=False)
        rendered.append((mod_id, portrait))
    placed: list[dict] = []
    if patch_atlas:
        with Image.open(atlas_path) as atlas:
            patched, placed = patch_select_atlas(atlas.convert('RGBA'), rendered)
        patched.save(atlas_path, optimize=False, compress_level=4)
        print(f'Patched {len(placed)} custom pixel-art portraits into personagem_select_sprite-sheet0.png (frames {FIRST_MOD_FRAME}..{FIRST_MOD_FRAME + len(placed) - 1}).', flush=True)
    print(f'Created {len(MOD_FIGHTERS)} custom pixel-art portraits in mod-portraits/.', flush=True)
    return len(MOD_FIGHTERS), placed


def build_mod_previews(root: Path) -> int:
    previews_dir = root / 'mod-previews'
    previews_dir.mkdir(parents=True, exist_ok=True)
    for mod_id, _, model_key, _, _, _, _ in MOD_FIGHTERS:
        render_preview_poses(CHARACTER_SPECS[model_key], previews_dir / mod_id)
    print(f'Created {len(MOD_FIGHTERS)} custom pixel-art preview sets + widescreen cut-in cards in mod-previews/.', flush=True)
    return len(MOD_FIGHTERS)


def find_fighter_sheets(source_dir: Path, prefixes) -> list[Path]:
    return sorted(
        p for p in source_dir.glob('*.png')
        if any(p.name.startswith(pref + 'inimigo-') or p.name.startswith(pref + 'jogador-') for pref in prefixes)
    )


def build_fan_sprites(root: Path, scale_map: dict[str, int] | None = None) -> tuple[dict[str, int], list[dict]]:
    """Bake 100% original custom pixel-art sheets, portraits, previews, and cut-in cards for all 24 mods."""
    source_dir = root / 'images'
    output_dir = root / 'fan-sprites'
    output_dir.mkdir(exist_ok=True)

    legacy_paths = find_fighter_sheets(source_dir, LEGACY_PREFIXES)
    if len(legacy_paths) != 10:
        raise ValueError(f'Expected 10 fusion sprite sheets, found {len(legacy_paths)}')

    sheet_frames = extract_sheet_frames(root, scale_map=scale_map)
    counts: dict[str, int] = {}
    for mod_id, _, model_key, out_subdir, prefixes, _, _ in MOD_FIGHTERS:
        spec = CHARACTER_SPECS[model_key]
        sheets = find_fighter_sheets(source_dir, prefixes)
        if not sheets:
            raise ValueError(f'No source sprite sheets found for mod "{mod_id}" (prefixes={prefixes})')
        target_dir = output_dir / out_subdir if out_subdir else output_dir
        target_dir.mkdir(parents=True, exist_ok=True)
        for path in sheets:
            rel_key = f'images/{path.name}'
            with Image.open(path) as image:
                size = image.size
            baked = bake_mod_sheet(size, spec, frames_meta=sheet_frames.get(rel_key))
            baked.save(target_dir / path.name, optimize=False, compress_level=4)
        counts[mod_id] = len(sheets)
        print(f'  {mod_id}: modeled {len(sheets)} original pixel-art sheets -> {target_dir.relative_to(root)}/', flush=True)

    portrait_count, placed = build_mod_portraits(root, patch_atlas=True)
    preview_count = build_mod_previews(root)
    total_sheets = sum(counts.values())
    print(f'Created {total_sheets} original pixel-art sheets, {portrait_count} portraits, and {preview_count} preview/cut-in packs.', flush=True)
    return counts, placed
