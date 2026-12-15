#!/usr/bin/env python3
"""Build-time Construct 2 data.js Overdrive modder for Z Legends 3.

Patches the game's real data.js cleanly at build time:
  1. Keeps t240 Character Select and t247 HUD faceset on the clean native 45-fighter roster
     (zero illegal Jogador 46..69 states; all 135 modded forms run seamlessly on their real base IDs!).
  2. Sets VARIAVEIS.SelecionarIdioma initial value from 0 (Portuguese) to 1 (English).
  3. Applies balanced Overdrive combat tuning to real VARIAVEIS globals.
  4. Exports mod-moves.json indexing ALL 45 real fighters' Construct 2 animations + t267 cutscenes.
  5. Writes native-mod-report.json summarizing every applied patch."""
from __future__ import annotations

import json
import re
from pathlib import Path

from mod_data import build_roster_dict

MOVE_CATEGORY_PATTERNS = {
    'specials': re.compile(r'^Special', re.I),
    'ultimates': re.compile(r'^(Ultimate|Dramatic|Destruct)', re.I),
    'normals': re.compile(r'^(Attack|Combo|Dash|Ki)', re.I),
    'intros': re.compile(r'^Intro', re.I),
    'victories': re.compile(r'^(Victory|Vitoria|Win)', re.I),
}

# Mild global Overdrive tuning + unlock Shop Coins & Battle Points right inside data.js.
OVERDRIVE_DEFAULTS = {
    'QUANTIDADE_DE_MOEDAS': 999999,
    'PONTOS_DE_LUTA': 9999,
}


def _find_type(types_arr: list, name: str):
    return next((t for t in types_arr if isinstance(t, list) and t and t[0] == name), None)


def _patch_english_default(project: list) -> dict:
    sheets = project[6] if len(project) > 6 and isinstance(project[6], list) else []
    for ev in sheets:
        if not isinstance(ev, list) or len(ev) < 2 or ev[0] != 'VARIAVEIS':
            continue
        def walk(node):
            if not isinstance(node, list):
                return None
            if len(node) >= 4 and node[0] == 1 and node[1] == 'SelecionarIdioma' and isinstance(node[3], (int, float)):
                old_val = node[3]
                node[3] = 1
                return {'patched': True, 'sheet': 'VARIAVEIS', 'variable': 'SelecionarIdioma', 'old': old_val, 'new': 1}
            for ch in node:
                if isinstance(ch, list):
                    res = walk(ch)
                    if res is not None:
                        return res
            return None
        res = walk(ev[1])
        if res is not None:
            return res
    return {'patched': False, 'reason': 'SelecionarIdioma-not-found'}


def _patch_overdrive_globals(project: list) -> dict:
    sheets = project[6] if len(project) > 6 and isinstance(project[6], list) else []
    tuned = {}
    for ev in sheets:
        if not isinstance(ev, list) or len(ev) < 2 or ev[0] != 'VARIAVEIS':
            continue
        def walk(node):
            if not isinstance(node, list):
                return
            if len(node) >= 4 and node[0] == 1 and isinstance(node[1], str) and node[1] in OVERDRIVE_DEFAULTS:
                if isinstance(node[3], (int, float)):
                    old = node[3]
                    new = max(old, OVERDRIVE_DEFAULTS[node[1]])
                    node[3] = new
                    tuned[node[1]] = {'old': old, 'new': new}
                return
            for ch in node:
                if isinstance(ch, list):
                    walk(ch)
        walk(ev[1])
    return {'tuned_count': len(tuned), 'globals': tuned}


def _collect_preview_anims(types_arr: list) -> list[str]:
    t236 = _find_type(types_arr, 't236')
    if not t236 or len(t236) < 8 or not isinstance(t236[7], list):
        return []
    return [a[0] for a in t236[7] if isinstance(a, list) and a and isinstance(a[0], str)]


def _build_move_manifest(types_arr: list, roster: dict) -> dict:
    t267 = _find_type(types_arr, 't267')
    cs_names: list[str] = []
    if t267 and len(t267) >= 8 and isinstance(t267[7], list):
        cs_names = [a[0] for a in t267[7] if isinstance(a, list) and a and isinstance(a[0], str)]

    fighters_out = {}
    total_anims = 0
    for f in roster['fighters']:
        tname = f['type']
        t_obj = _find_type(types_arr, tname)
        cats = {k: [] for k in MOVE_CATEGORY_PATTERNS}
        all_anims: list[str] = []
        if t_obj and len(t_obj) >= 8 and isinstance(t_obj[7], list):
            for anim in t_obj[7]:
                if not isinstance(anim, list) or not anim or not isinstance(anim[0], str):
                    continue
                aname = anim[0]
                all_anims.append(aname)
                for cat, pat in MOVE_CATEGORY_PATTERNS.items():
                    if pat.search(aname):
                        cats[cat].append(aname)
        total_anims += len(all_anims)
        cs_prefs = tuple(f.get('cutscenePrefixes', []))
        matching_cs = [n for n in cs_names if any(n.startswith(p) for p in cs_prefs)]
        fighters_out[tname] = {
            'fighterId': f['fighterId'],
            'label': f['label'],
            'anim_count': len(all_anims),
            'categories': cats,
            'cutscenes': matching_cs,
        }
    return {
        'fighter_count': len(fighters_out),
        'total_anims': total_anims,
        'fighters': fighters_out,
    }


def _count_frames(types_arr: list, tname: str) -> int:
    obj = _find_type(types_arr, tname)
    if not obj or len(obj) < 8 or not isinstance(obj[7], list) or not obj[7]:
        return 0
    first = obj[7][0]
    return len(first[7]) if isinstance(first, list) and len(first) > 7 and isinstance(first[7], list) else 0


def apply_native_mods(root: Path, placed_frames: list[dict] | None = None) -> dict:
    data_path = root / 'data.js'
    with data_path.open(encoding='utf-8-sig') as f:
        doc = json.load(f)
    project = doc['project']
    types_arr = project[3]
    roster = build_roster_dict()

    eng_info = _patch_english_default(project)
    od_info = _patch_overdrive_globals(project)
    manifest = _build_move_manifest(types_arr, roster)

    t240_frames = _count_frames(types_arr, 't240')
    t247_frames = _count_frames(types_arr, 't247')
    preview_anims = _collect_preview_anims(types_arr)
    layouts = [l[0] for l in project[5]] if len(project) > 5 and isinstance(project[5], list) else []

    data_path.write_text(json.dumps(doc, separators=(',', ':')), encoding='utf-8')
    (root / 'mod-moves.json').write_text(json.dumps(manifest, separators=(',', ':')) + '\n', encoding='utf-8')

    report = {
        'edition': 'NDX Overdrive 45x3',
        'layouts': layouts,
        'preview_anim_count': len(preview_anims),
        'preview_anims': preview_anims,
        'native_select': {
            'added_frames': 0,
            't240_frames': t240_frames,
            'roster_fighters': roster['fighterCount'],
            'roster_forms': roster['formCount'],
        },
        'hud_faceset': {
            'patched': False,
            'mode': 'runtime-mod-portraits',
            'before_frames': t247_frames,
            'after_frames': t247_frames,
        },
        'english_default': eng_info,
        'overdrive_globals': od_info,
        'mod_moves_fighters': manifest['fighter_count'],
        'mod_moves_total_anims': manifest['total_anims'],
    }
    (root / 'native-mod-report.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    print(
        f"Applied NDX Overdrive data.js mods: english_default={eng_info.get('patched')}, "
        f"overdrive_globals={od_info['tuned_count']}, t240={t240_frames}f, t247={t247_frames}f, "
        f"mod_moves={manifest['fighter_count']} fighters / {manifest['total_anims']} anims.",
        flush=True,
    )
    return report
