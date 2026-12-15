"""Unit tests for mod_data.py and build-time atlas modder fan_sprites.py (DBZ 46..180 + JUS 181..204)."""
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

    def test_build_fan_sprites_stamps_dbz_and_jus_into_real_atlas_and_copies_sheets(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            img_dir = root / 'images'
            img_dir.mkdir(parents=True)
            atlas = _make_sample_atlas()
            atlas_path = img_dir / 'personagem_select_sprite-sheet0.png'
            atlas.save(atlas_path)

            counts, placed = fan_sprites.build_fan_sprites(root)
            self.assertEqual(len(counts), 45)
            # 135 DBZ modded portraits (46..180) + 24 JUS crossover portraits (181..204) = 159 placed!
            self.assertEqual(len(placed), 159)
            dbz_frames = [p for p in placed if p['kind'] == 'dbz']
            xo_frames = [p for p in placed if p['kind'] == 'crossover']
            self.assertEqual(len(dbz_frames), 135)
            self.assertEqual(len(xo_frames), 24)
            self.assertEqual(dbz_frames[0]['frame'], 46)
            self.assertEqual(dbz_frames[-1]['frame'], 180)
            self.assertEqual(xo_frames[0]['frame'], 181)
            self.assertEqual(xo_frames[-1]['frame'], 204)

            # Verify mod-roster.json records exact atlasFrame / hudFrame
            manifest = json.loads((root / 'mod-roster.json').read_text(encoding='utf-8'))
            self.assertEqual(manifest['fighterCount'], 45)
            self.assertEqual(manifest['formCount'], 135)
            self.assertEqual(manifest['fighters'][0]['forms'][0]['atlasFrame'], 46)
            self.assertEqual(manifest['fighters'][0]['forms'][0]['hudFrame'], 45)

            # Verify real JUS sprite sheets & manifest were installed into staging
            self.assertTrue((img_dir / 'crossover_previews-sheet0.png').is_file())
            self.assertTrue((img_dir / 'crossover_fighters-sheet0.png').is_file())
            self.assertTrue((root / 'assets' / 'jus' / 'manifest.json').is_file())

            # Verify patched atlas dimensions AND non-empty pixels in cell 46 AND cell 181!
            with Image.open(atlas_path) as after:
                self.assertEqual(after.size, (1024, 1024))
                for cell in (46, 180, 181, 204):
                    cx, cy = fan_sprites.portrait_cell_pos(cell)
                    crop = after.crop((cx, cy, cx + 40, cy + 56))
                    self.assertIsNotNone(crop.getbbox(), f'Atlas cell {cell} must have stamped pixels')

            # Verify standalone mod-portraits still exported cleanly
            portraits_dir = root / 'mod-portraits'
            self.assertEqual(len(list(portraits_dir.glob('*.png'))), 45 * 4)


if __name__ == '__main__':
    unittest.main()
