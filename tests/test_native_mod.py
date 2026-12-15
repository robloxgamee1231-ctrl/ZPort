"""Unit tests for build-time Construct 2 data.js modder native_mod.py (45x3 + JUS Crossovers)."""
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
    t240_frames = [['images/personagem_select_sprite-sheet0.png', 0, (i % 24) * 42 + 1, (i // 24) * 58 + 1, 40, 56, 1, 0.5, 0.5, [], [], 0] for i in range(46)]
    types.append(['t240', 9, 0, 0, 0, 0, 0, [
        ['Default', 0, False, 1, 0, False, 0, list(t240_frames)],
        ['JogadorSelecionado', 0, False, 1, 0, False, 1, list(t240_frames)],
    ], [], False, False, 100240])
    t247_frames = [['images/personagem_select_sprite-sheet0.png', 0, i * 42 + 1, 1, 40, 56, 1, 0.5, 0.5, [], [], 0] for i in range(45)]
    types.append(['t247', 9, 0, 0, 0, 0, 0, [['Default', 0, False, 1, 0, False, 0, t247_frames]]])
    types.append(['t267', 9, 0, 0, 0, 0, 0, [
        ['GokuUi_Ultimate', 0, False, 1, 0, False, 0, [['images/cutscenes_1.png', 0, 0, 0, 200, 120]]],
        ['GogetaBlue_Ultimate', 0, False, 1, 0, False, 0, [['images/cutscenes_1.png', 0, 200, 0, 200, 120]]],
    ]])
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
    types.append(['t236', 9, 0, 0, 0, 0, 0, [['GokuUi', 0, False, 1, 0, False, 0, []], ['Tienshinhan', 0, False, 1, 0, False, 0, []]]])
    sheets = [[
        'VARIAVEIS',
        [
            [1, 'SelecionarIdioma', 0, 0],
            [1, 'QUANTIDADE_DE_MOEDAS', 0, 0],
            [1, 'PONTOS_DE_LUTA', 0, 0],
            [1, 'Kamehameha_Dano', 0, 0],
        ],
    ]]
    t240_inst = [[294.0, 510.0, 0, 68.0, 96.0, 0, 0, 1, 0, 0, 0], 0, 501, [], [], [0, 'Default', 1, 1]]
    credit_inst = [[540.0, 560.0, 0, 200.0, 24.0, 0, 0, 1, 0, 0, 0], 1, 502, [], [], ['v1.4.2']]
    layouts = [
        ['Menu Inicial', 1084, 580, False, None, 0, [['UI', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, [credit_inst]]]],
        ['Nova Selecao De Personagens', 1084, 580, False, None, 0, [['SP_HUD', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, [t240_inst]]]],
        ['Torneio'], ['Loja'], ['Hud Config'],
    ]
    return {'project': [0, 0, 0, types, 0, layouts, sheets]}


class NativeModTest(unittest.TestCase):
    def test_apply_native_mods_patches_t240_t247_t236_t414_menu_and_fx(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            data_path = root / 'data.js'
            data_path.write_text(json.dumps(_make_fake_data_js()), encoding='utf-8')
            placed = [{'frame': c, 'x': (c % 24) * 42 + 1, 'y': (c // 24) * 58 + 1, 'w': 40, 'h': 56} for c in range(46, 205)]

            report = native_mod.apply_native_mods(root, placed_frames=placed)
            self.assertTrue(report['english_default']['patched'])
            self.assertEqual(report['overdrive_globals']['tuned_count'], 2)
            self.assertEqual(report['native_select']['added_frames'], 159)
            self.assertEqual(report['native_select']['t240_frames'], 205)
            self.assertTrue(report['hud_faceset']['patched'])
            self.assertEqual(report['hud_faceset']['after_frames'], 204)
            self.assertEqual(report['preview_anims_added'], 6)
            self.assertEqual(report['t414_crossover_slots'], 6)
            self.assertTrue(report['menu_credit']['patched'])
            self.assertEqual(report['mod_moves_fighters'], 45)
            self.assertEqual(report['fx_asset_types'], 3)
            self.assertGreaterEqual(report['mod_moves_total_chains'], 90)

            patched = json.loads(data_path.read_text(encoding='utf-8'))
            types = patched['project'][3]
            t240 = next(t for t in types if t[0] == 't240')
            self.assertEqual(len(t240[7][0][7]), 205)
            self.assertEqual(len(t240[7][1][7]), 205)
            t247 = next(t for t in types if t[0] == 't247')
            self.assertEqual(len(t247[7][0][7]), 204)
            t236 = next(t for t in types if t[0] == 't236')
            self.assertEqual(len(t236[7]), 8)
            for name in ('Naruto', 'Genos', 'Saitama', 'Ichigo', 'Sasuke', 'Gojo'):
                anim = next(a for a in t236[7] if a[0] == name)
                self.assertEqual(len(anim[7]), 8)
                self.assertEqual(anim[7][0][0], 'images/crossover_previews-sheet0.png')

            t414_idx, t414 = next((i, t) for i, t in enumerate(types) if t[0] == 't414')
            self.assertEqual(len(t414[7][0][7]), 24)
            sel_lay = patched['project'][5][1]
            hud_insts = sel_lay[6][0][14]
            xo_insts = [ins for ins in hud_insts if ins[1] == t414_idx]
            self.assertEqual(len(xo_insts), 6)
            self.assertEqual(len({ins[2] for ins in xo_insts}), 6)
            self.assertEqual([ins[5][2] for ins in xo_insts], [0, 4, 8, 12, 16, 20])
            self.assertIn('Made and ported by ndx', patched['project'][5][0][6][0][14][0][5][0])

            manifest = json.loads((root / 'mod-moves.json').read_text(encoding='utf-8'))
            self.assertEqual(manifest['fighters']['t56']['baseHair'], 'blue')
            self.assertIn('t303', manifest['fighters']['t56']['fxTypes'])

            fx_cat = json.loads((root / 'fx-assets.json').read_text(encoding='utf-8'))
            self.assertEqual(fx_cat['fx_type_count'], 3)


if __name__ == '__main__':
    unittest.main()
