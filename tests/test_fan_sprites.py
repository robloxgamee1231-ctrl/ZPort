import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from PIL import Image
from fan_sprites import (
    MOD_FIGHTERS,
    MOD_PORTRAITS,
    CELL_W,
    CELL_H,
    STEP_X,
    STEP_Y,
    COLS,
    FIRST_MOD_FRAME,
    portrait_cell_pos,
    build_mod_portraits,
    build_mod_previews,
    build_fan_sprites,
    extract_sheet_frames,
)
from pixel_models import (
    CHARACTER_SPECS,
    infer_pose,
    render_character_pose,
    render_character_portrait,
    render_cutin_card,
    bake_mod_sheet,
)


class FanSpriteTests(unittest.TestCase):
    def test_all_24_models_defined_and_distinct(self):
        self.assertEqual(len(MOD_FIGHTERS), 24)
        self.assertEqual(len(MOD_PORTRAITS), 24)
        seen_hashes = set()
        for mod_id, _, model_key, out_subdir, _, _, _ in MOD_FIGHTERS:
            self.assertEqual(out_subdir, mod_id, f'{mod_id} should live in its own subdir')
            self.assertIn(model_key, CHARACTER_SPECS)
            sp = render_character_pose(CHARACTER_SPECS[model_key], 96, 96, pose='idle', frame_idx=0)
            self.assertEqual(sp.size, (96, 96))
            opaque = sum(1 for px in sp.get_flattened_data() if px[3] > 200)
            self.assertGreater(opaque, 400, f'{mod_id} sprite too empty: {opaque} opaque px')
            seen_hashes.add(sp.tobytes())
        # Every single fighter is visually distinct — zero identical duplicates!
        self.assertEqual(len(seen_hashes), 24)

    def test_infer_pose_coverage(self):
        self.assertEqual(infer_pose('Parado'), 'idle')
        self.assertEqual(infer_pose('Correr'), 'run')
        self.assertEqual(infer_pose('Dash_Frente'), 'dash')
        self.assertEqual(infer_pose('Defesa'), 'guard')
        self.assertEqual(infer_pose('Soco_1'), 'punch1')
        self.assertEqual(infer_pose('Chute_Alto'), 'kick')
        self.assertEqual(infer_pose('Kamehameha_Final'), 'beam_fire')
        self.assertEqual(infer_pose('Kamehameha_Pt1'), 'beam_charge')
        self.assertEqual(infer_pose('Ultimate_Dramatic'), 'ultimate')
        self.assertEqual(infer_pose('Sword_Slash'), 'slash')
        self.assertEqual(infer_pose('Carregar_Ki'), 'ki_charge')
        self.assertEqual(infer_pose('Dano_Leve'), 'hurt')
        self.assertEqual(infer_pose('Caido'), 'down')
        self.assertEqual(infer_pose('Vitoria'), 'victory')

    def test_portraits_and_cutin_cards(self):
        for mod_id in ('gogito', 'orange-piccolo', 'cell-max', 'masked-goku-black', 'janemba-black', 'lol', 'ndx'):
            por = render_character_portrait(CHARACTER_SPECS[mod_id], (CELL_W, CELL_H))
            self.assertEqual(por.size, (CELL_W, CELL_H))
            # Corner arcade bracket alpha preserved
            self.assertEqual(por.getpixel((0, 0))[3], 235)
            # Bottom chest fills shoulders across bottom edge (zero floating bobbleheads!)
            bottom_row_non_bg = sum(1 for x in range(8, CELL_W - 8) if por.getpixel((x, CELL_H - 4))[:3] != (10, 14, 26))
            self.assertGreater(bottom_row_non_bg, 20)
            card = render_cutin_card(CHARACTER_SPECS[mod_id])
            self.assertEqual(card.size, (256, 144))

    def test_bake_mod_sheet_replaces_every_pixel_with_original_art(self):
        # Fill mock base image with bright neon magenta sentinel — ZERO magenta pixels may survive in baked sheet!
        base = Image.new('RGBA', (256, 128), (255, 0, 255, 255))
        meta = [
            {'x': 0, 'y': 0, 'w': 128, 'h': 128, 'hx': 0.5, 'hy': 0.9, 'anim': 'Parado', 'frame_idx': 0},
            {'x': 128, 'y': 0, 'w': 128, 'h': 128, 'hx': 0.5, 'hy': 0.9, 'anim': 'Ultimate', 'frame_idx': 0},
        ]
        baked = bake_mod_sheet(base.size, CHARACTER_SPECS['gogito'], frames_meta=meta)
        self.assertEqual(baked.size, (256, 128))
        data = baked.get_flattened_data()
        sentinel_hits = sum(1 for px in data if px == (255, 0, 255, 255))
        self.assertEqual(sentinel_hits, 0)
        left_opaque = sum(1 for px in baked.crop((0, 0, 128, 128)).get_flattened_data() if px[3] > 200)
        right_opaque = sum(1 for px in baked.crop((128, 0, 256, 128)).get_flattened_data() if px[3] > 200)
        self.assertGreater(left_opaque, 500)
        self.assertGreater(right_opaque, 500)

    def test_mod_portraits_real_pixel_atlas(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            images = root / 'images'
            images.mkdir()
            atlas = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
            for fid in range(1, 46):
                x0 = (fid % COLS) * STEP_X + 1
                y0 = (fid // COLS) * STEP_Y + 1
                atlas.paste(Image.new('RGBA', (CELL_W, CELL_H), (20, 190, 255, 255)), (x0, y0))
            atlas.save(images / 'personagem_select_sprite-sheet0.png')
            count, placed = build_mod_portraits(root, patch_atlas=True)
            self.assertEqual(count, 24)
            self.assertEqual(len(placed), 24)
            patched_atlas = Image.open(images / 'personagem_select_sprite-sheet0.png')
            self.assertEqual(patched_atlas.size, (1024, 1024))
            self.assertEqual(placed[0]['frame'], FIRST_MOD_FRAME)
            self.assertEqual((placed[0]['x'], placed[0]['y']), portrait_cell_pos(46))
            self.assertEqual(placed[-1]['frame'], FIRST_MOD_FRAME + 23)
            self.assertEqual(patched_atlas.getpixel((placed[0]['x'], placed[0]['y']))[3], 235)
            # Original fighter frame 1 untouched
            self.assertEqual(patched_atlas.getpixel((43, 1)), (20, 190, 255, 255))
            self.assertTrue((root / 'mod-portraits' / 'gogito.png').is_file())
            self.assertTrue((root / 'mod-portraits' / 'god-kid-buu.png').is_file())

    def test_build_fan_sprites_full_pipeline_all_24(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            images = root / 'images'
            images.mkdir()
            sentinel = Image.new('RGBA', (128, 128), (255, 0, 255, 255))
            types = []
            for pref in ('gogetassjblue_', 'vegettossjblue_'):
                for kind in ('inimigo-sheet0.png', 'inimigo-sheet1.png', 'jogador-sheet0.png', 'jogador-sheet1.png', 'inimigo-sheet2.png'):
                    sentinel.save(images / f'{pref}{kind}')
                    types.append(['t56', 9, 0, 0, 0, 0, 0, [['Parado', 0, 0, 0, 0, 0, 0, [[f'images/{pref}{kind}', 100, 0, 0, 128, 128, 0, 0.5, 0.9, [], [], 0]]]]])
            for pref in (
                'freeza_', 'cooler_', 'gokuui_', 'gokugt_', 'brolyz_',
                'gokublackrose_', 'gohanbeast_', 'gokussj_', 'jiren_', 'miraitrunks_',
                'vegetaegosuperior_', 'piccolo_', 'cell_', 'bardockssj_', 'janemba_', 'kidbuu_',
            ):
                sentinel.save(images / f'{pref}inimigo-sheet0.png')
                types.append(['t89', 9, 0, 0, 0, 0, 0, [['Soco_1', 0, 0, 0, 0, 0, 0, [[f'images/{pref}inimigo-sheet0.png', 100, 0, 0, 128, 128, 0, 0.5, 0.9, [], [], 0]]]]])
            (root / 'data.js').write_text(json.dumps({'project': [0, 0, 0, types]}), encoding='utf-8')
            atlas = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
            for fid in range(1, 46):
                x0 = (fid % COLS) * STEP_X + 1
                y0 = (fid // COLS) * STEP_Y + 1
                atlas.paste(Image.new('RGBA', (CELL_W, CELL_H), (40, 190, 255, 255)), (x0, y0))
            atlas.save(images / 'personagem_select_sprite-sheet0.png')

            frames_map = extract_sheet_frames(root)
            self.assertIn('images/gogetassjblue_inimigo-sheet0.png', frames_map)

            counts, placed = build_fan_sprites(root)
            self.assertEqual(len(counts), 24)
            self.assertEqual(len(placed), 24)
            self.assertEqual(counts['gogito'], 10)
            self.assertEqual(counts['lol'], 5)
            self.assertEqual(counts['ndx'], 5)
            for mod_id, _, _, subdir, prefixes, _, _ in MOD_FIGHTERS:
                baked = list((root / 'fan-sprites' / subdir).glob(f'{prefixes[0]}*.png'))
                self.assertGreater(len(baked), 0, f'Missing baked sheet for {mod_id}')
                out = Image.open(baked[0])
                self.assertEqual(out.size, (128, 128))
                # Zero sentinel pixels survive!
                self.assertEqual(sum(1 for px in out.get_flattened_data() if px == (255, 0, 255, 255)), 0)
                # Preview poses + cut-in card all rendered!
                for asset in ('0.png', '1.png', 'attack.png', 'power.png', 'cutin.png'):
                    self.assertTrue((root / 'mod-previews' / mod_id / asset).is_file(), f'Missing {mod_id}/{asset}')
                with Image.open(root / 'mod-previews' / mod_id / 'cutin.png') as cim:
                    self.assertEqual(cim.size, (256, 144))


if __name__ == '__main__':
    unittest.main()
