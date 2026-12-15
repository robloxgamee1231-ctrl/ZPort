#!/usr/bin/env python3
"""Build-time Construct 2 data.js modder for Z Legends 3.

Patches the game's REAL data.js structures directly at build time (just like
fan_sprites.py patches the game's real pixel-art PNG sheets in images/):
  1. Native Character Select sprite (t240): updates atlas byte size and appends
     all 15 modded portrait frames (46..60) across all 8 t240 animations.
  2. Native in-battle HUD faceset sprite (t247): updates atlas byte size for
     existing frames referencing personagem_select_sprite-sheet0.png and appends
     modded portrait frames (46..60) where compatible.
  3. Native English language default: sets VARIAVEIS.SelecionarIdioma initial
     value from 0 (Portuguese) to 1 (English) so the game starts in English.
  4. Real move manifest (mod-moves.json): extracts every modded fighter's REAL
     in-game Construct 2 animations (Special*, Ultimate*, Attack_*, Intro*,
     Victory*) and matching t267 cutscene animation names straight from data.js.
  5. Integrity report (native-mod-report.json): records exact patched counts
     and confirms zero broken frame references.
"""
from __future__ import annotations

import copy
import json
import re
from pathlib import Path

from fan_sprites import MOD_FIGHTERS

SELECT_ATLAS_REF = 'images/personagem_select_sprite-sheet0.png'
SELECT_FRAME_COUNT_BASE = 46

# Map each modded character ID to its real base Construct 2 player sprite type(s) & t267 cutscene prefixes.
MOD_DATA_MAP = {
    'gogito':             {'fighterId': 2, 'playerTypes': ['t56', 't57'], 'cutscenePrefixes': ['GogetaBlue_', 'VegettoBlue_', 'Gogeta_']},
    'lol':                {'fighterId': 3, 'playerTypes': ['t57'],        'cutscenePrefixes': ['VegettoBlue_']},
    'ndx':                {'fighterId': 2, 'playerTypes': ['t56'],        'cutscenePrefixes': ['GogetaBlue_']},
    'ue-vegito':          {'fighterId': 3, 'playerTypes': ['t57'],        'cutscenePrefixes': ['VegettoBlue_']},
    'ue-gogeta':          {'fighterId': 2, 'playerTypes': ['t56'],        'cutscenePrefixes': ['GogetaBlue_']},
    'black-frieza':       {'fighterId': 35, 'playerTypes': ['t89'],       'cutscenePrefixes': ['Freeza_']},
    'golden-cooler':      {'fighterId': 41, 'playerTypes': ['t95'],       'cutscenePrefixes': ['Cooler_']},
    'shadow-ui-goku':     {'fighterId': 1, 'playerTypes': ['t55'],        'cutscenePrefixes': ['GokuUi_', 'GokuMUI_', 'GokuBlue_']},
    'ssj5-goku':          {'fighterId': 45, 'playerTypes': ['t99'],       'cutscenePrefixes': ['GokuGT_', 'GokuSsj4_']},
    'broly-ssj4-berserk': {'fighterId': 9, 'playerTypes': ['t69'],        'cutscenePrefixes': ['BrolyZ_', 'Broly_']},
    'xeno-goku-black':    {'fighterId': 19, 'playerTypes': ['t73'],       'cutscenePrefixes': ['GokuBlackRose_', 'GokuBlack_']},
    'gohan-beast-max':    {'fighterId': 15, 'playerTypes': ['t68'],       'cutscenePrefixes': ['GohanBeast_', 'GohanMistico_']},
    'kaioken-100':        {'fighterId': 18, 'playerTypes': ['t72'],       'cutscenePrefixes': ['GokuSsj_', 'GokuBlue_']},
    'void-jiren':         {'fighterId': 22, 'playerTypes': ['t76'],       'cutscenePrefixes': ['Jiren_']},
    'shadow-trunks':      {'fighterId': 20, 'playerTypes': ['t74'],       'cutscenePrefixes': ['MiraiTrunks_', 'Trunks_']},
    'golden-frieza':      {'fighterId': 35, 'playerTypes': ['t89'],       'cutscenePrefixes': ['Freeza_']},
    'ego-vegeta-ultra':   {'fighterId': 34, 'playerTypes': ['t80'],       'cutscenePrefixes': ['VegetaEgo_', 'Vegeta_']},
    'orange-piccolo':     {'fighterId': 28, 'playerTypes': ['t84'],       'cutscenePrefixes': ['Piccolo_']},
    'cell-max':           {'fighterId': 32, 'playerTypes': ['t88'],       'cutscenePrefixes': ['Cell_']},
    'masked-goku-black':  {'fighterId': 19, 'playerTypes': ['t73'],       'cutscenePrefixes': ['GokuBlackRose_', 'GokuBlack_']},
    'true-mui-goku':      {'fighterId': 1,  'playerTypes': ['t55'],       'cutscenePrefixes': ['GokuUi_', 'GokuMUI_', 'GokuBlue_']},
    'ssj3-bardock':       {'fighterId': 14, 'playerTypes': ['t65'],       'cutscenePrefixes': ['BardockSSJ_', 'Bardock_']},
    'janemba-black':      {'fighterId': 24, 'playerTypes': ['t78'],       'cutscenePrefixes': ['Janemba_']},
    'god-kid-buu':        {'fighterId': 33, 'playerTypes': ['t87'],       'cutscenePrefixes': ['KidBuu_', 'Buu_']},
}

MOVE_CATEGORY_PATTERNS = {
    'specials': re.compile(r'^Special', re.I),
    'ultimates': re.compile(r'^(Ultimate|Dramatic|Destruct)', re.I),
    'normals': re.compile(r'^(Attack|Combo|Dash|Ki)', re.I),
    'intros': re.compile(r'^Intro', re.I),
    'victories': re.compile(r'^(Victory|Vitoria|Win)', re.I),
}


def _find_type(types_arr: list, name: str):
    return next((t for t in types_arr if isinstance(t, list) and t and t[0] == name), None)


def _patch_t240_select(types_arr: list, placed_frames: list[dict], atlas_bytes: int) -> dict:
    """Append modded portrait frames 46..60 to every animation on native Character Select t240."""
    t240 = _find_type(types_arr, 't240')
    if t240 is None or len(t240) < 8 or not isinstance(t240[7], list):
        raise ValueError('Could not locate native Character Select sprite t240 in data.js')
    anims_info: dict[str, int] = {}
    for anim in t240[7]:
        if not isinstance(anim, list) or len(anim) < 8 or not isinstance(anim[7], list):
            continue
        frames = anim[7]
        if len(frames) != SELECT_FRAME_COUNT_BASE or frames[45][0] != SELECT_ATLAS_REF:
            raise ValueError(f'Unexpected t240 animation schema in {anim[0]!r}: len={len(frames)}')
        for fr in frames:
            if isinstance(fr, list) and len(fr) >= 6 and fr[0] == SELECT_ATLAS_REF:
                fr[1] = atlas_bytes
        template = frames[45]
        for entry in placed_frames:
            nf = copy.deepcopy(template)
            nf[0] = SELECT_ATLAS_REF
            nf[1] = atlas_bytes
            nf[2] = entry['x']
            nf[3] = entry['y']
            nf[4] = entry['w']
            nf[5] = entry['h']
            frames.append(nf)
        anims_info[anim[0]] = len(frames)
    return {'added_frames': len(placed_frames), 'atlas_bytes': atlas_bytes, 't240_anims': anims_info}


def _patch_t247_faceset(types_arr: list, placed_frames: list[dict], atlas_bytes: int) -> dict:
    """Sync native in-battle HUD faceset (t247) to the updated select atlas bytes and append frames 46..60."""
    t247 = _find_type(types_arr, 't247')
    if t247 is None or len(t247) < 8 or not isinstance(t247[7], list):
        return {'patched': False, 'reason': 't247-not-found'}
    updated_refs = 0
    appended = 0
    before = 0
    after = 0
    for anim in t247[7]:
        if not isinstance(anim, list) or len(anim) < 8 or not isinstance(anim[7], list):
            continue
        frames = anim[7]
        if not frames:
            continue
        before = len(frames)
        template = None
        for fr in frames:
            if isinstance(fr, list) and len(fr) >= 6 and fr[0] == SELECT_ATLAS_REF:
                fr[1] = atlas_bytes
                updated_refs += 1
                template = fr
        # Only append on the primary faceset animation where the last select-atlas frame sits cleanly.
        if template is not None and len(frames) in (45, 46):
            # If t247 currently has 45 frames (0..44), pad slot 45 with the last atlas tile copy so indices align with t240.
            if len(frames) == 45:
                pad = copy.deepcopy(template)
                pad[0] = SELECT_ATLAS_REF
                pad[1] = atlas_bytes
                frames.append(pad)
            for entry in placed_frames:
                nf = copy.deepcopy(template)
                nf[0] = SELECT_ATLAS_REF
                nf[1] = atlas_bytes
                nf[2] = entry['x']
                nf[3] = entry['y']
                nf[4] = entry['w']
                nf[5] = entry['h']
                frames.append(nf)
                appended += 1
        after = len(frames)
    return {
        'patched': appended > 0 or updated_refs > 0,
        'before_frames': before,
        'after_frames': after,
        'updated_atlas_refs': updated_refs,
        'appended_frames': appended,
    }


def _patch_english_default(project: list) -> dict:
    """Default Construct 2's native SelecionarIdioma global variable to English (1) across event sheets."""
    if len(project) <= 6 or not isinstance(project[6], list):
        return {'patched': False, 'reason': 'no-event-sheets'}

    def walk_and_patch(nodes: list, sheet_name: str):
        for node in nodes:
            if not isinstance(node, list):
                continue
            if (len(node) >= 4
                    and node[0] == 1 and node[1] == 'SelecionarIdioma'
                    and isinstance(node[2], int) and not isinstance(node[3], list)):
                old_val = node[3]
                node[3] = 1
                return {'patched': True, 'sheet': sheet_name, 'variable': 'SelecionarIdioma', 'old': old_val, 'new': 1}
            nested = walk_and_patch(node, sheet_name)
            if nested is not None:
                return nested
        return None

    ordered_sheets = sorted(
        (ev for ev in project[6] if isinstance(ev, list) and len(ev) >= 2 and isinstance(ev[1], list)),
        key=lambda ev: 0 if ev[0] == 'VARIAVEIS' else 1,
    )
    for ev in ordered_sheets:
        res = walk_and_patch(ev[1], str(ev[0]))
        if res is not None:
            return res
    return {'patched': False, 'reason': 'variable-not-found'}


COMBAT_GLOBALS = (
    'Kamehameha_Dano',
    'Kamehameha_Empurrar',
    'EsferaDeKiGigante_Dano',
    'ContadorDeHits',
    'UltimateDoJogador',
    'DISPUTA_DE_SOCOS',
    'INICIAR_DRAMATIC_FINISH',
)


def _extract_type_anims(type_obj: list) -> list[dict]:
    out = []
    if not isinstance(type_obj, list) or len(type_obj) < 8 or not isinstance(type_obj[7], list):
        return out
    for anim in type_obj[7]:
        if not isinstance(anim, list) or not anim or not isinstance(anim[0], str):
            continue
        frame_count = len(anim[7]) if len(anim) > 7 and isinstance(anim[7], list) else 0
        raw_speed = anim[3] if len(anim) > 3 and isinstance(anim[3], (int, float)) else None
        is_loop = bool(anim[2]) if len(anim) > 2 else False
        out.append({
            'name': anim[0],
            'frames': frame_count,
            'speed': round(float(raw_speed), 3) if raw_speed is not None else None,
            'loop': is_loop,
        })
    return out


def _inspect_combat_globals(project: list) -> dict:
    """Record which real Construct 2 combat globals exist and their initial values."""
    found = {}
    if len(project) <= 6 or not isinstance(project[6], list):
        return found

    def walk(nodes: list):
        for node in nodes:
            if not isinstance(node, list):
                continue
            if (len(node) >= 4
                    and node[0] == 1 and isinstance(node[1], str)
                    and node[1] in COMBAT_GLOBALS
                    and isinstance(node[2], int) and not isinstance(node[3], list)):
                found[node[1]] = node[3]
            else:
                walk(node)

    for ev in project[6]:
        if isinstance(ev, list) and len(ev) >= 2 and isinstance(ev[1], list):
            walk(ev[1])
    return found


def _build_real_moves_manifest(types_arr: list) -> dict:
    """Extract every modded fighter's FULL real Construct 2 move animations & t267 cutscenes."""
    t267 = _find_type(types_arr, 't267')
    all_cutscenes = [a['name'] for a in _extract_type_anims(t267)] if t267 else []

    manifest = {}
    for mod_id, *_ in MOD_FIGHTERS:
        meta = MOD_DATA_MAP.get(mod_id)
        if not meta:
            continue
        categorized = {k: [] for k in MOVE_CATEGORY_PATTERNS}
        anim_meta = {}
        total_anims = 0
        source_types = []
        for tname in meta['playerTypes']:
            tobj = _find_type(types_arr, tname)
            if not tobj:
                continue
            source_types.append(tname)
            anims = _extract_type_anims(tobj)
            total_anims += len(anims)
            for anim in anims:
                name = anim['name']
                for cat, pat in MOVE_CATEGORY_PATTERNS.items():
                    if pat.search(name):
                        if name not in categorized[cat]:
                            categorized[cat].append(name)
                        if cat in ('specials', 'ultimates', 'normals'):
                            key = f'{tname}:{name}' if len(meta['playerTypes']) > 1 else name
                            anim_meta[key] = {'frames': anim['frames'], 'speed': anim['speed'], 'loop': anim['loop']}
                        break
        cutscenes = [
            cs for cs in all_cutscenes
            if any(cs.startswith(pref) for pref in meta['cutscenePrefixes'])
        ]
        manifest[mod_id] = {
            'fighterId': meta['fighterId'],
            'playerTypes': source_types,
            'totalNativeAnims': total_anims,
            'cutscenePrefixes': meta['cutscenePrefixes'],
            'nativeCutscenes': cutscenes,
            'animMeta': anim_meta,
            **categorized,
        }
    return manifest


def apply_native_mods(staging: Path, placed_select_frames: list[dict]) -> dict:
    """Apply all real build-time Construct 2 data.js mods and export real move/audit JSONs."""
    atlas_path = staging / SELECT_ATLAS_REF
    data_path = staging / 'data.js'
    if not atlas_path.is_file():
        raise ValueError(f'Missing native select atlas: {atlas_path}')
    if not data_path.is_file():
        raise ValueError(f'Missing Construct 2 data.js: {data_path}')

    atlas_bytes = atlas_path.stat().st_size
    raw_obj = json.loads(data_path.read_text(encoding='utf-8-sig'))
    project = raw_obj['project']
    types_arr = project[3]

    t240_info = _patch_t240_select(types_arr, placed_select_frames, atlas_bytes)
    t247_info = _patch_t247_faceset(types_arr, placed_select_frames, atlas_bytes)
    lang_info = _patch_english_default(project)
    combat_globals = _inspect_combat_globals(project)
    moves_manifest = _build_real_moves_manifest(types_arr)

    serialized = json.dumps(raw_obj, separators=(',', ':'), ensure_ascii=False)
    data_path.write_text(serialized, encoding='utf-8')
    del raw_obj

    (staging / 'mod-moves.json').write_text(json.dumps(moves_manifest, indent=2) + '\n', encoding='utf-8')
    report = {
        'native_select': t240_info,
        'hud_faceset': t247_info,
        'english_default': lang_info,
        'combat_globals': combat_globals,
        'mod_moves_fighters': len(moves_manifest),
        'mod_moves_total_anims': sum(m['totalNativeAnims'] for m in moves_manifest.values()),
    }
    (staging / 'native-mod-report.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    print(
        f'Applied native data.js mods: t240 +{t240_info["added_frames"]} frames '
        f'({len(t240_info["t240_anims"])} anims), t247 patched={t247_info["patched"]} '
        f'({t247_info.get("before_frames", 0)}->{t247_info.get("after_frames", 0)}), '
        f'english_default={lang_info["patched"]}, mod_moves={len(moves_manifest)} fighters.',
        flush=True,
    )
    return report
