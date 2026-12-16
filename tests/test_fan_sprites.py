"""Unit tests for mod_data.py and build-time atlas modder fan_sprites.py (Z Legends 3 — pure 45x3)."""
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
        self.assertEqual(roster['formCount'], 153)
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
            self.assertGreaterEqual(len(f['forms']), 3)
            self.assertTrue(len(f['cutscenePrefixes']) >= 1)
            for fm in f['forms']:
                self.assertNotIn(fm['id'], seen_ids)
                seen_ids.add(fm['id'])
                self.assertIn(fm['paletteMode'], mod_data.PALETTE_MODES)
        self.assertEqual(len(seen_fids), 45)
        self.assertEqual(len(seen_ids), 153)
        self.assertIn('f2-m4', seen_ids)
        self.assertIn('f3-m4', seen_ids)
        self.assertIn('f1-m4', seen_ids)
        self.assertIn('f45-m4', seen_ids)

    def test_full_4zone_remapper_transforms_hair_gi_trim_and_preserves_skin(self):
        tile = Image.new('RGBA', (40, 56), (0, 0, 0, 0))
        d = ImageDraw.Draw(tile)
        d.rectangle([8, 6, 31, 18], fill=(42, 46, 58, 255))
        d.rectangle([12, 19, 27, 34], fill=(242, 188, 146, 255))
        d.rectangle([6, 35, 33, 52], fill=(228, 114, 24, 255))
        d.rectangle([15, 35, 24, 52], fill=(28, 64, 192, 255))
        out = fan_sprites.remap_portrait_pixels(tile, 'beast-silver', base_hair='black', form_name='Beast Gohan')
        hair_px = out.getpixel((19, 12))[:3]
        skin_px = out.getpixel((19, 26))[:3]
        gi_px = out.getpixel((10, 44))[:3]
        trim_px = out.getpixel((19, 44))[:3]
        # Hair -> bright platinum silver; skin -> exact original peach; gi -> royal violet; trim -> crimson!
        self.assertGreater(hair_px[0], 170)
        self.assertGreater(hair_px[1], 170)
        self.assertGreater(hair_px[2], 185)
        self.assertEqual(skin_px, (242, 188, 146), 'Skin must stay exact original!')
        self.assertGreater(gi_px[2], gi_px[1] + 40, f'Orange gi should transform to Beast royal violet, got {gi_px}')
        self.assertGreater(trim_px[0], trim_px[2] + 40, f'Blue undershirt/trim should transform to Beast crimson, got {trim_px}')
        # Tall Beast crown spikes baked above original hairline (y < 6) on transparent background!
        self.assertTrue(any(out.getpixel((x, 2))[3] > 200 for x in range(8, 32)), 'Beast spikes should extend above hairline!')

    def test_colored_ink_and_contour_outlines_preserved(self):
        tile = Image.new('RGBA', (24, 24), (0, 0, 0, 0))
        d = ImageDraw.Draw(tile)
        d.rectangle([4, 4, 19, 19], fill=(235, 118, 26, 255))
        tile.putpixel((4, 10), (58, 42, 46, 255))   # outer dark sel-out contour pixel
        tile.putpixel((10, 10), (42, 28, 34, 255))  # interior dark colored ink pixel
        out = fan_sprites.remap_portrait_pixels(tile, 'beast-silver', base_hair='blue')
        self.assertEqual(out.getpixel((4, 10))[:3], (58, 42, 46), 'Outer dark contour must stay intact!')
        self.assertEqual(out.getpixel((10, 10))[:3], (42, 28, 34), 'Colored dark ink outline must stay intact!')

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
            # Per-fighter opt-in: all 153 modded portraits (46..198) stamped — slots 1..45 stay vanilla!
            self.assertEqual(len(placed), 153)
            self.assertEqual(placed[0]['frame'], 46)
            self.assertEqual(placed[-1]['frame'], 198)

            # ALL original game PNG sheets (jogador AND inimigo) MUST remain 100% vanilla!
            with Image.open(goku_path) as after_goku:
                self.assertEqual(after_goku.getpixel((32, 12))[:3], (186, 192, 204), 'Original jogador sheet must stay vanilla!')
                self.assertEqual(after_goku.getpixel((32, 26))[:3], (242, 188, 146))
            with Image.open(base_path) as after_base:
                self.assertEqual(after_base.getpixel((32, 12))[:3], (42, 46, 58), 'Original base sheet must stay vanilla!')
            with Image.open(enemy_path) as after_enemy:
                self.assertEqual(after_enemy.getpixel((32, 12))[:3], (186, 192, 204), 'Original enemy sheet must stay vanilla!')

            # Pre-baked per-fighter Form 1/2/3 sheets MUST exist under images/ml3-p1/f{fid}-m{1,2,3}/!
            p1_m1 = img_dir / 'ml3-p1' / 'f1-m1' / 'gokuui_inimigo-sheet0.png'
            base_m1 = img_dir / 'ml3-p1' / 'f17-m1' / 'gokubase_jogador-sheet0.png'
            self.assertTrue(p1_m1.is_file())
            self.assertTrue((img_dir / 'ml3-p1' / 'f1-m2' / 'gokuui_inimigo-sheet0.png').is_file())
            self.assertTrue((img_dir / 'ml3-p1' / 'f1-m3' / 'gokuui_inimigo-sheet0.png').is_file())
            self.assertTrue((img_dir / 'ml3-p1' / 'f1-m1' / 'gokuui_jogador-sheet0.png').is_file())
            self.assertTrue(base_m1.is_file())
            with Image.open(p1_m1) as after_p1_m1:
                self.assertNotEqual(after_p1_m1.getpixel((32, 12))[:3], (186, 192, 204))
                self.assertGreater(after_p1_m1.getpixel((32, 12))[2], 210, 'True MUI hair should glow bright pearl-silver!')
                self.assertEqual(after_p1_m1.getpixel((32, 26))[:3], (242, 188, 146), 'Skin tones must stay intact!')
                self.assertNotEqual(after_p1_m1.getpixel((32, 46))[:3], (235, 118, 26), 'True MUI gi must transform to silver-god palette!')
                self.assertGreater(after_p1_m1.getpixel((32, 46))[2], after_p1_m1.getpixel((32, 46))[0], 'True MUI gi should shift royal blue!')
            with Image.open(base_m1) as after_base_m1:
                self.assertGreater(after_base_m1.getpixel((32, 12))[0], 150, 'Kaioken x100 hair must shift bright red!')
                self.assertEqual(after_base_m1.getpixel((32, 26))[:3], (242, 188, 146), 'Kaioken skin must stay natural!')
            self.assertTrue((root / 'sheet-audit.json').is_file())

            manifest = json.loads((root / 'mod-roster.json').read_text(encoding='utf-8'))
            self.assertEqual(manifest['fighterCount'], 45)
            self.assertEqual(manifest['formCount'], 153)
            self.assertEqual(manifest['fighters'][0]['forms'][0]['atlasFrame'], 46)
            self.assertEqual(manifest['fighters'][0]['forms'][0]['hudFrame'], 45)
            self.assertEqual(manifest['bakedStats']['form1_overwritten'], 0)
            self.assertTrue(manifest['bakedStats']['original_sheets_untouched'])
            self.assertEqual(manifest['bakedStats']['alt_sheets'], 14)
            # Verify all 7 hand-crafted pixel-art portraits (including SSJ5 Goku GT 45-1 & SSJ5 GOGITO 2-4) were tagged customArt=True
            custom_ids = [fm['id'] for f in manifest['fighters'] for fm in f['forms'] if fm.get('customArt')]
            self.assertEqual(sorted(custom_ids), ['f1-m1', 'f15-m1', 'f2-m1', 'f2-m4', 'f3-m1', 'f35-m1', 'f45-m1'])

            # Verify Modded Legends 3 logo is NOT installed and crossovers are gone
            self.assertFalse((img_dir / 'modded_legends_3_logo.png').exists())
            self.assertFalse((img_dir / 'crossover_fighters-sheet0.png').exists())

            with Image.open(atlas_path) as after:
                self.assertEqual(after.size, (1024, 1024))
                # Default slot 1 MUST remain identical to the original vanilla atlas!
                cx1, cy1 = fan_sprites.portrait_cell_pos(1)
                self.assertEqual(after.crop((cx1, cy1, cx1 + 40, cy1 + 56)).tobytes(),
                                 atlas.crop((cx1, cy1, cx1 + 40, cy1 + 56)).tobytes())
                for cell in (46, 49, 180, 198):
                    cx, cy = fan_sprites.portrait_cell_pos(cell)
                    crop = after.crop((cx, cy, cx + 40, cy + 56))
                    self.assertIsNotNone(crop.getbbox(), f'Atlas cell {cell} must have stamped pixels')

            self.assertEqual(len(list((root / 'mod-portraits').glob('*.png'))), 45 + 153)

    def test_hair_and_eye_only_visual_quality_guards(self):
        # 1) Vegito Blue portrait keeps blue outer gi AND orange inner shirt 100% untouched,
        #    while blue hair ABOVE collar turns vivid UE purple!
        tile = Image.new('RGBA', (40, 56), (0, 0, 0, 0))
        d = ImageDraw.Draw(tile)
        d.rectangle([8, 4, 31, 18], fill=(36, 146, 238, 255))       # blue hair
        d.rectangle([12, 18, 27, 34], fill=(238, 186, 144, 255))    # peach skin
        d.rectangle([14, 22, 18, 25], fill=(250, 250, 252, 255), outline=(12, 12, 16, 255))  # left eye white
        d.rectangle([16, 23, 17, 24], fill=(18, 32, 58, 255))       # iris inside sclera
        d.rectangle([4, 38, 35, 55], fill=(26, 52, 148, 255))       # blue outer gi
        d.rectangle([15, 39, 24, 55], fill=(232, 112, 24, 255))     # orange inner shirt
        out = fan_sprites.remap_portrait_pixels(tile, 'ue-purple', base_hair='blue')
        # Hair is bright magenta/violet; outer blue gi shifts deep destroyer indigo; inner shirt shifts gold trim!
        hair_px = out.getpixel((19, 10))[:3]
        gi_px = out.getpixel((8, 46))[:3]
        shirt_px = out.getpixel((20, 46))[:3]
        self.assertGreater(hair_px[2], 180)
        self.assertGreater(hair_px[0], 110)
        self.assertNotEqual(gi_px, (26, 52, 148), f'Outer blue gi should transform to UE indigo, got {gi_px}')
        self.assertGreater(gi_px[2], gi_px[0], f'Outer UE gi should stay cool indigo/purple, got {gi_px}')
        self.assertNotEqual(shirt_px, (232, 112, 24), f'Orange inner shirt should transform to UE gold trim, got {shirt_px}')
        self.assertGreater(shirt_px[0], shirt_px[2] + 40, f'UE trim should stay golden, got {shirt_px}')
        # Eye iris glows UE purple while outer black eyeliner (14, 23) stays dark ink!
        iris_px = out.getpixel((16, 23))[:3]
        eyeliner_px = out.getpixel((14, 23))[:3]
        self.assertGreater(iris_px[2], 200, f'Eye iris should glow, got {iris_px}')
        self.assertLess(max(eyeliner_px), 60, f'Outer eyeliner must remain dark ink, got {eyeliner_px}')

        # 2) GOGITO fusion splits cyan (left) & gold (right) hair AND transforms vest + gold trim!
        gog = fan_sprites.remap_portrait_pixels(tile, 'gogito-fusion', base_hair='blue', form_name='SSJ5 GOGITO', fx='halo')
        hair_l = gog.getpixel((10, 10))[:3]
        hair_r = gog.getpixel((29, 10))[:3]
        torso_l = gog.getpixel((16, 48))[:3]
        torso_r = gog.getpixel((23, 48))[:3]
        self.assertGreater(hair_l[2], hair_l[0] + 40, f'Left hair should be cyan, got {hair_l}')
        self.assertGreater(hair_r[0], hair_r[2] + 40, f'Right hair should be gold, got {hair_r}')
        self.assertNotEqual(torso_l, (232, 112, 24), 'Torso trim should transform to GOGITO gold!')
        self.assertEqual(torso_l, torso_r, 'Fusion vertical hair split must NOT slice the torso shirt!')
        self.assertGreater(torso_l[0], torso_l[2] + 40, f'GOGITO trim should be gold, got {torso_l}')
        # SSJ5 flowing mane & halo must render on transparent background above/beside head
        self.assertTrue(any(gog.getpixel((x, 2))[3] > 200 for x in range(6, 34)), 'SSJ5 halo/spikes should appear above hairline!')

        # 3) Bald/alien fighters unlock: Black Frieza (obsidian armor + gold gems) & Orange Piccolo (orange skin + purple gi)!
        frieza = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
        fd = ImageDraw.Draw(frieza)
        fd.rectangle([20, 8, 44, 24], fill=(216, 218, 224, 255))    # white bio-armor dome
        fd.rectangle([26, 10, 38, 16], fill=(138, 48, 178, 255))   # purple dome gem
        fd.rectangle([18, 24, 46, 56], fill=(212, 214, 220, 255))  # white body carapace
        bf = fan_sprites.remap_sheet_image(frieza, 'black-obsidian', base_hair='bald', frame_rects=[(0, 0, 64, 64)])
        bf_body = bf.getpixel((32, 40))[:3]
        bf_gem = bf.getpixel((32, 13))[:3]
        self.assertLess(bf_body[0], 165, f'Black Frieza armor should darken to obsidian, got {bf_body}')
        self.assertGreater(bf_gem[0], bf_gem[2] + 20, f'Black Frieza gem should shift imperial gold, got {bf_gem}')

        piccolo = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
        pd = ImageDraw.Draw(piccolo)
        pd.rectangle([20, 8, 44, 24], fill=(74, 176, 62, 255))     # green Namekian head
        pd.rectangle([16, 24, 48, 52], fill=(122, 54, 168, 255))   # purple gi
        pd.rectangle([20, 44, 44, 50], fill=(214, 48, 42, 255))    # red sash
        op_im = fan_sprites.remap_sheet_image(piccolo, 'orange-namek', base_hair='horn', frame_rects=[(0, 0, 64, 64)])
        op_skin = op_im.getpixel((32, 16))[:3]
        op_gi = op_im.getpixel((32, 34))[:3]
        self.assertGreater(op_skin[0], op_skin[2] + 80, f'Orange Piccolo head should turn orange, got {op_skin}')
        self.assertGreater(op_gi[2], op_gi[1] + 30, f'Orange Piccolo gi should stay royal purple, got {op_gi}')

        # 4) Tight packed spritesheet frame for SSJ5 GOGITO MUST never clip boxy mane borders to frame edges!
        tight = Image.new('RGBA', (40, 56), (0, 0, 0, 0))
        td = ImageDraw.Draw(tight)
        td.rectangle([8, 3, 31, 17], fill=(42, 162, 240, 255))
        td.rectangle([12, 17, 27, 29], fill=(242, 188, 146, 255))
        td.rectangle([6, 29, 33, 52], fill=(28, 36, 62, 255))
        td.rectangle([8, 29, 15, 36], fill=(238, 182, 34, 255))
        tight_out = fan_sprites.remap_sheet_image(
            tight, 'gogito-fusion', base_hair='blue',
            frame_rects=[(0, 0, 40, 56)], form_name='SSJ5 GOGITO', fx='halo',
        )
        for edge_y in (0, 55):
            self.assertFalse(any(tight_out.getpixel((x, edge_y))[3] > 0 for x in range(40)), f'Frame top/bottom edge y={edge_y} must stay transparent!')
        for edge_x in (0, 39):
            self.assertFalse(any(tight_out.getpixel((edge_x, y))[3] > 0 for y in range(56)), f'Frame side edge x={edge_x} must stay transparent!')
        # Hair split + vest + gold trim still transform cleanly even when tight mane is skipped!
        self.assertGreater(tight_out.getpixel((11, 10))[2], tight_out.getpixel((11, 10))[0] + 40)
        self.assertGreater(tight_out.getpixel((28, 10))[0], tight_out.getpixel((28, 10))[2] + 40)
        self.assertGreater(tight_out.getpixel((20, 42))[2], tight_out.getpixel((20, 42))[0])
        self.assertGreater(tight_out.getpixel((11, 32))[0], tight_out.getpixel((11, 32))[2] + 40)

        # 5) Kaioken red keeps natural untouched skin (no red/yellow body mask)
        kai = fan_sprites.remap_portrait_pixels(tile, 'kaioken-red', base_hair='black')
        self.assertEqual(kai.getpixel((19, 28))[:3], (238, 186, 144))

    def test_gogito_sheet_split_hair_per_frame(self):
        # Two Gogeta Blue animation frames side by side inside one spritesheet!
        sheet = Image.new('RGBA', (128, 64), (0, 0, 0, 0))
        d = ImageDraw.Draw(sheet)
        for ox in (0, 64):
            # Blue hair crown (spiky head)
            d.rectangle([ox + 16, 4, ox + 48, 22], fill=(42, 162, 240, 255))
            # Peach skin face
            d.rectangle([ox + 22, 22, ox + 42, 34], fill=(242, 188, 146, 255))
            # Dark navy vest + golden shoulder pads
            d.rectangle([ox + 14, 34, ox + 50, 58], fill=(28, 36, 62, 255))
            d.rectangle([ox + 16, 34, ox + 26, 40], fill=(238, 182, 34, 255))
            d.rectangle([ox + 38, 34, ox + 48, 40], fill=(238, 182, 34, 255))
        rects = [(0, 0, 64, 64), (64, 0, 64, 64)]
        out = fan_sprites.remap_sheet_image(sheet, 'gogito-fusion', base_hair='blue', frame_rects=rects)
        for ox in (0, 64):
            hair_l = out.getpixel((ox + 20, 12))[:3]
            hair_r = out.getpixel((ox + 44, 12))[:3]
            self.assertGreater(hair_l[2], hair_l[0] + 40, f'Frame x={ox} left hair must be cyan, got {hair_l}')
            self.assertGreater(hair_r[0], hair_r[2] + 40, f'Frame x={ox} right hair must be gold, got {hair_r}')
            skin = out.getpixel((ox + 32, 28))[:3]
            self.assertEqual(skin, (242, 188, 146), f'Frame x={ox} skin must stay natural, got {skin}')
            vest = out.getpixel((ox + 32, 48))[:3]
            self.assertGreater(vest[2], vest[0], f'Frame x={ox} vest must stay navy blue, got {vest}')
            pad = out.getpixel((ox + 20, 37))[:3]
            self.assertGreater(pad[0], pad[2] + 40, f'Frame x={ox} shoulder pad must stay gold, got {pad}')

    def test_mui_ego_on_gogeta_and_vegito(self):
        roster = mod_data.build_roster_dict()
        by_id = {fm['id']: fm for f in roster['fighters'] for fm in f['forms']}
        self.assertEqual(by_id['f2-m2']['name'], 'MUI Ego Gogeta')
        self.assertEqual(by_id['f2-m2']['paletteMode'], 'mui-ego')
        self.assertEqual(by_id['f3-m3']['name'], 'MUI Ego Vegito')
        self.assertEqual(by_id['f3-m3']['paletteMode'], 'mui-ego')
        # Keep existing fusion intro & custom UE Vegito portrait intact!
        self.assertEqual(by_id['f2-m1']['name'], 'GOGITO Fusion')
        self.assertEqual(by_id['f3-m1']['name'], 'Ultra Ego Vegito')
        self.assertEqual(by_id['f3-m2']['name'], 'GOGITO Potara')

        # Portrait split: silver-white MUI left + violet Ultra Ego right + heterochromia irises!
        tile = Image.new('RGBA', (40, 56), (0, 0, 0, 0))
        d = ImageDraw.Draw(tile)
        d.rectangle([8, 6, 31, 18], fill=(42, 162, 240, 255))
        d.rectangle([12, 18, 27, 34], fill=(242, 188, 146, 255))
        d.rectangle([14, 22, 18, 25], fill=(250, 250, 252, 255))
        d.point((16, 23), fill=(18, 20, 32, 255))
        d.rectangle([22, 22, 26, 25], fill=(250, 250, 252, 255))
        d.point((24, 23), fill=(18, 20, 32, 255))
        d.rectangle([10, 35, 29, 52], fill=(28, 36, 62, 255))
        d.rectangle([10, 35, 16, 41], fill=(238, 182, 34, 255))
        d.rectangle([23, 35, 29, 41], fill=(238, 182, 34, 255))

        pt = fan_sprites.remap_portrait_pixels(tile, 'mui-ego', base_hair='blue')
        hl = pt.getpixel((11, 10))[:3]
        hr = pt.getpixel((28, 10))[:3]
        self.assertLess(abs(hl[0] - hl[2]), 55, f'Left MUI hair should be silver/icy-white, got {hl}')
        self.assertGreater(min(hl), 150, f'Left MUI hair should be bright silver, got {hl}')
        self.assertGreater(hr[0], hr[1] + 55, f'Right Ego hair should be violet-magenta, got {hr}')
        self.assertGreater(hr[2], hr[1] + 70, f'Right Ego hair should be violet-magenta, got {hr}')
        el = pt.getpixel((16, 23))[:3]
        er = pt.getpixel((24, 23))[:3]
        self.assertGreater(min(el), 200, f'Left MUI iris should glow icy silver, got {el}')
        self.assertGreater(er[2], er[1] + 80, f'Right Ego iris should glow violet, got {er}')

        # Spritesheet split: silver-left / violet-right + gold shoulder pad preserved
        sh = fan_sprites.remap_sheet_image(tile, 'mui-ego', base_hair='blue', frame_rects=[(0, 0, 40, 56)])
        shl = sh.getpixel((11, 10))[:3]
        shr = sh.getpixel((28, 10))[:3]
        self.assertLess(abs(shl[0] - shl[2]), 55, f'Sheet left MUI hair should be silver, got {shl}')
        self.assertGreater(shr[2], shr[1] + 70, f'Sheet right Ego hair should be violet, got {shr}')
        pad = sh.getpixel((13, 38))[:3]
        self.assertGreater(pad[0], pad[2] + 40, f'Sheet gold shoulder pad must stay gold, got {pad}')

    def test_native_gogito_intro_and_cutscene_baking(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            img_dir = root / 'images'
            p1_f2m1 = img_dir / 'ml3-p1' / 'f2-m1'
            p1_f2m1.mkdir(parents=True)

            # Build fake Gogeta Blue (t56) sheet: Idle cell (0,0,48,60), shared Intro cell (48,0,48,60),
            # and exclusive Intro_Pt1 wide cell (0,64,96,60) painted solid red (standing in for Goku/Vegeta!).
            g_sheet = Image.new('RGBA', (128, 128), (0, 0, 0, 0))
            gd = ImageDraw.Draw(g_sheet)
            gd.rectangle([10, 6, 36, 20], fill=(38, 168, 244, 255))   # blue hair
            gd.rectangle([12, 20, 34, 34], fill=(240, 188, 144, 255)) # skin
            gd.rectangle([8, 34, 38, 56], fill=(30, 38, 68, 255))     # vest
            gd.rectangle([48, 0, 95, 59], fill=(0, 255, 0, 255))      # shared gameplay cell (must NOT be overwritten)
            gd.rectangle([0, 64, 95, 123], fill=(255, 0, 0, 255))     # exclusive Intro_Pt1 cell (must be replaced!)
            g_sheet.save(img_dir / 'gogetassjblue_inimigo-sheet0.png')
            g_sheet.save(p1_f2m1 / 'gogetassjblue_inimigo-sheet0.png')

            # Build fake Vegito Blue (t57) sheet
            v_sheet = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
            vd = ImageDraw.Draw(v_sheet)
            vd.rectangle([14, 6, 40, 20], fill=(40, 160, 245, 255))
            vd.rectangle([16, 20, 38, 34], fill=(240, 188, 144, 255))
            vd.rectangle([10, 34, 44, 56], fill=(28, 52, 150, 255))
            v_sheet.save(img_dir / 'vegettossjblue_inimigo-sheet0.png')

            # Build fake t267 cutscene sheet
            cut_sheet = Image.new('RGBA', (128, 64), (0, 0, 0, 0))
            cd = ImageDraw.Draw(cut_sheet)
            cd.rectangle([8, 6, 56, 26], fill=(40, 164, 244, 255))
            cd.rectangle([10, 26, 54, 58], fill=(26, 36, 68, 255))
            cut_sheet.save(img_dir / 'cutscenes_sprite-sheet0.png')

            data_doc = {'project': [0] * 28}
            data_doc['project'][3] = [
                ['t56', 9, 0, 0, 0, 0, 0, [
                    ['Idle', 10, True, 1, 0, False, 0, [['images/gogetassjblue_inimigo-sheet0.png', 0, 0, 0, 48, 60]]],
                    ['Attack_Light_1', 10, False, 1, 0, False, 0, [['images/gogetassjblue_inimigo-sheet0.png', 0, 48, 0, 48, 60]]],
                    ['Intro_Pt1', 8, False, 1, 0, False, 0, [['images/gogetassjblue_inimigo-sheet0.png', 0, 0, 64, 96, 60]]],
                    ['Intro_Pt2', 8, False, 1, 0, False, 0, [['images/gogetassjblue_inimigo-sheet0.png', 0, 48, 0, 48, 60]]],
                ]],
                ['t57', 9, 0, 0, 0, 0, 0, [
                    ['Idle', 10, True, 1, 0, False, 0, [['images/vegettossjblue_inimigo-sheet0.png', 0, 0, 0, 54, 60]]],
                ]],
                ['t267', 9, 0, 0, 0, 0, 0, [
                    ['GogetaBlue_Pt1', 10, False, 1, 0, False, 0, [['images/cutscenes_sprite-sheet0.png', 0, 0, 0, 64, 45]]],
                    ['GogetaBlue_Final', 10, False, 1, 0, False, 0, [['images/cutscenes_sprite-sheet0.png', 0, 64, 0, 64, 45]]],
                    ['GogetaBlue_Ultimate', 10, False, 1, 0, False, 0, [['images/cutscenes_sprite-sheet0.png', 0, 0, 45, 64, 19]]],
                ]],
            ]
            (root / 'data.js').write_text(json.dumps(data_doc), encoding='utf-8')

            stats = fan_sprites._bake_gogito_intro_into_sheets(root, img_dir / 'ml3-p1')
            self.assertEqual(stats['patched_cells'], 1)
            self.assertEqual(stats['skipped_shared_cells'], 1)
            self.assertEqual(stats['sheets_touched'], 1)

            with Image.open(p1_f2m1 / 'gogetassjblue_inimigo-sheet0.png') as baked:
                # Shared gameplay cell (48,0,48,60) MUST stay untouched green!
                self.assertEqual(baked.getpixel((70, 30)), (0, 255, 0, 255))
                # Exclusive Intro_Pt1 cell (0,64,96,60) must NO longer be flat red Goku/Vegeta placeholder!
                intro_crop = baked.crop((0, 64, 96, 124))
                self.assertNotEqual(intro_crop.getpixel((20, 90 - 64)), (255, 0, 0, 255))
                self.assertIsNotNone(intro_crop.getbbox())

            # Original vanilla game sheet MUST stay completely untouched!
            with Image.open(img_dir / 'gogetassjblue_inimigo-sheet0.png') as orig:
                self.assertEqual(orig.getpixel((20, 90)), (255, 0, 0, 255))

            # Pre-bake spotlight t267 cutscene sheet AND replace GogetaBlue_Pt1..Final intro cutscenes!
            cut_map, cut_stats = fan_sprites._bake_spotlight_cutscenes(root, img_dir / 'ml3-p1', mod_data.build_roster_dict())
            self.assertIn('f2-m1', cut_map)
            self.assertIn('images/cutscenes_sprite-sheet0.png', cut_map['f2-m1'])
            self.assertTrue((p1_f2m1 / 'cutscenes_sprite-sheet0.png').is_file())
            self.assertGreaterEqual(cut_stats['baked_sheets'], 1)

            cs_stats = fan_sprites._bake_gogito_cutscenes_into_sheets(root, img_dir / 'ml3-p1', cut_map)
            self.assertEqual(cs_stats['patched_cells'], 2)
            self.assertEqual(cs_stats['sheets_touched'], 1)
            with Image.open(p1_f2m1 / 'cutscenes_sprite-sheet0.png') as cimg:
                # Pt1 background left should be cyan-tinted anime sky, right should be gold/navy!
                px_l = cimg.getpixel((2, 2))
                px_r = cimg.getpixel((61, 2))
                self.assertGreater(px_l[2], px_l[0], f'Left Pt1 sky should skew cool cyan/blue, got {px_l}')
                self.assertGreater(px_r[0], px_l[0], f'Right Pt1 sky should warm toward gold, got {px_r}')
                self.assertIsNotNone(cimg.crop((64, 0, 128, 45)).getbbox())

            # Test BOTH Vegito Blue GOGITO Potara (f3-m2) and SSJ5 Goku GT (f45-m1) transform cutscenes!
            p1_f3m2 = img_dir / 'ml3-p1' / 'f3-m2'
            p1_f3m2.mkdir(parents=True)
            v_sheet.save(p1_f3m2 / 'vegettossjblue_inimigo-sheet0.png')
            p1_f45 = img_dir / 'ml3-p1' / 'f45-m1'
            p1_f45.mkdir(parents=True)
            gt_sheet = Image.new('RGBA', (128, 64), (0, 0, 0, 0))
            gtd = ImageDraw.Draw(gt_sheet)
            gtd.rectangle([8, 6, 36, 20], fill=(22, 22, 28, 255))
            gtd.rectangle([10, 20, 34, 34], fill=(242, 188, 144, 255))
            gtd.rectangle([8, 34, 36, 58], fill=(38, 92, 182, 255))
            gtd.rectangle([64, 0, 127, 63], fill=(255, 0, 0, 255))  # exclusive t99 Intro cell
            gt_sheet.save(img_dir / 'gokugt_inimigo-sheet0.png')
            gt_sheet.save(p1_f45 / 'gokugt_inimigo-sheet0.png')

            cut5 = Image.new('RGBA', (320, 90), (0, 0, 0, 0))
            cut5.save(img_dir / 'cutscenes_sprite-sheet5.png')
            cut5.save(p1_f45 / 'cutscenes_sprite-sheet5.png')
            cut12 = Image.new('RGBA', (256, 90), (0, 0, 0, 0))
            cut12.save(img_dir / 'cutscenes_sprite-sheet12.png')
            cut12.save(p1_f3m2 / 'cutscenes_sprite-sheet12.png')

            data_doc['project'][3] = [
                data_doc['project'][3][0],
                ['t57', 9, 0, 0, 0, 0, 0, [
                    ['Idle', 10, True, 1, 0, False, 0, [['images/vegettossjblue_inimigo-sheet0.png', 0, 0, 0, 54, 60]]],
                    ['Intro_Pt1', 8, False, 1, 0, False, 0, [
                        ['images/brolyikari_inimigo-sheet0.png', 0, 0, 0, 2, 2],
                        ['images/vegettossjblue_inimigo-sheet0.png', 0, 0, 0, 54, 60],
                    ]],
                ]],
                ['t99', 9, 0, 0, 0, 0, 0, [
                    ['Idle', 10, True, 1, 0, False, 0, [['images/gokugt_inimigo-sheet0.png', 0, 0, 0, 48, 60]]],
                    ['Intro', 8, False, 1, 0, False, 0, [['images/gokugt_inimigo-sheet0.png', 0, 64, 0, 64, 64]]],
                ]],
                ['t267', 9, 0, 0, 0, 0, 0, [
                    ['VegettoBlue_Intro_Pt1', 10, False, 1, 0, False, 0, [
                        ['images/brolyikari_inimigo-sheet0.png', 0, 0, 0, 2, 2],
                        ['images/cutscenes_sprite-sheet12.png', 0, 0, 0, 128, 75],
                    ]],
                    ['VegettoBlue_Intro_Final', 10, False, 1, 0, False, 0, [['images/cutscenes_sprite-sheet12.png', 0, 128, 0, 128, 75]]],
                    ['GokuGT_Intro_Pt1', 10, False, 1, 0, False, 0, [['images/cutscenes_sprite-sheet5.png', 0, 0, 0, 160, 90]]],
                    ['GokuGT_Intro_Final', 10, False, 1, 0, False, 0, [['images/cutscenes_sprite-sheet5.png', 0, 160, 0, 160, 90]]],
                ]],
            ]
            (root / 'data.js').write_text(json.dumps(data_doc), encoding='utf-8')
            cut_map2, _ = fan_sprites._bake_spotlight_cutscenes(root, img_dir / 'ml3-p1', mod_data.build_roster_dict())
            self.assertNotIn('images/brolyikari_inimigo-sheet0.png', cut_map2.get('f3-m2', {}))
            v_cs = fan_sprites._bake_vegito_gogito_cutscenes_into_sheets(root, img_dir / 'ml3-p1', cut_map2)
            self.assertEqual(v_cs['patched_cells'], 2)
            v_in = fan_sprites._bake_vegito_gogito_intro_into_sheets(root, img_dir / 'ml3-p1')
            self.assertEqual(v_in['skipped_foreign_cells'], 1)
            self.assertEqual(v_in['skipped_shared_cells'], 1)
            ssj5 = fan_sprites._bake_ssj5_gokugt_intro_and_cutscenes(root, img_dir / 'ml3-p1', cut_map2)
            self.assertEqual(ssj5['intro_cells'], 1)
            self.assertEqual(ssj5['cutscene_cells'], 2)
            with Image.open(p1_f45 / 'gokugt_inimigo-sheet0.png') as gtim:
                self.assertNotEqual(gtim.getpixel((96, 32)), (255, 0, 0, 255))
            with Image.open(p1_f45 / 'cutscenes_sprite-sheet5.png') as c5:
                self.assertIsNotNone(c5.crop((0, 0, 160, 90)).getbbox())
                self.assertIsNotNone(c5.crop((160, 0, 320, 90)).getbbox())

    def test_spotlight_start_cutscenes_use_real_portraits_and_mane(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            img_dir = root / 'images'
            p1_root = img_dir / 'ml3-p1'
            for fk in ('f1-m1', 'f3-m1', 'f4-m2', 'f15-m1', 'f35-m1'):
                (p1_root / fk).mkdir(parents=True)

            # Fake Gogeta SSJ4 sprite sheet (red hair + skin + dark fur)
            s4 = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
            sd = ImageDraw.Draw(s4)
            sd.rectangle([16, 4, 48, 18], fill=(198, 42, 42, 255))
            sd.rectangle([20, 18, 44, 32], fill=(242, 188, 146, 255))
            sd.rectangle([14, 32, 50, 58], fill=(172, 34, 34, 255))
            s4.save(img_dir / 'gogetassj4_inimigo-sheet0.png')

            cut = Image.new('RGBA', (640, 90), (0, 0, 0, 0))
            cut.save(img_dir / 'cutscenes_sprite-sheet1.png')
            for fk in ('f1-m1', 'f3-m1', 'f4-m2', 'f15-m1', 'f35-m1'):
                cut.save(p1_root / fk / 'cutscenes_sprite-sheet1.png')

            data_doc = {'project': [0] * 28}
            data_doc['project'][3] = [
                ['t60', 9, 0, 0, 0, 0, 0, [
                    ['Idle', 10, True, 1, 0, False, 0, [['images/gogetassj4_inimigo-sheet0.png', 0, 0, 0, 64, 64]]],
                ]],
                ['t267', 9, 0, 0, 0, 0, 0, [
                    ['GokuUi_Intro_Pt1', 10, False, 1, 0, False, 0, [['images/cutscenes_sprite-sheet1.png', 0, 0, 0, 160, 90]]],
                    ['VegettoBlue_Intro_Final', 10, False, 1, 0, False, 0, [['images/cutscenes_sprite-sheet1.png', 0, 160, 0, 160, 90]]],
                    ['GogetaSsj4_Intro_Pt1', 10, False, 1, 0, False, 0, [['images/cutscenes_sprite-sheet1.png', 0, 320, 0, 160, 90]]],
                    ['GohanBeast_Intro_Final', 10, False, 1, 0, False, 0, [['images/cutscenes_sprite-sheet1.png', 0, 480, 0, 160, 90]]],
                    ['GokuUi_Ultimate', 10, False, 1, 0, False, 0, [['images/cutscenes_sprite-sheet1.png', 0, 0, 0, 160, 90]]],
                ]],
            ]
            # Put Ultimate on a non-overlapping cell so GokuUi_Intro_Pt1 is exclusive
            data_doc['project'][3][1][7][-1][7][0][2] = 0
            data_doc['project'][3][1][7][-1][7][0][3] = 0
            data_doc['project'][3][1][7][0][7][0][2] = 0
            # Re-write with disjoint cells to prove Ultimate is NOT overwritten while Intro IS!
            data_doc['project'][3][1][7] = [
                ['GokuUi_Intro_Pt1', 10, False, 1, 0, False, 0, [['images/cutscenes_sprite-sheet1.png', 0, 0, 0, 160, 90]]],
                ['VegettoBlue_Intro_Final', 10, False, 1, 0, False, 0, [['images/cutscenes_sprite-sheet1.png', 0, 160, 0, 160, 90]]],
                ['GogetaSsj4_Intro_Pt1', 10, False, 1, 0, False, 0, [['images/cutscenes_sprite-sheet1.png', 0, 320, 0, 160, 90]]],
                ['GohanBeast_Intro_Final', 10, False, 1, 0, False, 0, [['images/cutscenes_sprite-sheet1.png', 0, 480, 0, 160, 90]]],
            ]
            (root / 'data.js').write_text(json.dumps(data_doc), encoding='utf-8')
            baked_cuts = {
                fk: {'images/cutscenes_sprite-sheet1.png': f'images/ml3-p1/{fk}/cutscenes_sprite-sheet1.png'}
                for fk in ('f1-m1', 'f3-m1', 'f4-m2', 'f15-m1')
            }
            stats = fan_sprites._bake_spotlight_start_cutscenes(root, p1_root, baked_cuts)
            for fk in ('f1-m1', 'f3-m1', 'f4-m2', 'f15-m1'):
                self.assertEqual(stats[fk]['patched_cells'], 1, f'{fk} must bake its start cutscene!')
                self.assertLessEqual(len(stats[fk]['intro_sheets']), 3)
            with Image.open(p1_root / 'f1-m1' / 'cutscenes_sprite-sheet1.png') as c1:
                self.assertIsNotNone(c1.crop((0, 0, 160, 90)).getbbox())
            with Image.open(p1_root / 'f4-m2' / 'cutscenes_sprite-sheet1.png') as c4:
                self.assertIsNotNone(c4.crop((320, 0, 480, 90)).getbbox())

    def test_all_modded_cutscene_types_and_ssj5_assets(self):
        # Verify hand-crafted SSJ5 Goku GT & SSJ5 GOGITO art assets exist at exact dimensions
        repo = Path(__file__).resolve().parent.parent
        for rel, size in (
            ('assets/mod-art/portraits/45-1.png', (40, 56)),
            ('assets/mod-art/portraits/2-4.png', (40, 56)),
            ('assets/mod-art/cutscenes/ssj5_gokugt_charge.png', (160, 90)),
            ('assets/mod-art/cutscenes/ssj5_gokugt_splash.png', (160, 90)),
            ('assets/mod-art/cutscenes/ssj5_gogito_splash.png', (160, 90)),
        ):
            p = repo / rel
            self.assertTrue(p.is_file(), f'Missing art asset: {rel}')
            with Image.open(p) as im:
                self.assertEqual(im.size, size, f'{rel} wrong size {im.size}')
        # Verify _is_start_cutscene_anim now replaces Victory, WinPose, Ultimate, bare GokuUi, VegetaEgo_Intro
        self.assertTrue(fan_sprites._is_start_cutscene_anim('GokuUi', ('GokuUi', 'GokuMUI')))
        self.assertTrue(fan_sprites._is_start_cutscene_anim('GokuUi_Ultimate', ('GokuUi', 'GokuMUI')))
        self.assertTrue(fan_sprites._is_start_cutscene_anim('GogetaBlue_WinPose', ('GogetaBlue_',)))
        self.assertTrue(fan_sprites._is_start_cutscene_anim('VegettoBlue_Vitoria_Pt1', ('VegettoBlue_',)))
        self.assertTrue(fan_sprites._is_start_cutscene_anim('VegetaEgo_Intro', ('VegetaEgo_', 'VegetaEgo')))
        self.assertFalse(fan_sprites._is_start_cutscene_anim('Freeza_Vitoria', ('GokuUi',)))
        # Verify SSJ5 Goku GT renderer uses real charge + splash pixel art
        dummy = Image.new('RGBA', (48, 60), (200, 200, 200, 255))
        f_pt1 = fan_sprites._render_ssj5_cutscene_frame(160, 90, 'GokuGT_Intro_Pt1', 0.5, dummy, dummy)
        f_fin = fan_sprites._render_ssj5_cutscene_frame(160, 90, 'GokuGT_Intro_Final', 0.85, dummy, dummy)
        self.assertEqual(f_pt1.size, (160, 90))
        self.assertEqual(f_fin.size, (160, 90))
        self.assertNotEqual(f_pt1.tobytes(), f_fin.tobytes())

    def test_cutscene_quality_no_opaque_recolor_aspect_preserve_and_case_insensitive(self):
        # 1) _is_start_cutscene_anim must be case-insensitive (GokuGT_ vs GokuGt_, GokuUI vs GokuUi)
        self.assertTrue(fan_sprites._is_start_cutscene_anim('gokugt_intro_pt1', ('GokuGT_',)))
        self.assertTrue(fan_sprites._is_start_cutscene_anim('GokuUI', ('GokuUi',)))
        self.assertTrue(fan_sprites._is_start_cutscene_anim('vegettoblue_vitoria_pt1', ('VegettoBlue_',)))
        # 2) _bake_spotlight_cutscenes must NEVER recolor opaque full-screen t267 frames (sky/opponents stay verbatim!)
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            img_dir = root / 'images'
            p1_root = img_dir / 'ml3-p1'
            img_dir.mkdir(parents=True)
            cut = Image.new('RGBA', (320, 90), (24, 132, 224, 255))
            d = ImageDraw.Draw(cut)
            d.rectangle([160, 0, 319, 89], fill=(224, 118, 32, 255))
            cut.save(img_dir / 'cutscenes_sprite-sheet0.png')
            data_doc = {'project': [0] * 28}
            data_doc['project'][3] = [
                ['t267', 9, 0, 0, 0, 0, 0, [
                    ['GogetaBlue_Pt1', 10, False, 1, 0, False, 0, [['images/cutscenes_sprite-sheet0.png', 0, 0, 0, 160, 90]]],
                    ['GogetaBlue_Ultimate', 10, False, 1, 0, False, 0, [['images/cutscenes_sprite-sheet0.png', 0, 160, 0, 160, 90]]],
                ]],
            ]
            (root / 'data.js').write_text(json.dumps(data_doc), encoding='utf-8')
            cut_map, _ = fan_sprites._bake_spotlight_cutscenes(root, p1_root, mod_data.build_roster_dict())
            self.assertIn('f2-m1', cut_map)
            with Image.open(p1_root / 'f2-m1' / 'cutscenes_sprite-sheet0.png') as cimg:
                # Untouched Ultimate cell stays exact original orange (NOT corrupted by remap_sheet_image!)
                self.assertEqual(cimg.getpixel((240, 45)), (224, 118, 32, 255))
                # Vanilla Pt1 copy stays exact original sky blue until _bake_gogito_cutscenes_into_sheets replaces it!
                self.assertEqual(cimg.getpixel((80, 45)), (24, 132, 224, 255))
        # 3) _render_splash_cutscene_frame handles non-16:9 cells (tall/square) without crashing or distorting
        splash = Image.new('RGBA', (160, 90), (20, 40, 90, 255))
        tall = fan_sprites._render_splash_cutscene_frame(120, 240, splash, (100, 240, 255), (255, 214, 72), 0.5)
        self.assertEqual(tall.size, (120, 240))
        # 4) _render_anime_portrait_cutscene_frame keeps full portrait uncropped inside height (top/bottom margins exist)
        port = Image.new('RGBA', (40, 56), (0, 0, 0, 0))
        ImageDraw.Draw(port).rectangle([6, 4, 34, 52], fill=(242, 188, 146, 255))
        framed = fan_sprites._render_anime_portrait_cutscene_frame(160, 90, port, (100, 240, 255), (255, 214, 72), 0.5, stage='final')
        self.assertEqual(framed.size, (160, 90))
        self.assertNotEqual(framed.getpixel((80, 45)), framed.getpixel((80, 1)), 'Portrait top hair must stay inside frame margin!')


if __name__ == '__main__':
    unittest.main()
