import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from PIL import Image
from fan_sprites import tint_purple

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

if __name__ == '__main__':
    unittest.main()
