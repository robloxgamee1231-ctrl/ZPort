"""Unit tests for build-time Construct 2 source modder native_mod.py (Modded Legends 3 — pure 45x3)."""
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
    # Real Menu Inicial logo sprite type (index 3)
    types.append(['t_logo', 9, 0, 0, 0, 0, 0, [['Default', 0, False, 1, 0, False, 0, [['images/menu_logo-sheet0.png', 100, 0, 0, 512, 184, 1, 0.5, 0.5, [], [], 0]]]]])
    # Real Menu Inicial text credit type (index 4)
    types.append(['t_txt', 10, 0, 0, 0, 0, 0, []])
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
            [1, 'Gogeta_Desbloqueado', 0, 0],
            [1, 'Kamehameha_Dano', 0, 0],
        ],
    ]]
    logo_inst = [[542.0, 140.0, 0, 512.0, 184.0, 0, 0, 1, 0, 0, 0], 3, 501, [], [], [0, 'Default', 0, 1]]
    credit_inst = [[540.0, 560.0, 0, 200.0, 24.0, 0, 0, 1, 0, 0, 0], 4, 502, [], [], ['Z Legends 3 v2.6']]
    layouts = [
        ['Menu Inicial', 1084, 580, False, None, 0, [['UI', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, [logo_inst, credit_inst]]]],
        ['Nova Selecao De Personagens'], ['Torneio'], ['Loja'], ['Hud Config'],
    ]
    project = [0] * 28
    project[3] = types
    project[5] = layouts
    project[6] = sheets
    project[26] = 'Z Legends 3'
    return {'project': project}


class NativeModTest(unittest.TestCase):
    def test_apply_native_mods_patches_title_logo_c2runtime_t240_t247_and_fx(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            img_dir = root / 'images'
            img_dir.mkdir(parents=True)
            old_logo = Image.new('RGBA', (512, 184), (255, 0, 0, 255))
            ImageDraw.Draw(old_logo).rectangle([0, 0, 100, 50], fill=(255, 255, 0, 255))
            old_logo.save(img_dir / 'menu_logo-sheet0.png')

            (root / 'c2runtime.js').write_text('cr.getProjectName=function(){return "Z Legends 3";};', encoding='utf-8')
            data_path = root / 'data.js'
            data_path.write_text(json.dumps(_make_fake_data_js()), encoding='utf-8')
            placed = [{'frame': c, 'x': (c % 24) * 42 + 1, 'y': (c // 24) * 58 + 1, 'w': 40, 'h': 56} for c in range(46, 181)]

            report = native_mod.apply_native_mods(root, placed_frames=placed)
            self.assertEqual(report['project_title']['new_title'], 'Modded Legends 3')
            self.assertGreaterEqual(report['project_title']['rewrites'], 2)
            self.assertTrue(report['menu_logo']['patched'])
            self.assertEqual(len(report['menu_logo']['targets']), 1)
            self.assertTrue(report['c2runtime_patch']['patched'])
            self.assertTrue(report['english_default']['patched'])
            self.assertEqual(report['overdrive_globals']['tuned_count'], 2)
            self.assertEqual(report['overdrive_globals']['unlocked_count'], 1)
            self.assertEqual(report['native_select']['added_frames'], 135)
            self.assertEqual(report['native_select']['t240_frames'], 181)
            self.assertTrue(report['hud_faceset']['patched'])
            self.assertEqual(report['hud_faceset']['after_frames'], 180)
            self.assertEqual(report['mod_moves_fighters'], 45)
            self.assertEqual(report['fx_asset_types'], 3)

            # Confirm data.js has ZERO t414 crossover object and clean title!
            patched = json.loads(data_path.read_text(encoding='utf-8'))
            self.assertEqual(patched['project'][26], 'Modded Legends 3')
            self.assertIn('Modded Legends 3', patched['project'][5][0][6][0][14][1][5][0])
            self.assertFalse(any(t[0] == 't414' for t in patched['project'][3]))
            self.assertEqual(len(next(t for t in patched['project'][3] if t[0] == 't240')[7][0][7]), 181)
            self.assertEqual(len(next(t for t in patched['project'][3] if t[0] == 't247')[7][0][7]), 180)
            self.assertEqual(len(next(t for t in patched['project'][3] if t[0] == 't236')[7]), 2)

            # Confirm dedicated t_ml3_logo sprite was appended (ZERO shifted type indices!)
            self.assertEqual(patched['project'][3][-1][0], 't_ml3_logo')
            self.assertEqual(patched['project'][3][-1][7][0][7][0][0], 'images/modded_legends_3_logo.png')
            self.assertTrue((img_dir / 'modded_legends_3_logo.png').is_file())

            # Confirm c2runtime.js itself was patched cleanly
            rt_src = (root / 'c2runtime.js').read_text(encoding='utf-8')
            self.assertIn('Modded Legends 3', rt_src)
            self.assertNotIn('"Z Legends 3"', rt_src)
            self.assertTrue((root / 'menu-inspect.json').is_file())

    def test_t229_free_battle_preserved_and_p1_inimigo_repointed_only_for_player1(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            img_dir = root / 'images'
            (img_dir / 'ml3-p1' / 'f1-m1').mkdir(parents=True)
            atlas = Image.new('RGBA', (1024, 512), (0, 0, 0, 0))
            d = ImageDraw.Draw(atlas)
            # Frame 0 (FREE BATTLE button, green) — MUST remain 100% untouched!
            d.rectangle([1, 1, 286, 126], fill=(0, 200, 0, 255))
            atlas.save(img_dir / 'hud_botoes_sprite-sheet0.png')
            (img_dir / 'ml3-p1' / 'f1-m1' / 'gokuui_inimigo-sheet0.png').write_bytes(b'MOD123456')
            (root / 'mod-roster.json').write_text(json.dumps({
                'bakedStats': {'overwritten_files': []},
                'p1RepointMap': {'t55': {'images/gokuui_inimigo-sheet0.png': 'images/ml3-p1/f1-m1/gokuui_inimigo-sheet0.png'}},
            }), encoding='utf-8')

            t229 = ['t229', 9, 0, 0, 0, 0, 0, [
                ['MenuInicial_Botoes_Ingles', 0, False, 1, 0, False, 0, [
                    ['images/hud_botoes_sprite-sheet0.png', 100, 1, 1, 286, 126, 1, 0.5, 0.5, [], [], 0],
                ]],
            ]]
            t0_cpu = ['t0', 9, 0, 0, 0, 0, 0, [['Idle', 10, True, 1, 0, False, 0, [['images/gokuui_inimigo-sheet0.png', 50, 0, 0, 64, 64]]]]]
            t55_p1 = ['t55', 9, 0, 0, 0, 0, 0, [['Idle', 10, True, 1, 0, False, 0, [['images/gokuui_inimigo-sheet0.png', 50, 0, 0, 64, 64]]]]]
            free_battle = [[235.7, 103.2, 0, 484.5, 213.5, 0, 0, 1, 0, 0, 0], 0, 101, [], [], [0, 'MenuInicial_Botoes_Ingles', 0, 1]]
            project = [0] * 28
            project[3] = [t229, t0_cpu, t55_p1]
            project[5] = [['Menu Inicial', 1084, 580, False, None, 0, [['MI_Menu Principal', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, [free_battle]]]]]
            project[6] = []
            project[26] = 'Z Legends 3'

            (root / 'data.js').write_text(json.dumps({'project': project}), encoding='utf-8')
            (root / 'c2runtime.js').write_text('var r={};', encoding='utf-8')
            report = native_mod.apply_native_mods(root, placed_frames=[])
            self.assertTrue(report['menu_logo']['patched'])
            self.assertTrue(report['menu_logo']['free_battle_preserved'])
            self.assertEqual(report['sheet_size_sync']['p1_frames_repointed'], 1)

            with Image.open(img_dir / 'hud_botoes_sprite-sheet0.png') as after:
                # FREE BATTLE button MUST stay 100% original green!
                self.assertEqual(after.getpixel((50, 40)), (0, 200, 0, 255))

            out = json.loads((root / 'data.js').read_text(encoding='utf-8'))
            # CPU t0 stays on vanilla inimigo sheet; Player 1 t55 repoints to modded ml3-p1 sheet!
            self.assertEqual(out['project'][3][1][7][0][7][0][0], 'images/gokuui_inimigo-sheet0.png')
            self.assertEqual(out['project'][3][2][7][0][7][0][0], 'images/ml3-p1/f1-m1/gokuui_inimigo-sheet0.png')
            self.assertEqual(out['project'][3][2][7][0][7][0][1], 9)
            # Dedicated t_ml3_logo sprite appended cleanly to MI_Menu Principal
            self.assertEqual(out['project'][3][-1][0], 't_ml3_logo')
            menu_insts = out['project'][5][0][6][0][14]
            self.assertEqual(len(menu_insts), 2)
            self.assertEqual(menu_insts[-1][1], 3)


if __name__ == '__main__':
    unittest.main()
