"""Unit tests for native_mod.py (NDX Overdrive 45x3 Edition)."""
from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import mod_data
import native_mod


def _make_fake_data_js() -> dict:
    types = []
    # t240 Character Select (46 frames: Random + 45 fighters)
    t240_frames = [[f'images/personagem_select_sprite-sheet0.png', 0, (i % 24) * 42 + 1, (i // 24) * 58 + 1, 40, 56] for i in range(46)]
    types.append(['t240', 9, 0, 0, 0, 0, 0, [['Default', 0, False, 1, 0, False, 0, t240_frames]]])
    # t247 HUD faceset (45 frames)
    t247_frames = [[f'images/personagem_select_sprite-sheet0.png', 0, i * 42 + 1, 1, 40, 56] for i in range(45)]
    types.append(['t247', 9, 0, 0, 0, 0, 0, [['Default', 0, False, 1, 0, False, 0, t247_frames]]])
    # t267 cutscenes
    types.append(['t267', 9, 0, 0, 0, 0, 0, [
        ['GokuUi_Ultimate', 0, False, 1, 0, False, 0, [['images/cutscenes_1.png', 0, 0, 0, 200, 120]]],
        ['GogetaBlue_Ultimate', 0, False, 1, 0, False, 0, [['images/cutscenes_1.png', 0, 200, 0, 200, 120]]],
    ]])
    # All 45 fighters (t55..t99)
    for f in mod_data.build_roster_dict()['fighters']:
        types.append([f['type'], 9, 0, 0, 0, 0, 0, [
            ['Idle', 0, False, 1, 0, False, 0, [[f"images/{f['prefix']}-sheet0.png", 0, 0, 0, 64, 64]]],
            ['Special1', 0, False, 1, 0, False, 0, [[f"images/{f['prefix']}-sheet0.png", 0, 0, 0, 64, 64]]],
            ['Ultimate1', 0, False, 1, 0, False, 0, [[f"images/{f['prefix']}-sheet0.png", 0, 0, 0, 64, 64]]],
        ]])
    sheets = [[
        'VARIAVEIS',
        [
            [1, 'SelecionarIdioma', 0, 0],
            [1, 'QUANTIDADE_DE_MOEDAS', 0, 0],
            [1, 'PONTOS_DE_LUTA', 0, 0],
            [1, 'Kamehameha_Dano', 0, 0],
        ],
    ]]
    types.append(['t236', 9, 0, 0, 0, 0, 0, [['GokuUi', 0, False, 1, 0, False, 0, []], ['Tienshinhan', 0, False, 1, 0, False, 0, []]]])
    layouts = [['Menu Inicial'], ['Nova Selecao De Personagens'], ['Torneio'], ['Loja'], ['Hud Config']]
    return {'project': [0, 0, 0, types, 0, layouts, sheets]}


class NativeModTest(unittest.TestCase):
    def test_apply_native_mods_patches_english_overdrive_and_45_fighter_manifest(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            data_path = root / 'data.js'
            data_path.write_text(json.dumps(_make_fake_data_js()), encoding='utf-8')

            report = native_mod.apply_native_mods(root)
            self.assertTrue(report['english_default']['patched'])
            self.assertEqual(report['english_default']['new'], 1)
            self.assertEqual(report['overdrive_globals']['tuned_count'], 2)
            self.assertEqual(report['preview_anim_count'], 2)
            self.assertIn('Torneio', report['layouts'])
            self.assertIn('Loja', report['layouts'])
            self.assertEqual(report['native_select']['t240_frames'], 46)
            self.assertEqual(report['native_select']['roster_fighters'], 45)
            self.assertEqual(report['native_select']['roster_forms'], 135)
            self.assertEqual(report['hud_faceset']['after_frames'], 45)
            self.assertEqual(report['mod_moves_fighters'], 45)
            self.assertEqual(report['mod_moves_total_anims'], 135)

            patched = json.loads(data_path.read_text(encoding='utf-8'))
            vars_list = patched['project'][6][0][1]
            by_name = {v[1]: v[3] for v in vars_list}
            self.assertEqual(by_name['SelecionarIdioma'], 1)
            self.assertEqual(by_name['QUANTIDADE_DE_MOEDAS'], 999999)
            self.assertEqual(by_name['PONTOS_DE_LUTA'], 9999)

            manifest = json.loads((root / 'mod-moves.json').read_text(encoding='utf-8'))
            self.assertIn('GokuUi_Ultimate', manifest['fighters']['t55']['cutscenes'])
            self.assertIn('GogetaBlue_Ultimate', manifest['fighters']['t56']['cutscenes'])


if __name__ == '__main__':
    unittest.main()
