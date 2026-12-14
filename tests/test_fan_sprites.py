import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from PIL import Image
from fan_sprites import tint_purple, tint_gogito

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

if __name__ == '__main__':
    unittest.main()
