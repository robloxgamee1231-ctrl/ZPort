"""Unit tests for mod_data.py and real-art portrait generator fan_sprites.py."""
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
    """Create a 1024x1024 fake personagem_select_sprite-sheet0.png with real peach skin, hair & gi pixels."""
    atlas = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
    draw = ImageDraw.Draw(atlas)
    for fid in range(1, 46):
        x0, y0 = fan_sprites.portrait_cell_pos(fid)
        # Hair (spiky blue/black), outline, peach skin face, eyes, gi chest
        draw.rectangle([x0 + 8, y0 + 8, x0 + 31, y0 + 20], fill=(24, 28, 38, 255))     # dark hair
        draw.rectangle([x0 + 12, y0 + 18, x0 + 27, y0 + 34], fill=(242, 188, 146, 255))  # warm peach skin
        draw.rectangle([x0 + 15, y0 + 23, x0 + 18, y0 + 25], fill=(250, 250, 252, 255))  # eye white
        draw.rectangle([x0 + 22, y0 + 23, x0 + 25, y0 + 25], fill=(250, 250, 252, 255))
        draw.rectangle([x0 + 7, y0 + 35, x0 + 32, y0 + 53], fill=(235, 118, 26, 255))    # orange gi
        draw.rectangle([x0 + 14, y0 + 35, x0 + 25, y0 + 53], fill=(32, 68, 188, 255))    # blue undershirt
        draw.rectangle([x0 + 11, y0 + 17, x0 + 28, y0 + 18], fill=(10, 10, 14, 255))     # crisp outline
    return atlas


class ModDataAndFanSpritesTest(unittest.TestCase):
    def test_roster_covers_all_45_fighters_with_3_unique_forms_each(self):
        roster = mod_data.build_roster_dict()
        self.assertEqual(roster['fighterCount'], 45)
        self.assertEqual(roster['formCount'], 135)
        seen_ids = set()
        seen_fids = set()
        for f in roster['fighters']:
            self.assertNotIn(f['fighterId'], seen_fids)
            seen_fids.add(f['fighterId'])
            self.assertTrue(1 <= f['fighterId'] <= 45)
            self.assertEqual(len(f['forms']), 3)
            self.assertTrue(len(f['cutscenePrefixes']) >= 1)
            for fm in f['forms']:
                self.assertNotIn(fm['id'], seen_ids)
                seen_ids.add(fm['id'])
                self.assertIn(fm['paletteMode'], mod_data.PALETTE_MODES)
                self.assertTrue(fm['ultName'])
                self.assertTrue(fm['name'])
        self.assertEqual(len(seen_fids), 45)
        self.assertEqual(len(seen_ids), 135)

    def test_build_fan_sprites_generates_180_real_art_portraits_and_manifest(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            img_dir = root / 'images'
            img_dir.mkdir(parents=True)
            atlas = _make_sample_atlas()
            atlas_path = img_dir / 'personagem_select_sprite-sheet0.png'
            atlas.save(atlas_path)

            counts, placed = fan_sprites.build_fan_sprites(root)
            self.assertEqual(len(counts), 45)
            self.assertEqual(placed, [])  # Native t240 stays clean at 45 fighters

            manifest = json.loads((root / 'mod-roster.json').read_text(encoding='utf-8'))
            self.assertEqual(manifest['fighterCount'], 45)
            self.assertEqual(manifest['formCount'], 135)

            portraits_dir = root / 'mod-portraits'
            pngs = list(portraits_dir.glob('*.png'))
            self.assertEqual(len(pngs), 45 * 4)  # 45 base + 135 modded forms

            # Check skin tone preserved on a keep_skin form (Gogeta Blue f2-m1 = gogito-fusion)
            with Image.open(portraits_dir / '2-1.png') as im:
                self.assertEqual(im.size, (40, 56))
                skin_px = im.getpixel((19, 28))
                self.assertGreater(skin_px[0], 200)
                self.assertGreater(skin_px[1], 150)
                self.assertLess(skin_px[2], 180)
                # Left vs right fusion split should differ on the blue/gold gi area
                left_gi = im.getpixel((10, 44))[:3]
                right_gi = im.getpixel((29, 44))[:3]
                self.assertNotEqual(left_gi, right_gi)

            # Verify base atlas was NOT mutated
            with Image.open(atlas_path) as after:
                self.assertEqual(after.size, (1024, 1024))


if __name__ == '__main__':
    unittest.main()
