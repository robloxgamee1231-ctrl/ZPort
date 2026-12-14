import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from PIL import Image
from fan_sprites import tint_purple, tint_gogito, build_mod_portraits, MOD_PORTRAITS, CELL_W, CELL_H, STEP_X, STEP_Y, COLS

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
            count = build_mod_portraits(root)
            self.assertEqual(count, len(MOD_PORTRAITS))
            gogito = Image.open(root / 'mod-portraits' / 'gogito.png')
            self.assertEqual(gogito.size, (CELL_W, CELL_H))
            # Center seam exists on real Gogito pixel-art split portrait.
            self.assertEqual(gogito.getpixel((CELL_W // 2, 0))[3], 210)
            self.assertTrue((root / 'mod-portraits' / 'black-frieza.png').is_file())
            self.assertTrue((root / 'mod-portraits' / 'lol.png').is_file())

if __name__ == '__main__':
    unittest.main()
