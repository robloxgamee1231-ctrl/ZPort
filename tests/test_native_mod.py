"""Unit tests for build-time Construct 2 source modder native_mod.py (Z Legends 3 — pure 45x3)."""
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
        anims = [
            ['Idle', 10, True, 1, 0, False, 0, [[f"images/{f['prefix']}-sheet0.png", 0, 0, 0, 64, 64]]],
            ['StaticPose', 0, False, 1, 0, False, 0, [[f"images/{f['prefix']}-sheet0.png", 0, 0, 0, 64, 64]]],
            ['Dash', 10, True, 1, 0, False, 0, [[f"images/{f['prefix']}-sheet0.png", 0, 0, 0, 64, 64]]],
            ['Attack_Light_1', 10, False, 1, 0, False, 0, [[f"images/{f['prefix']}-sheet0.png", 0, 0, 0, 64, 64]]],
            ['Special_GodPunisher_Pt1', 12, False, 1, 0, False, 0, [[f"images/{f['prefix']}-sheet0.png", 0, 0, 0, 64, 64]] * 3],
            ['Special_GodPunisher_Pt2', 12, False, 1, 0, False, 0, [[f"images/{f['prefix']}-sheet0.png", 0, 0, 0, 64, 64]] * 4],
            ['Special_GodPunisher_Final', 10, False, 1, 0, False, 0, [[f"images/{f['prefix']}-sheet0.png", 0, 0, 0, 64, 64]] * 5],
            ['Ultimate_BigBangKamehameha_Pt1', 12, False, 1, 0, False, 0, [[f"images/{f['prefix']}-sheet0.png", 0, 0, 0, 64, 64]] * 4],
            ['Ultimate_BigBangKamehameha_Final', 10, False, 1, 0, False, 0, [[f"images/{f['prefix']}-sheet0.png", 0, 0, 0, 64, 64]] * 6],
        ]
        if f['type'] == 't56':
            anims.extend([
                ['Intro_Pt1', 8, False, 1, 0, False, 0, [['images/gogetassjblue_inimigo-sheet0.png', 0, 64, 0, 96, 64]]],
                ['Intro_Pt2', 8, False, 1, 0, False, 0, [['images/gogetassjblue_inimigo-sheet0.png', 0, 0, 0, 64, 64]]],
            ])
        types.append([f['type'], 9, 0, 0, 0, 0, 0, anims])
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
            media_dir = root / 'media'
            media_dir.mkdir(parents=True)
            (media_dir / 'gogetafusiondancesound.ogg').write_bytes(b'OggS')
            (media_dir / 'kefla_fusion_sounds.ogg').write_bytes(b'OggS')
            (img_dir / 'gogetassjblue_-sheet0.png').write_bytes(b'\x89PNG')
            (img_dir / 'vegettossjblue_-sheet0.png').write_bytes(b'\x89PNG')
            (root / 'mod-roster.json').write_text(json.dumps({'bakedStats': {}}), encoding='utf-8')
            data_path = root / 'data.js'
            data_path.write_text(json.dumps(_make_fake_data_js()), encoding='utf-8')
            placed = [{'frame': c, 'x': (c % 24) * 42 + 1, 'y': (c // 24) * 58 + 1, 'w': 40, 'h': 56} for c in range(46, 181)]

            report = native_mod.apply_native_mods(root, placed_frames=placed)
            self.assertEqual(report['project_title']['new_title'], 'Z Legends 3')
            self.assertEqual(report['project_title']['rewrites'], 0)
            self.assertFalse(report['menu_logo']['patched'])
            self.assertEqual(len(report['menu_logo']['targets']), 0)
            self.assertEqual(report['menu_logo']['credit_patched_count'], 0)
            self.assertFalse(report['c2runtime_patch']['patched'])
            self.assertTrue(report['english_default']['patched'])
            self.assertEqual(report['overdrive_globals']['tuned_count'], 2)
            self.assertEqual(report['overdrive_globals']['unlocked_count'], 1)
            self.assertEqual(report['native_select']['added_frames'], 135)
            self.assertEqual(report['native_select']['t240_frames'], 181)
            self.assertTrue(report['hud_faceset']['patched'])
            self.assertEqual(report['hud_faceset']['after_frames'], 180)
            self.assertEqual(report['mod_moves_fighters'], 45)
            self.assertEqual(report['fx_asset_types'], 3)
            # Original characters' native animation timing, hitboxes, and intro sync stay 100% intact!
            self.assertTrue(report['intro_timing_preserved'])
            patched_doc = json.loads(data_path.read_text(encoding='utf-8'))
            t56_after = next(t for t in patched_doc['project'][3] if isinstance(t, list) and t[0] == 't56')
            spd_map = {a[0]: a[1] for a in t56_after[7]}
            self.assertEqual(spd_map['Attack_Light_1'], 10)
            self.assertEqual(spd_map['Dash'], 10)
            self.assertEqual(spd_map['Special_GodPunisher_Pt1'], 12)
            self.assertEqual(spd_map['Ultimate_BigBangKamehameha_Final'], 10)
            self.assertEqual(spd_map['StaticPose'], 0)
            self.assertEqual(spd_map['Idle'], 10)

            # No overlay fusionIntro manifest left in mod-roster.json!
            roster_out = json.loads((root / 'mod-roster.json').read_text(encoding='utf-8'))
            self.assertNotIn('fusionIntro', roster_out)

            # X-ray audit report exported cleanly!
            self.assertEqual(report['intro_audit']['t56_intro_count'], 2)
            self.assertEqual(report['intro_audit']['t267_fusion_cutscenes'], 2)
            intro_audit = json.loads((root / 'gogito-intro-audit.json').read_text(encoding='utf-8'))
            pt1 = next(x for x in intro_audit['t56_intros'] if x['name'] == 'Intro_Pt1')
            self.assertEqual(pt1['exclusive_frames'], 1)
            self.assertEqual(pt1['shared_frames'], 0)

            # Confirm data.js keeps original Z Legends 3 title, credit text, and ZERO t_ml3_logo/t414 objects!
            patched = json.loads(data_path.read_text(encoding='utf-8'))
            self.assertEqual(patched['project'][26], 'Z Legends 3')
            self.assertNotIn('Modded Legends 3', patched['project'][5][0][6][0][14][1][5][0])
            self.assertFalse(any(t[0] == 't414' for t in patched['project'][3]))
            self.assertFalse(any(t[0] == 't_ml3_logo' for t in patched['project'][3]))
            self.assertEqual(len(next(t for t in patched['project'][3] if t[0] == 't240')[7][0][7]), 181)
            self.assertEqual(len(next(t for t in patched['project'][3] if t[0] == 't247')[7][0][7]), 180)
            self.assertEqual(len(next(t for t in patched['project'][3] if t[0] == 't236')[7]), 2)
            self.assertFalse((img_dir / 'modded_legends_3_logo.png').exists())

            # Confirm c2runtime.js title remains original
            rt_src = (root / 'c2runtime.js').read_text(encoding='utf-8')
            self.assertIn('"Z Legends 3"', rt_src)
            self.assertNotIn('Modded Legends 3', rt_src)
            self.assertTrue((root / 'menu-inspect.json').is_file())

    def test_t229_free_battle_preserved_and_original_fighters_stay_untouched(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            img_dir = root / 'images'
            img_dir.mkdir(parents=True)
            atlas = Image.new('RGBA', (1024, 512), (0, 0, 0, 0))
            d = ImageDraw.Draw(atlas)
            # Frame 0 (FREE BATTLE button, green) — MUST remain 100% untouched!
            d.rectangle([1, 1, 286, 126], fill=(0, 200, 0, 255))
            atlas.save(img_dir / 'hud_botoes_sprite-sheet0.png')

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
            self.assertFalse(report['menu_logo']['patched'])
            self.assertTrue(report['menu_logo']['free_battle_preserved'])
            self.assertTrue(report['sheet_size_sync']['original_fighters_untouched'])

            with Image.open(img_dir / 'hud_botoes_sprite-sheet0.png') as after:
                self.assertEqual(after.getpixel((50, 40)), (0, 200, 0, 255))

            out = json.loads((root / 'data.js').read_text(encoding='utf-8'))
            # BOTH CPU t0 AND default P1 t55 stay on original vanilla sheets (no global bleed!)
            self.assertEqual(out['project'][3][1][7][0][7][0][0], 'images/gokuui_inimigo-sheet0.png')
            self.assertEqual(out['project'][3][2][7][0][7][0][0], 'images/gokuui_inimigo-sheet0.png')
            # No t_ml3_logo sprite injected — Menu Inicial stays 100% original!
            self.assertFalse(any(t[0] == 't_ml3_logo' for t in out['project'][3]))
            menu_insts = out['project'][5][0][6][0][14]
            self.assertEqual(len(menu_insts), 1)

    def test_patch_c2runtime_loader_hardens_caching_and_errors(self):
        import shutil
        import subprocess
        sample_js = r'''
function GLWrap_() {}
GLWrap_.prototype.loadTexture = function (img, tiling, linearsampling, pixelformat, tiletype, nomip) {
  var tex_key = img.src + "," + tiling + "," + linearsampling + (tiling ? ("," + tiletype) : "");
  return tex_key;
};
function Runtime() {}
Runtime.prototype.requestProjectData = function () {
  var self = this;
  var xhr = new XMLHttpRequest();
  var datajs_filename = "data.js";
  xhr.open("GET", datajs_filename, true);
  var supportsJsonResponse = true;
  if (this.isWindowsPhone8) {
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      self.loadProject(JSON.parse(xhr["responseText"]));
    };
  } else {
    xhr.onload = function () {
      if (supportsJsonResponse) {
        self.loadProject(xhr["response"]);
      } else {
        self.loadProject(JSON.parse(xhr["responseText"]));
      }
    };
    xhr.onerror = function (e) {
      cr.logerror("Error requesting " + datajs_filename + ":");
      cr.logerror(e);
    };
  }
  xhr.send();
};
Runtime.prototype.waitForImageLoad = function (img_, src_) {
  this.queueImageLoad(img_, src_);
};
Runtime.prototype.areAllTexturesAndSoundsLoaded = function () {
  var completedsize = 0, filesize = 10, ret = true;
  var img = this.wait_for_textures[0];
  if (!!img.src && (img.complete || img["loaded"]) && !img.c2error)
    completedsize += filesize;
  else
    ret = false;
  return ret;
};
'''
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            rt = root / 'c2runtime.js'
            rt.write_text(sample_js, encoding='utf-8')
            info = native_mod.patch_c2runtime_loader(root, 'abc123def0')
            self.assertTrue(info['patched'])
            self.assertEqual(info['build_id'], 'abc123def0')
            self.assertEqual(info['applied']['datajs_cache_bust'], 1)
            self.assertEqual(info['applied']['datajs_json_guard'], 1)
            self.assertEqual(info['applied']['datajs_text_guard'], 2)
            self.assertEqual(info['applied']['datajs_error_report'], 1)
            self.assertEqual(info['applied']['nonblocking_c2error'], 1)
            self.assertEqual(info['applied']['image_cache_bust'], 1)
            self.assertEqual(info['applied']['empty_tex_guard'], 1)
            patched = rt.read_text(encoding='utf-8')
            self.assertIn('var datajs_filename = "data.js?v=abc123def0";', patched)
            self.assertIn('img.c2error', patched)
            self.assertIn('this.createEmptyTexture(1, 1, false, false, false)', patched)
            self.assertIn('ZLReportLoadError', patched)
            if shutil.which('node'):
                proc = subprocess.run(['node', '--check', str(rt)], capture_output=True, text=True)
                self.assertEqual(proc.returncode, 0, proc.stderr)
                # Execute key patched behaviors in Node vm.
                check_js = r'''
const fs = require('fs');
const vm = require('vm');
const src = fs.readFileSync(process.argv[1], 'utf8');
const reports = [];
let loadedProj = null;
let queued = [];
let emptyTexCalls = 0;
class FakeXHR {
  open(m, u) { this.url = u; }
  send() { FakeXHR.last = this; }
}
const ctx = {
  XMLHttpRequest: FakeXHR,
  cr: { logerror: () => {} },
  window: { ZLReportLoadError: m => reports.push(m) },
};
vm.runInNewContext(src, ctx);
const rt = new ctx.Runtime();
rt.loadProject = p => { loadedProj = p; };
rt.queueImageLoad = (img, src) => queued.push(src);
rt.requestProjectData();
if (FakeXHR.last.url !== 'data.js?v=abc123def0') throw new Error('data.js not cache-busted: ' + FakeXHR.last.url);
FakeXHR.last.status = 404; FakeXHR.last.response = null; FakeXHR.last.onload();
if (!reports.some(r => r.includes('HTTP 404'))) throw new Error('missing 404 report: ' + reports);
FakeXHR.last.status = 200; FakeXHR.last.response = null; FakeXHR.last.onload();
if (!reports.some(r => r.includes('failed to load'))) throw new Error('missing null json report: ' + reports);
FakeXHR.last.status = 200; FakeXHR.last.response = { project: [] }; FakeXHR.last.onload();
if (!loadedProj) throw new Error('valid project did not load');
rt.waitForImageLoad({}, 'images/test.png');
rt.waitForImageLoad({}, 'images/already.png?v=1');
rt.waitForImageLoad({}, 'data:image/png;base64,AA');
if (queued[0] !== 'images/test.png?v=abc123def0') throw new Error('img not cache-busted: ' + queued[0]);
if (queued[1] !== 'images/already.png?v=1') throw new Error('existing query altered: ' + queued[1]);
if (queued[2] !== 'data:image/png;base64,AA') throw new Error('data URI altered: ' + queued[2]);
rt.wait_for_textures = [{ src: 'images/missing.png', complete: true, c2error: true }];
if (!rt.areAllTexturesAndSoundsLoaded()) throw new Error('c2error still deadlocks loader');
const glw = new ctx.GLWrap_();
glw.createEmptyTexture = () => { emptyTexCalls++; return { empty: true }; };
const res = glw.loadTexture({ src: 'images/missing.png', c2error: true }, false, false, 0);
if (!res.empty || emptyTexCalls !== 1) throw new Error('missing empty texture guard');
console.log('LOADER_BEHAVIOR_OK');
'''
                proc2 = subprocess.run(['node', '-e', check_js, str(rt)], capture_output=True, text=True)
                self.assertEqual(proc2.returncode, 0, proc2.stdout + proc2.stderr)
                self.assertIn('LOADER_BEHAVIOR_OK', proc2.stdout)

    def test_ensure_intros_enabled_handles_any_sheet_and_value_type(self):
        # Nested var with int 1 in non-standard sheet & node kind
        proj_int = [0] * 7
        proj_int[6] = [['Global Sheet', [[9, 'Pular_Introducoes', 0, 1]]]]
        res_int = native_mod._ensure_intros_enabled(proj_int)
        self.assertTrue(res_int['found'])
        self.assertTrue(res_int['patched'])
        self.assertEqual(proj_int[6][0][1][0][3], 0)

        # Bool True
        proj_bool = [0] * 7
        proj_bool[6] = [['VARIAVEIS', [[1, 'Pular_Introducoes', 0, True]]]]
        res_bool = native_mod._ensure_intros_enabled(proj_bool)
        self.assertTrue(res_bool['found'])
        self.assertTrue(res_bool['patched'])
        self.assertIs(proj_bool[6][0][1][0][3], False)

        # String '1'
        proj_str = [0] * 7
        proj_str[6] = [['Battle', [[2, 'Pular_Introducoes', 0, '1']]]]
        res_str = native_mod._ensure_intros_enabled(proj_str)
        self.assertTrue(res_str['found'])
        self.assertTrue(res_str['patched'])
        self.assertEqual(proj_str[6][0][1][0][3], '0')

    def test_build_chains_excludes_air_crouch_miss_variants_with_underscores(self):
        metas = [
            ('Special_Kamehameha_Chao_Pt1', 4, 10.0),
            ('Special_Kamehameha_Aereo_Pt1', 4, 10.0),
            ('Special_Kamehameha_Aereo_Pt2', 4, 10.0),
            ('Special_ReverseKamehameha_Baixo_Pt1', 4, 10.0),
            ('Special_ReverseKamehameha_Frente', 4, 10.0),
            ('Ultimate_DragonFistExplosion_VAR1_Aereo_Pt1', 4, 10.0),
            ('Ultimate_DragonFistExplosion_VAR1_Chao_Pt1', 4, 10.0),
            ('Ultimate_DragonFistExplosion_VAR1_Chao_Pt2', 4, 10.0),
            ('Special_Rush_Errou_Pt1', 3, 10.0),
            ('Special_Rush_Pt1', 3, 10.0),
        ]
        chains = native_mod._build_chains(metas, 'special')
        part_names = [p[0] for c in chains for p in c['parts']]
        for bad in ('_Aereo_', '_Baixo_', '_Errou_'):
            self.assertFalse(any(bad in n for n in part_names), f'Found leaked variant {bad} in {part_names}')
        self.assertIn('Special_Kamehameha_Chao_Pt1', part_names)
        self.assertIn('Ultimate_DragonFistExplosion_VAR1_Chao_Pt1', part_names)
        self.assertIn('Ultimate_DragonFistExplosion_VAR1_Chao_Pt2', part_names)


if __name__ == '__main__':
    unittest.main()
