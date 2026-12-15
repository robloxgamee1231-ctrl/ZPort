import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from PIL import Image
from fan_sprites import (
    tint_purple, tint_gogito, build_fan_sprites, build_mod_portraits, patch_select_atlas,
    MOD_FIGHTERS, MOD_PORTRAITS, TINT_FUNCS, CELL_W, CELL_H, STEP_X, STEP_Y, COLS, FIRST_MOD_FRAME, portrait_cell_pos
)

class FanSpriteTests(unittest.TestCase):
    def test_palette_alpha_and_dimensions(self):
        image = Image.new('RGBA', (4, 1))
        pixels = [(0, 200, 255, 255), (255, 150, 100, 255), (50, 50, 50, 255), (0, 0, 255, 0)]
        image.putdata(pixels)
        output = tint_purple(image)
        self.assertEqual(output.size, image.size)
        self.assertNotEqual(output.getpixel((0, 0)), pixels[0])
        self.assertEqual(output.getpixel((1, 0)), pixels[1])
        self.assertEqual(output.getpixel((2, 0)), pixels[2])
        self.assertEqual(output.getpixel((3, 0))[3], 0)

    def test_gogito_palette_alpha_and_skin_preservation(self):
        pixels = [
            (0, 210, 255, 255),   # bright cyan hair/aura -> shifted fusion sheen
            (18, 36, 130, 255),   # dark blue gi -> cosmic violet-navy
            (255, 165, 115, 255), # skin tone -> unchanged
            (50, 50, 50, 255),    # dark gray outline -> unchanged
            (0, 0, 255, 0),       # transparent -> stays transparent
            (255, 150, 10, 255)   # saturated orange/amber trim -> gold
        ]
        image = Image.new('RGBA', (len(pixels), 1))
        image.putdata(pixels)
        output = tint_gogito(image)
        self.assertEqual(output.size, image.size)
        self.assertNotEqual(output.getpixel((0, 0)), pixels[0])
        self.assertNotEqual(output.getpixel((1, 0)), pixels[1])
        self.assertEqual(output.getpixel((2, 0)), pixels[2])
        self.assertEqual(output.getpixel((3, 0)), pixels[3])
        self.assertEqual(output.getpixel((4, 0))[3], 0)
        self.assertNotEqual(output.getpixel((5, 0)), pixels[5])

    def test_mod_portraits_real_pixel_atlas(self):
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            images = root / 'images'
            images.mkdir()
            atlas = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
            # Fill every fighter cell (1..45) with distinct saturated pixels.
            for fid in range(1, 46):
                x0 = (fid % COLS) * STEP_X + 1
                y0 = (fid // COLS) * STEP_Y + 1
                color = (20, 190, 255, 255) if fid in (2, 3) else ((fid * 5) % 255, 160, 220, 255)
                tile = Image.new('RGBA', (CELL_W, CELL_H), color)
                atlas.paste(tile, (x0, y0))
            atlas.save(images / 'personagem_select_sprite-sheet0.png')
            count, placed = build_mod_portraits(root, patch_atlas=True)
            self.assertEqual(count, len(MOD_PORTRAITS))
            self.assertEqual(len(placed), len(MOD_FIGHTERS))
            # Verify frames 46..60 were stamped into the real 1024x1024 select atlas with exact spacing.
            patched_atlas = Image.open(root / 'images' / 'personagem_select_sprite-sheet0.png')
            self.assertEqual(patched_atlas.size, (1024, 1024))
            self.assertEqual(placed[0]['frame'], FIRST_MOD_FRAME)
            self.assertEqual((placed[0]['x'], placed[0]['y']), portrait_cell_pos(46))
            self.assertEqual(placed[-1]['frame'], FIRST_MOD_FRAME + len(MOD_FIGHTERS) - 1)
            # Corner pixel bracket of Gogito frame 46 exists directly inside the game atlas.
            self.assertEqual(patched_atlas.getpixel((placed[0]['x'], placed[0]['y']))[3], 235)
            # Original fighter frame 1 untouched at (43, 1).
            self.assertEqual(patched_atlas.getpixel((43, 1)), (5, 160, 220, 255))
            gogito = Image.open(root / 'mod-portraits' / 'gogito.png')
            self.assertEqual(gogito.size, (CELL_W, CELL_H))
            # Center seam exists on real Gogito pixel-art split portrait.
            self.assertEqual(gogito.getpixel((CELL_W // 2, 0))[3], 210)
            # Corner arcade pixel bracket exists.
            self.assertEqual(gogito.getpixel((0, 0))[3], 235)
            self.assertTrue((root / 'mod-portraits' / 'black-frieza.png').is_file())
            self.assertTrue((root / 'mod-portraits' / 'lol.png').is_file())

    def test_build_fan_sprites_all_15_mods_real_sheets(self):
        import tempfile
        # Representative pixel swatches covering every fighter's base palette + skin/outline/alpha.
        swatches = [
            (240, 198, 165, 255),  # skin
            (12, 12, 16, 255),     # outline
            (40, 190, 255, 255),   # SSJ Blue hair
            (20, 60, 150, 255),    # dark blue gi
            (255, 190, 30, 255),   # gold trim
            (245, 110, 20, 255),   # orange gi
            (245, 245, 248, 255),  # white armor/hair
            (120, 122, 130, 255),  # gray
            (140, 60, 185, 255),   # purple
            (130, 225, 65, 255),   # lime green
            (220, 35, 45, 255),    # crimson red
            (255, 105, 180, 255),  # rose pink
            (0, 0, 0, 0),          # transparent
        ]
        sample = Image.new('RGBA', (len(swatches), 4), (0, 0, 0, 0))
        for i, c in enumerate(swatches):
            for y in range(4):
                sample.putpixel((i, y), c)

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            images = root / 'images'
            images.mkdir()
            # Legacy 10 fusion sheets (gogetassjblue_ & vegettossjblue_)
            for pref in ('gogetassjblue_', 'vegettossjblue_'):
                for kind in ('inimigo-sheet0.png', 'inimigo-sheet1.png', 'jogador-sheet0.png', 'jogador-sheet1.png', 'inimigo-sheet2.png'):
                    sample.save(images / f'{pref}{kind}')
            # Remaining 10 modded fighters' base sheets
            for pref in ('freeza_', 'cooler_', 'gokuui_', 'gokugt_', 'brolyz_', 'gokublackrose_', 'gohanbeast_', 'gokussj_', 'jiren_', 'miraitrunks_'):
                sample.save(images / f'{pref}inimigo-sheet0.png')
            # Minimal select atlas
            atlas = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
            for fid in range(1, 46):
                x0 = (fid % COLS) * STEP_X + 1
                y0 = (fid // COLS) * STEP_Y + 1
                atlas.paste(Image.new('RGBA', (CELL_W, CELL_H), (40, 190, 255, 255)), (x0, y0))
            atlas.save(images / 'personagem_select_sprite-sheet0.png')

            counts, placed = build_fan_sprites(root)
            self.assertEqual(len(counts), len(MOD_FIGHTERS))
            self.assertEqual(len(placed), len(MOD_FIGHTERS))
            self.assertEqual(counts['gogito'], 10)
            self.assertEqual(counts['lol'], 5)
            self.assertEqual(counts['ndx'], 5)
            for mod_id, _, mode, subdir, prefixes, _, _ in MOD_FIGHTERS:
                self.assertGreater(counts[mod_id], 0)
                folder = root / 'fan-sprites' / subdir if subdir else root / 'fan-sprites'
                baked = list(folder.glob(f'{prefixes[0]}*.png'))
                self.assertGreater(len(baked), 0, f'Missing baked sheet for {mod_id}')
                out = Image.open(baked[0])
                self.assertEqual(out.size, sample.size)
                # Transparency preserved
                self.assertEqual(out.getpixel((len(swatches) - 1, 0))[3], 0)
                # Skin preserved exactly & dark outlines tinted cleanly (rich sel-out dark, never blown out!)
                if mode not in ('purple', 'black-frieza', 'golden-cooler', 'void-jiren'):
                    self.assertEqual(out.getpixel((0, 0)), swatches[0], f'{mod_id} altered skin')
                    ol = out.getpixel((1, 0))
                    self.assertEqual(ol[3], 255, f'{mod_id} outline alpha changed')
                    self.assertLessEqual(max(ol[:3]), 42, f'{mod_id} outline became too bright: {ol}')
                # At least one palette swatch actually changed
                changed = sum(1 for i in range(len(swatches) - 1) if out.getpixel((i, 0)) != swatches[i])
                self.assertGreaterEqual(changed, 2, f'{mod_id} barely altered palette')

    def test_pixel_art_sel_out_and_rim_light(self):
        # Build a tiny silhouette with transparent margin so 1px sel-out & top-left rim light can be verified.
        from fan_sprites import _add_pixel_aura, _apply_pixel_rim_light, _tint_pure_black_outlines
        sil = Image.new('RGBA', (40, 56), (0, 0, 0, 0))
        for y in range(16, 40):
            for x in range(14, 26):
                sil.putpixel((x, y), (40, 175, 255, 255))
        # Dark outline pixel inside silhouette
        sil.putpixel((18, 25), (10, 10, 14, 255))
        tinted = _tint_pure_black_outlines(sil, (24, 14, 38))
        self.assertEqual(tinted.getpixel((18, 25)), (24, 14, 38, 255))
        rimmed = _apply_pixel_rim_light(tinted, (128, 246, 255), strength=0.45)
        # Top-left exposed pixel is brightened with cyan rim; interior pixel stays untouched.
        self.assertNotEqual(rimmed.getpixel((14, 16)), (40, 175, 255, 255))
        self.assertEqual(rimmed.getpixel((20, 28)), (40, 175, 255, 255))
        # Portrait sel-out stamps crisp 1px energy contour on empty neighbor pixel (13, 25).
        aura_p = _add_pixel_aura(sil, ((110, 242, 255), (255, 210, 77)), (110, 242, 255))
        self.assertEqual(aura_p.getpixel((13, 25))[:3], (110, 242, 255))
        self.assertEqual(aura_p.getpixel((13, 25))[3], 175)
        self.assertEqual(aura_p.getpixel((0, 0))[3], 235)

    def test_emblems_fx_strips_and_palettes_json(self):
        import json
        import tempfile
        from fan_sprites import PALETTE_SPECS, build_mod_emblems, build_mod_fx_strips, export_mod_palettes_json
        self.assertEqual(len(PALETTE_SPECS), len(MOD_FIGHTERS))
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            e_count = build_mod_emblems(root)
            f_count = build_mod_fx_strips(root)
            p_path = export_mod_palettes_json(root)
            self.assertEqual(e_count, 15)
            self.assertEqual(f_count, 15)
            self.assertTrue(p_path.is_file())
            pal = json.loads(p_path.read_text(encoding='utf-8'))
            self.assertEqual(len(pal), 15)
            for mod_id, *_ in MOD_FIGHTERS:
                em = root / 'mod-emblems' / f'{mod_id}.png'
                fx = root / 'mod-fx' / f'{mod_id}.png'
                self.assertTrue(em.is_file(), f'missing emblem {mod_id}')
                self.assertTrue(fx.is_file(), f'missing fx strip {mod_id}')
                with Image.open(em) as im:
                    self.assertEqual(im.size, (24, 24))
                    self.assertEqual(im.mode, 'RGBA')
                    self.assertGreater(sum(1 for p in im.get_flattened_data() if p[3] > 0), 80)
                with Image.open(fx) as im:
                    self.assertEqual(im.size, (128, 32))
                    self.assertEqual(im.mode, 'RGBA')
                    # Verify all 4 animation frames contain distinct energy pixels.
                    frames = [list(im.crop((i * 32, 0, (i + 1) * 32, 32)).get_flattened_data()) for i in range(4)]
                    self.assertGreater(sum(1 for p in frames[0] if p[3] > 0), 40)
                    self.assertNotEqual(frames[0], frames[1], f'static fx strip for {mod_id}')
                self.assertIn(mod_id, pal)
                self.assertIn('primary', pal[mod_id])
                self.assertEqual(pal[mod_id]['emblemFile'], f'mod-emblems/{mod_id}.png')
                self.assertEqual(pal[mod_id]['fxStrip'], f'mod-fx/{mod_id}.png')
                self.assertEqual(pal[mod_id]['fxFrames'], 4)

if __name__ == '__main__':
    unittest.main()
