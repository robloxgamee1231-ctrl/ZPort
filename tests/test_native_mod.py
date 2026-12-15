import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fan_sprites import MOD_FIGHTERS
from native_mod import MOD_DATA_MAP, SELECT_ATLAS_REF, apply_native_mods


def _make_frame(sheet: str, byte_size: int, x: int = 1, y: int = 1, w: int = 40, h: int = 56):
    return [sheet, byte_size, x, y, w, h, 0, 0.5, 0.5, [], [], 0]


def _make_fixture_data():
    t240_anims = []
    for name in ('Default', 'Anim2', 'Anim3', 'Anim4', 'Anim5', 'Anim6', 'Anim7', 'Anim8'):
        frames = [_make_frame(SELECT_ATLAS_REF, 1000, (i % 24) * 42 + 1, (i // 24) * 58 + 1) for i in range(46)]
        t240_anims.append([name, 0, False, 1, 0, False, 123, frames])

    # t247 starts with 45 frames: 42 in hud_faceset_sprite-sheet0.png + 3 reusing personagem_select_sprite-sheet0.png
    t247_frames = [_make_frame('images/hud_faceset_sprite-sheet0.png', 500) for _ in range(42)] + [
        _make_frame(SELECT_ATLAS_REF, 1000, 127, 1) for _ in range(3)
    ]

    t56_anims = [
        ['Idle', 0, False, 1, 0, False, 1, [_make_frame('images/gogetassjblue_inimigo-sheet0.png', 200)]],
        ['Special_Kamehameha', 0, False, 12, 0, False, 2, [_make_frame('images/gogetassjblue_inimigo-sheet0.png', 200)]],
        ['UltimateAttack', 0, False, 10, 0, False, 3, [_make_frame('images/gogetassjblue_inimigo-sheet0.png', 200)]],
        ['Intro_Fusion', 0, False, 8, 0, False, 4, [_make_frame('images/gogetassjblue_inimigo-sheet0.png', 200)]],
        ['Victory_Pose', 0, False, 6, 0, False, 5, [_make_frame('images/gogetassjblue_inimigo-sheet0.png', 200)]],
    ]
    t267_anims = [
        ['GogetaBlue_Ultimate', 0, False, 1, 0, False, 10, [_make_frame('images/cs.png', 300)]],
        ['Freeza_Intro', 0, False, 1, 0, False, 11, [_make_frame('images/cs.png', 300)]],
    ]
    types = [
        ['t56', 0, False, [], 0, False, None, t56_anims],
        ['t89', 0, False, [], 0, False, None, [['Special_DeathBeam', 0, False, 14, 0, False, 6, []]]],
        ['t240', 0, False, [], 0, False, None, t240_anims],
        ['t247', 0, False, [], 0, False, None, [['Default', 0, False, 1, 0, False, 20, t247_frames]]],
        ['t267', 0, False, [], 0, False, None, t267_anims],
    ]
    # Nested global variable inside a group list inside VARIAVEIS
    events = [
        ['VARIAVEIS', [
            ['Group', [1, 'SelecionarIdioma', 0, 0, False, False, 99, False]],
            [1, 'Kamehameha_Dano', 0, 0, False, False, 100, False],
            [1, 'UltimateDoJogador', 0, 0, False, False, 101, False],
        ]],
    ]
    return {'c2dictionary': True, 'project': [None, None, None, types, [], [], events]}


class NativeModTests(unittest.TestCase):
    def test_mod_data_map_covers_all_fighters(self):
        self.assertEqual(len(MOD_DATA_MAP), len(MOD_FIGHTERS))
        for mod_id, *_ in MOD_FIGHTERS:
            self.assertIn(mod_id, MOD_DATA_MAP)
            self.assertTrue(MOD_DATA_MAP[mod_id]['playerTypes'])
            self.assertTrue(MOD_DATA_MAP[mod_id]['cutscenePrefixes'])

    def test_apply_native_mods_patches_t240_t247_english_and_manifest(self):
        placed = [
            {'frame': 46 + i, 'mod_id': mod_id, 'x': (i * 42) % 1000, 'y': 117, 'w': 40, 'h': 56}
            for i, (mod_id, *_) in enumerate(MOD_FIGHTERS)
        ]
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            images = root / 'images'
            images.mkdir()
            atlas = images / 'personagem_select_sprite-sheet0.png'
            atlas.write_bytes(b'PNGDATA' * 1000)
            expected_bytes = atlas.stat().st_size

            data_path = root / 'data.js'
            data_path.write_text(json.dumps(_make_fixture_data()), encoding='utf-8')

            report = apply_native_mods(root, placed)
            expected_count = len(MOD_FIGHTERS)
            expected_frames = 46 + expected_count
            self.assertEqual(report['native_select']['added_frames'], expected_count)
            self.assertEqual(report['native_select']['atlas_bytes'], expected_bytes)
            self.assertEqual(len(report['native_select']['t240_anims']), 8)
            self.assertTrue(all(v == expected_frames for v in report['native_select']['t240_anims'].values()))

            self.assertTrue(report['hud_faceset']['patched'])
            self.assertEqual(report['hud_faceset']['before_frames'], 45)
            self.assertEqual(report['hud_faceset']['after_frames'], expected_frames)
            self.assertEqual(report['hud_faceset']['appended_frames'], expected_count)
            self.assertEqual(report['hud_faceset']['updated_atlas_refs'], 3)

            self.assertTrue(report['english_default']['patched'])
            self.assertEqual(report['english_default']['old'], 0)
            self.assertEqual(report['english_default']['new'], 1)

            self.assertEqual(report['mod_moves_fighters'], expected_count)
            self.assertTrue((root / 'mod-moves.json').is_file())
            self.assertTrue((root / 'native-mod-report.json').is_file())

            # Reload patched data.js and verify mutations persisted cleanly.
            patched = json.loads(data_path.read_text(encoding='utf-8'))
            types = {t[0]: t for t in patched['project'][3]}
            for anim in types['t240'][7]:
                self.assertEqual(len(anim[7]), expected_frames)
                self.assertEqual(anim[7][0][1], expected_bytes)
                self.assertEqual(anim[7][46][2], placed[0]['x'])
                self.assertEqual(anim[7][expected_frames - 1][1], expected_bytes)
            t247_fr = types['t247'][7][0][7]
            self.assertEqual(len(t247_fr), expected_frames)
            self.assertEqual(t247_fr[44][1], expected_bytes)
            self.assertEqual(t247_fr[46][2], placed[0]['x'])
            lang_node = patched['project'][6][0][1][0][1]
            self.assertEqual(lang_node[3], 1)

            moves = json.loads((root / 'mod-moves.json').read_text(encoding='utf-8'))
            self.assertIn('Special_Kamehameha', moves['gogito']['specials'])
            self.assertEqual(moves['gogito']['animMeta']['t56:Special_Kamehameha']['speed'], 12.0)
            self.assertIn('UltimateAttack', moves['gogito']['ultimates'])
            self.assertIn('Intro_Fusion', moves['gogito']['intros'])
            self.assertIn('Victory_Pose', moves['gogito']['victories'])
            self.assertIn('GogetaBlue_Ultimate', moves['gogito']['nativeCutscenes'])
            self.assertIn('Freeza_Intro', moves['black-frieza']['nativeCutscenes'])
            self.assertEqual(report['combat_globals']['Kamehameha_Dano'], 0)
            self.assertEqual(report['combat_globals']['UltimateDoJogador'], 0)


    def test_bad_t240_schema_raises(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'images').mkdir()
            (root / 'images' / 'personagem_select_sprite-sheet0.png').write_bytes(b'1234')
            bad = {'project': [None, None, None, [['t240', 0, False, [], 0, False, None, [['Default', 0, False, 1, 0, False, 1, []]]]], [], [], []]}
            (root / 'data.js').write_text(json.dumps(bad), encoding='utf-8')
            with self.assertRaises(ValueError):
                apply_native_mods(root, [{'x': 1, 'y': 1, 'w': 40, 'h': 56}])


if __name__ == '__main__':
    unittest.main()
