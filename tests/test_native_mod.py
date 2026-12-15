"""Unit tests for native_mod.py (NDX Overdrive 45x3 Edition with fx-assets.json & multi-part chains)."""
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
    t240_frames = [[f'images/personagem_select_sprite-sheet0.png', 0, (i % 24) * 42 + 1, (i // 24) * 58 + 1, 40, 56] for i in range(46)]
    types.append(['t240', 9, 0, 0, 0, 0, 0, [['Default', 0, False, 1, 0, False, 0, t240_frames]]])
    t247_frames = [[f'images/personagem_select_sprite-sheet0.png', 0, i * 42 + 1, 1, 40, 56] for i in range(45)]
    types.append(['t247', 9, 0, 0, 0, 0, 0, [['Default', 0, False, 1, 0, False, 0, t247_frames]]])
    types.append(['t267', 9, 0, 0, 0, 0, 0, [
        ['GokuUi_Ultimate', 0, False, 1, 0, False, 0, [['images/cutscenes_1.png', 0, 0, 0, 200, 120]]],
        ['GogetaBlue_Ultimate', 0, False, 1, 0, False, 0, [['images/cutscenes_1.png', 0, 200, 0, 200, 120]]],
    ]])
    # Real C2 FX types + UI/enemy sprites that MUST be excluded from fx-assets.json
    types.append(['t301', 9, 0, 0, 0, 0, 0, [['Kamehameha_Loop', 15, True, 1, 0, False, 0, [['images/kamehameha_beam-sheet0.png', 0, 0, 0, 128, 64]] * 4]]])
    types.append(['t302', 9, 0, 0, 0, 0, 0, [['Aura_Charge', 12, True, 1, 0, False, 0, [['images/energia_aura-sheet0.png', 0, 0, 0, 96, 96]] * 3]]])
    types.append(['t303', 9, 0, 0, 0, 0, 0, [['Slash_Gogeta', 18, False, 1, 0, False, 0, [['images/gogetassjblue_slash-sheet0.png', 0, 0, 0, 64, 64]] * 2]]])
    types.append(['t275', 9, 0, 0, 0, 0, 0, [['Default', 10, False, 1, 0, False, 0, [['images/narradorbattle_texts_sprite-sheet0.png', 0, 0, 0, 64, 64]]]]])
    types.append(['t281', 9, 0, 0, 0, 0, 0, [['Default', 10, False, 1, 0, False, 0, [['images/brolydbs_giganticimpact_button_sprite-sheet0.png', 0, 0, 0, 64, 64]]]]])
    types.append(['t268', 9, 0, 0, 0, 0, 0, [['Full', 10, False, 1, 0, False, 0, [['images/sparking_icon_jogador_sprite-sheet0.png', 0, 0, 0, 64, 64]]]]])
    types.append(['t306', 9, 0, 0, 0, 0, 0, [['Hakai', 15, False, 1, 0, False, 0, [['images/bigbang_attack_inimigo_sprite-sheet0.png', 0, 0, 0, 64, 64]]]]])
    for f in mod_data.build_roster_dict()['fighters']:
        types.append([f['type'], 9, 0, 0, 0, 0, 0, [
            ['Idle', 10, True, 1, 0, False, 0, [[f"images/{f['prefix']}-sheet0.png", 0, 0, 0, 64, 64]]],
            ['Special_GodPunisher_Pt1', 12, False, 1, 0, False, 0, [[f"images/{f['prefix']}-sheet0.png", 0, 0, 0, 64, 64]] * 3],
            ['Special_GodPunisher_Pt2', 12, False, 1, 0, False, 0, [[f"images/{f['prefix']}-sheet0.png", 0, 0, 0, 64, 64]] * 4],
            ['Special_GodPunisher_Final', 10, False, 1, 0, False, 0, [[f"images/{f['prefix']}-sheet0.png", 0, 0, 0, 64, 64]] * 5],
            ['Ultimate_BigBangKamehameha_Pt1', 12, False, 1, 0, False, 0, [[f"images/{f['prefix']}-sheet0.png", 0, 0, 0, 64, 64]] * 4],
            ['Ultimate_BigBangKamehameha_Final', 10, False, 1, 0, False, 0, [[f"images/{f['prefix']}-sheet0.png", 0, 0, 0, 64, 64]] * 6],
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
    def test_apply_native_mods_exports_fx_assets_and_multipart_chains(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            data_path = root / 'data.js'
            data_path.write_text(json.dumps(_make_fake_data_js()), encoding='utf-8')

            report = native_mod.apply_native_mods(root)
            self.assertTrue(report['english_default']['patched'])
            self.assertEqual(report['overdrive_globals']['tuned_count'], 2)
            self.assertEqual(report['mod_moves_fighters'], 45)
            self.assertEqual(report['fx_asset_types'], 3)
            self.assertGreaterEqual(report['mod_moves_total_chains'], 90)

            manifest = json.loads((root / 'mod-moves.json').read_text(encoding='utf-8'))
            t56 = manifest['fighters']['t56']
            self.assertEqual(t56['baseHair'], 'blue')
            self.assertIn('t303', t56['fxTypes'])
            gp = next(c for c in t56['chains'] if c['base'] == 'Special_GodPunisher')
            self.assertEqual([p[0] for p in gp['parts']], ['Special_GodPunisher_Pt1', 'Special_GodPunisher_Pt2', 'Special_GodPunisher_Final'])
            self.assertEqual(gp['frames'], 12)
            ult = next(c for c in t56['chains'] if c['base'] == 'Ultimate_BigBangKamehameha')
            self.assertIn('beam', ult['assets'])

            fx_cat = json.loads((root / 'fx-assets.json').read_text(encoding='utf-8'))
            self.assertEqual(fx_cat['fx_type_count'], 3)
            self.assertEqual(fx_cat['categories']['beams'][0]['type'], 't301')
            self.assertEqual(fx_cat['categories']['auras'][0]['type'], 't302')
            self.assertEqual(fx_cat['categories']['slashes'][0]['type'], 't303')


if __name__ == '__main__':
    unittest.main()
