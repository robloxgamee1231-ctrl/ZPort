"""Unit tests for mod_data.py and build-time atlas modder fan_sprites.py (Modded Legends 3 — pure 45x3)."""
from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import fan_sprites
import mod_data


def _make_sample_atlas() -> Image.Image:
    atlas = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
    draw = ImageDraw.Draw(atlas)
    for fid in range(1, 46):
        x0, y0 = fan_sprites.portrait_cell_pos(fid)
        hair_rgb = (40, 140, 235, 255) if fid == 2 else (44, 48, 62, 255)
        draw.rectangle([x0 + 8, y0 + 8, x0 + 31, y0 + 20], fill=hair_rgb)
        draw.rectangle([x0 + 12, y0 + 18, x0 + 27, y0 + 34], fill=(242, 188, 146, 255))
        draw.rectangle([x0 + 15, y0 + 23, x0 + 18, y0 + 25], fill=(250, 250, 252, 255))
        draw.rectangle([x0 + 22, y0 + 23, x0 + 25, y0 + 25], fill=(250, 250, 252, 255))
        draw.rectangle([x0 + 7, y0 + 35, x0 + 32, y0 + 53], fill=(235, 118, 26, 255))
        draw.rectangle([x0 + 14, y0 + 35, x0 + 25, y0 + 53], fill=(32, 68, 188, 255))
        draw.rectangle([x0 + 11, y0 + 17, x0 + 28, y0 + 18], fill=(10, 10, 14, 255))
    return atlas


class ModDataAndFanSpritesTest(unittest.TestCase):
    def test_roster_covers_all_45_fighters_with_hair_and_4zone_palettes(self):
        roster = mod_data.build_roster_dict()
        self.assertEqual(roster['fighterCount'], 45)
        self.assertEqual(roster['formCount'], 135)
        for pkey, pal in roster['palettes'].items():
            self.assertIn('hair', pal, f'{pkey} missing hair ramp')
            self.assertIn('gi', pal, f'{pkey} missing gi ramp')
            self.assertIn('trim_ramp', pal, f'{pkey} missing trim_ramp')
            self.assertIn('hair_glow', pal, f'{pkey} missing hair_glow')
        seen_ids = set()
        seen_fids = set()
        for f in roster['fighters']:
            self.assertNotIn(f['fighterId'], seen_fids)
            seen_fids.add(f['fighterId'])
            self.assertIn(f['baseHair'], ('silver', 'blue', 'red', 'white', 'gold', 'black', 'green', 'purple', 'pink', 'bald'))
            self.assertEqual(len(f['forms']), 3)
            self.assertTrue(len(f['cutscenePrefixes']) >= 1)
            for fm in f['forms']:
                self.assertNotIn(fm['id'], seen_ids)
                seen_ids.add(fm['id'])
                self.assertIn(fm['paletteMode'], mod_data.PALETTE_MODES)
        self.assertEqual(len(seen_fids), 45)
        self.assertEqual(len(seen_ids), 135)

    def test_4zone_remapper_separates_hair_gi_trim_and_skin(self):
        tile = Image.new('RGBA', (40, 56), (0, 0, 0, 0))
        d = ImageDraw.Draw(tile)
        d.rectangle([8, 6, 31, 18], fill=(42, 46, 58, 255))
        d.rectangle([12, 19, 27, 34], fill=(242, 188, 146, 255))
        d.rectangle([6, 35, 33, 52], fill=(228, 114, 24, 255))
        d.rectangle([15, 35, 24, 52], fill=(28, 64, 192, 255))
        out = fan_sprites.remap_portrait_pixels(tile, 'beast-silver', base_hair='black')
        hair_px = out.getpixel((19, 12))[:3]
        skin_px = out.getpixel((19, 26))[:3]
        gi_px = out.getpixel((10, 44))[:3]
        trim_px = out.getpixel((19, 44))[:3]
        self.assertGreater(hair_px[0], 170)
        self.assertGreater(hair_px[1], 170)
        self.assertGreater(hair_px[2], 185)
        self.assertEqual(skin_px, (242, 188, 146))
        self.assertNotEqual(gi_px, trim_px)
        self.assertNotEqual(hair_px, gi_px)

    def test_build_fan_sprites_stamps_135_dbz_mods_and_custom_art_and_logo(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            img_dir = root / 'images'
            img_dir.mkdir(parents=True)
            atlas = _make_sample_atlas()
            atlas_path = img_dir / 'personagem_select_sprite-sheet0.png'
            atlas.save(atlas_path)

            # Create real Player 1 fighter spritesheets (Goku UI silver hair + Goku Base black hair) + enemy sheet (untouched!)
            goku_sheet = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
            gd = ImageDraw.Draw(goku_sheet)
            gd.rectangle([16, 4, 48, 20], fill=(186, 192, 204, 255))  # Goku UI real silver hair
            gd.rectangle([20, 20, 44, 34], fill=(242, 188, 146, 255)) # skin -> preserved!
            gd.rectangle([14, 34, 50, 58], fill=(235, 118, 26, 255))  # orange gi -> remapped!
            goku_path = img_dir / 'gokuui_jogador-sheet0.png'
            goku_sheet.save(goku_path)
            enemy_path = img_dir / 'gokuui_inimigo-sheet0.png'
            goku_sheet.save(enemy_path)

            base_sheet = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
            bd = ImageDraw.Draw(base_sheet)
            bd.rectangle([16, 4, 48, 20], fill=(42, 46, 58, 255))     # Goku Base real black hair -> Kaioken red
            bd.rectangle([20, 20, 44, 34], fill=(242, 188, 146, 255)) # skin -> preserved!
            base_path = img_dir / 'gokubase_jogador-sheet0.png'
            base_sheet.save(base_path)

            counts, placed = fan_sprites.build_fan_sprites(root)
            self.assertEqual(len(counts), 45)
            # Pure 45x3 DBZ Overdrive: 45 base backup frames (181..225) + 135 modded portraits (46..180)!
            self.assertEqual(len(placed), 180)
            dbz_placed = [p for p in placed if p['kind'] == 'dbz']
            base_placed = [p for p in placed if p['kind'] == 'base-backup']
            self.assertEqual(len(dbz_placed), 135)
            self.assertEqual(len(base_placed), 45)
            self.assertEqual(dbz_placed[0]['frame'], 46)
            self.assertEqual(dbz_placed[-1]['frame'], 180)
            self.assertEqual(base_placed[0]['frame'], 181)
            self.assertEqual(base_placed[-1]['frame'], 225)

            # Verify gokuui_jogador-sheet0.png & gokubase_jogador-sheet0.png WERE ACTUALLY MODIFIED ON DISK!
            with Image.open(goku_path) as after_goku:
                hair_px = after_goku.getpixel((32, 12))[:3]
                skin_px = after_goku.getpixel((32, 26))[:3]
                self.assertNotEqual(hair_px, (186, 192, 204), 'Real jogador spritesheet hair MUST be modded on disk!')
                self.assertGreater(hair_px[2], 210, 'True MUI hair should glow bright pearl-silver!')
                self.assertEqual(skin_px, (242, 188, 146), 'Skin tones must stay intact!')
            with Image.open(base_path) as after_base:
                self.assertGreater(after_base.getpixel((32, 12))[0], 150, 'Kaioken x100 hair must shift bright red!')
                # Kaioken x100 sets keep_skin=False so skin intentionally glows with crimson-gold aura!
                self.assertGreater(after_base.getpixel((32, 26))[0], 220)
            # Enemy sheet MUST remain completely vanilla (for CPU t0..t44!)
            with Image.open(enemy_path) as after_enemy:
                self.assertEqual(after_enemy.getpixel((32, 12))[:3], (186, 192, 204))
            # Dedicated Player 1 modded copies of inimigo sheet MUST exist in images/ml3-p1/f1-m{1,2,3}/!
            p1_m1 = img_dir / 'ml3-p1' / 'f1-m1' / 'gokuui_inimigo-sheet0.png'
            self.assertTrue(p1_m1.is_file())
            self.assertTrue((img_dir / 'ml3-p1' / 'f1-m2' / 'gokuui_inimigo-sheet0.png').is_file())
            self.assertTrue((img_dir / 'ml3-p1' / 'f1-m3' / 'gokuui_inimigo-sheet0.png').is_file())
            with Image.open(p1_m1) as after_p1_m1:
                self.assertNotEqual(after_p1_m1.getpixel((32, 12))[:3], (186, 192, 204))
                self.assertGreater(after_p1_m1.getpixel((32, 12))[2], 210)
            # Pre-baked Base, Form 2, and Form 3 jogador sheets MUST also exist!
            self.assertTrue((img_dir / 'mod-sheets' / 'base' / 'gokuui_jogador-sheet0.png').is_file())
            self.assertTrue((img_dir / 'ml3-p1' / 'f1-m2' / 'gokuui_jogador-sheet0.png').is_file())
            self.assertTrue((img_dir / 'ml3-p1' / 'f1-m3' / 'gokuui_jogador-sheet0.png').is_file())
            self.assertTrue((root / 'sheet-audit.json').is_file())

            manifest = json.loads((root / 'mod-roster.json').read_text(encoding='utf-8'))
            self.assertEqual(manifest['fighterCount'], 45)
            self.assertEqual(manifest['formCount'], 135)
            self.assertEqual(manifest['fighters'][0]['forms'][0]['atlasFrame'], 46)
            self.assertEqual(manifest['fighters'][0]['forms'][0]['hudFrame'], 45)
            self.assertTrue(manifest['fighters'][0]['forms'][0]['defaultSlotPatched'])
            self.assertEqual(manifest['fighters'][0]['baseAtlasFrame'], 181)
            self.assertEqual(manifest['bakedStats']['form1_overwritten'], 2)
            self.assertEqual(manifest['bakedStats']['p1_inimigo_copies'], 1)
            self.assertEqual(manifest['bakedStats']['alt_sheets'], 9)
            # Verify the 5 hand-crafted pixel-art portraits were tagged customArt=True
            custom_ids = [fm['id'] for f in manifest['fighters'] for fm in f['forms'] if fm.get('customArt')]
            self.assertEqual(sorted(custom_ids), ['f1-m1', 'f15-m1', 'f2-m1', 'f3-m1', 'f35-m1'])

            # Verify Modded Legends 3 logo installed into staging/images/
            self.assertTrue((img_dir / 'modded_legends_3_logo.png').is_file())
            self.assertFalse((img_dir / 'crossover_fighters-sheet0.png').exists())

            with Image.open(atlas_path) as after:
                self.assertEqual(after.size, (1024, 1024))
                for cell in (1, 46, 49, 180, 181, 225):
                    cx, cy = fan_sprites.portrait_cell_pos(cell)
                    crop = after.crop((cx, cy, cx + 40, cy + 56))
                    self.assertIsNotNone(crop.getbbox(), f'Atlas cell {cell} must have stamped pixels')

            self.assertEqual(len(list((root / 'mod-portraits').glob('*.png'))), 45 * 4)


if __name__ == '__main__':
    unittest.main()
