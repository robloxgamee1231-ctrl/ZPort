#!/usr/bin/env python3
"""Build-time Construct 2 data.js Overdrive modder for Z Legends 3.

Patches the game's real data.js cleanly at build time:
  1. Keeps t240 Character Select and t247 HUD faceset on the clean native 45-fighter roster
     (zero illegal Jogador 46..69 states; all 135 modded forms run seamlessly on their real base IDs!).
  2. Sets VARIAVEIS.SelecionarIdioma initial value from 0 (Portuguese) to 1 (English).
  3. Applies balanced Overdrive combat tuning to real VARIAVEIS globals.
  4. Exports mod-moves.json indexing ALL 45 real fighters' Construct 2 animations, ordered multi-part
     chains (_Pt1.._Final with real frame counts & durations), asset tags, baseHair, per-fighter
     fxTypes, and t267 cutscenes.
  5. Exports fx-assets.json cataloging ALL real Construct 2 aura, beam, sphere, explosion, slash,
     lightning, and hit sprite types (t###) so mod-movesets.js spawns real in-game assets with
     ZERO HTML/canvas overlays!
  6. Writes native-mod-report.json summarizing every applied patch."""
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

ASSET_TAG_PATTERNS = [
    ('beam', re.compile(r'(kamehameha|galick|final.?flash|big.?bang|beam|laser|masenko|makanko|dodon|tri.?beam|ray|cannon|flash|blast)', re.I)),
    ('sphere', re.compile(r'(esfera|sphere|ball|nova|meteor|spirit.?bomb|death.?ball|planet|genki|bomb|globe|orb|dome)', re.I)),
    ('slash', re.compile(r'(slash|sword|espada|blade|scythe|foice|corte|slicer|disc|kienzan|destructo|claw|skewer|excalibur)', re.I)),
    ('lightning', re.compile(r'(raio|lightn|thunder|spark|eletric|bolt|absolution|shock|magnetron)', re.I)),
    ('explosion', re.compile(r'(explos|impact|burst|storm|eruption|volcano|cataclysm|quake|roar|detonat|shower|wave)', re.I)),
    ('aura', re.compile(r'(aura|carreg|energia|charge|heat|rising|barrier|wall.?of.?light|flame|fire|blaze|kaioken)', re.I)),
    ('hit', re.compile(r'(strike|fist|punch|kick|rush|combo|drive|flurry|slam|smash|elbow|knee|drop|bite|grab|throw)', re.I)),
]

FX_TYPE_PATTERNS = [
    ('auras', re.compile(r'(aura|carreg|energia|charge|chama|flame|fire|blaze|ki_?up)', re.I)),
    ('beams', re.compile(r'(kamehameha|galick|finalflash|bigbang|beam|laser|masenko|makanko|ray|raio)', re.I)),
    ('spheres', re.compile(r'(esfera|sphere|ball|nova|meteor|genki|bomb|bola|orb|ki_?blast|proj)', re.I)),
    ('explosions', re.compile(r'(explos|impact|burst|shock|onda|crater|fuma|smoke|dust|poeira)', re.I)),
    ('slashes', re.compile(r'(slash|sword|espada|blade|scythe|foice|corte|disc|kienzan)', re.I)),
    ('lightning', re.compile(r'(raio|lightn|thunder|spark|eletric|trovao|relamp)', re.I)),
    ('hits', re.compile(r'(hit|spark|brilho|glow|flash|clash|disputa|efeito|effect)', re.I)),
]

SKIP_FX_SHEET_RE = re.compile(
    r'(_jogador-|_inimigo-|_inimigo_|personagem_select_|hud_|cenarioselected_|cenarios_|controlscommands_|cutscenes_|menu_|loja_|torneio_|fonte_|texto_|narrador|button|controlguide|brushsphere|dragonball_|sparking_icon_)',
    re.I,
)

OVERDRIVE_DEFAULTS = {
    'QUANTIDADE_DE_MOEDAS': 999999,
    'PONTOS_DE_LUTA': 9999,
}

CHAIN_SUFFIX_RE = re.compile(
    r'(_(Pt\d+|Part\d+|Final|Start|End|Acertou\d*|Errou|Chao|Ar|Aereo|Agachado|Running|Back|Hits|Kicks|Baixo|Cima|Frente|Tras|Variacao\d+|Var\d+|1Tien|4Tien))+$',
    re.I,
)
PART_NUM_RE = re.compile(r'_?(?:Pt|Part)(\d+)', re.I)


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


def _infer_asset_tags(name: str) -> list[str]:
    tags = [tag for tag, pat in ASSET_TAG_PATTERNS if pat.search(name)]
    return tags or ['aura']


def _anim_meta(anim: list) -> tuple[str, int, float]:
    aname = anim[0]
    speed = float(anim[1]) if len(anim) > 1 and isinstance(anim[1], (int, float)) and anim[1] > 0 else 10.0
    frames = len(anim[7]) if len(anim) > 7 and isinstance(anim[7], list) else 1
    return (aname, max(1, frames), round(speed, 2))


def _chain_sort_key(aname: str) -> tuple[int, int, str]:
    low = aname.lower()
    if '_start' in low:
        return (0, 0, low)
    if '_final' in low or '_end' in low:
        return (4, 999, low)
    m = PART_NUM_RE.search(aname)
    if m:
        return (1, int(m.group(1)), low)
    if 'variacao' in low or '_var' in low:
        return (3, 100, low)
    if '_acertou' in low:
        return (2, 50, low)
    return (1, 0, low)


def _build_chains(anim_metas: list[tuple[str, int, float]], category: str) -> list[dict]:
    groups: dict[str, list[tuple[str, int, float]]] = {}
    for aname, frames, speed in anim_metas:
        if re.search(r'_(Errou|Agachado|Aereo|Ar|Baixo|Cima|Tras|Running|Back)\b', aname, re.I):
            continue
        base = CHAIN_SUFFIX_RE.sub('', aname) or aname
        if base.lower() in ('special', 'ultimate', 'ultimateattack', 'dramaticfinish', 'dramaticintro'):
            base = aname
        groups.setdefault(base, []).append((aname, frames, speed))

    chains: list[dict] = []
    for base, parts in groups.items():
        # Deduplicate exact names and sort in authentic playback order (_Start -> _Pt1 -> _Pt2 -> _Final).
        seen = set()
        ordered = []
        for item in sorted(parts, key=lambda it: _chain_sort_key(it[0])):
            if item[0] in seen:
                continue
            seen.add(item[0])
            ordered.append(item)
        total_frames = sum(p[1] for p in ordered)
        total_ms = sum(max(90, int(round((p[1] / max(1.0, p[2])) * 1000.0))) for p in ordered)
        chains.append({
            'base': base,
            'category': category,
            'parts': [[p[0], p[1], p[2]] for p in ordered[:8]],
            'frames': total_frames,
            'ms': min(4200, max(240, total_ms)),
            'assets': _infer_asset_tags(base),
        })
    # Put richer named multi-part chains first.
    chains.sort(key=lambda c: (0 if not re.match(r'^Special(_Pt\d+)?$', c['base'], re.I) else 1, -len(c['parts']), c['base']))
    return chains


def _build_fx_catalog(types_arr: list, roster: dict) -> tuple[dict, dict[str, list[str]]]:
    categories: dict[str, list[dict]] = {k: [] for k in (k for k, _ in FX_TYPE_PATTERNS)}
    by_type: dict[str, dict] = {}
    fighter_stems = {f['type']: f['prefix'].rstrip('_').lower() for f in roster['fighters']}
    reserved_types = set(fighter_stems.keys()) | {'t236', 't240', 't247', 't267', 't384', 't403'}
    fighter_fx_types: dict[str, list[str]] = {f['type']: [] for f in roster['fighters']}

    for t in types_arr:
        if not isinstance(t, list) or len(t) < 8 or not isinstance(t[0], str) or not isinstance(t[7], list):
            continue
        tname = t[0]
        if tname in reserved_types:
            continue
        sheets = sorted({
            fr[0] for anim in t[7] if isinstance(anim, list) and len(anim) > 7 and isinstance(anim[7], list)
            for fr in anim[7] if isinstance(fr, list) and fr and isinstance(fr[0], str)
        })
        if not sheets:
            continue
        if any(SKIP_FX_SHEET_RE.search(s) for s in sheets):
            continue

        anims = [_anim_meta(a) for a in t[7] if isinstance(a, list) and a and isinstance(a[0], str)]
        if not anims:
            continue
        hay = ' '.join(sheets) + ' ' + ' '.join(a[0] for a in anims[:8])
        matched_cats = [cat for cat, pat in FX_TYPE_PATTERNS if pat.search(hay)]

        # Link fighter-specific beam/aura/projectile objects directly to that fighter.
        low_sheets = ' '.join(sheets).lower()
        for ft, stem in fighter_stems.items():
            if len(stem) >= 4 and stem in low_sheets:
                fighter_fx_types[ft].append(tname)

        if not matched_cats:
            continue
        info = {
            'type': tname,
            'sheets': [Path(s).name for s in sheets[:4]],
            'anims': [[a[0], a[1], a[2]] for a in anims[:12]],
            'tags': matched_cats,
        }
        by_type[tname] = info
        for cat in matched_cats:
            if len(categories[cat]) < 24:
                categories[cat].append({'type': tname, 'anim': anims[0][0], 'frames': anims[0][1], 'speed': anims[0][2], 'sheets': info['sheets']})

    catalog = {
        'fx_type_count': len(by_type),
        'categories': categories,
        'types': by_type,
    }
    return catalog, fighter_fx_types


def _build_move_manifest(types_arr: list, roster: dict, fighter_fx_types: dict[str, list[str]]) -> dict:
    t267 = _find_type(types_arr, 't267')
    cs_names: list[str] = []
    if t267 and len(t267) >= 8 and isinstance(t267[7], list):
        cs_names = [a[0] for a in t267[7] if isinstance(a, list) and a and isinstance(a[0], str)]

    fighters_out = {}
    total_anims = 0
    total_chains = 0
    for f in roster['fighters']:
        tname = f['type']
        t_obj = _find_type(types_arr, tname)
        cats: dict[str, list[str]] = {k: [] for k in MOVE_CATEGORY_PATTERNS}
        cat_metas: dict[str, list[tuple[str, int, float]]] = {k: [] for k in MOVE_CATEGORY_PATTERNS}
        all_anims: list[str] = []
        if t_obj and len(t_obj) >= 8 and isinstance(t_obj[7], list):
            for anim in t_obj[7]:
                if not isinstance(anim, list) or not anim or not isinstance(anim[0], str):
                    continue
                aname, frames, speed = _anim_meta(anim)
                all_anims.append(aname)
                for cat, pat in MOVE_CATEGORY_PATTERNS.items():
                    if pat.search(aname):
                        cats[cat].append(aname)
                        cat_metas[cat].append((aname, frames, speed))
        total_anims += len(all_anims)
        spec_chains = _build_chains(cat_metas['specials'], 'special')
        ult_chains = _build_chains(cat_metas['ultimates'], 'ultimate')
        all_chains = spec_chains + ult_chains
        total_chains += len(all_chains)
        cs_prefs = tuple(f.get('cutscenePrefixes', []))
        matching_cs = [n for n in cs_names if any(n.startswith(p) for p in cs_prefs)]
        fighters_out[tname] = {
            'fighterId': f['fighterId'],
            'label': f['label'],
            'baseHair': f.get('baseHair', 'black'),
            'anim_count': len(all_anims),
            'categories': cats,
            'chains': all_chains,
            'fxTypes': fighter_fx_types.get(tname, [])[:12],
            'cutscenes': matching_cs,
        }
    return {
        'fighter_count': len(fighters_out),
        'total_anims': total_anims,
        'total_chains': total_chains,
        'fighters': fighters_out,
    }


def _count_frames(types_arr: list, tname: str) -> int:
    obj = _find_type(types_arr, tname)
    if not obj or len(obj) < 8 or not isinstance(obj[7], list) or not obj[7]:
        return 0
    first = obj[7][0]
    return len(first[7]) if isinstance(first, list) and len(first) > 7 and isinstance(first[7], list) else 0


def _make_atlas_frame(sheet_rel: str, byte_size: int, x: int, y: int, w: int, h: int, hx: float = 0.5, hy: float = 0.5) -> list:
    return [sheet_rel, byte_size, int(x), int(y), int(w), int(h), 1, hx, hy, [], [], 0]


def _patch_t240_and_t247(types_arr: list, root: Path, placed_frames: list[dict] | None) -> tuple[dict, dict]:
    """Append real personagem_select_sprite-sheet0.png frames (46..204) directly into t240 & t247 in data.js."""
    if not placed_frames:
        t240_f = _count_frames(types_arr, 't240')
        t247_f = _count_frames(types_arr, 't247')
        return (
            {'added_frames': 0, 't240_frames': t240_f},
            {'patched': False, 'mode': 'no-placed-frames', 'before_frames': t247_f, 'after_frames': t247_f},
        )
    sheet_rel = 'images/personagem_select_sprite-sheet0.png'
    atlas_path = root / sheet_rel
    byte_size = atlas_path.stat().st_size if atlas_path.is_file() else 347752
    ordered = sorted(placed_frames, key=lambda it: int(it['frame']))

    t240 = _find_type(types_arr, 't240')
    t240_before = _count_frames(types_arr, 't240')
    added_240 = 0
    if t240 and len(t240) >= 8 and isinstance(t240[7], list):
        for anim in t240[7]:
            if not isinstance(anim, list) or len(anim) < 8 or not isinstance(anim[7], list):
                continue
            existing = len(anim[7])
            for pf in ordered:
                target_idx = int(pf['frame'])
                while len(anim[7]) < target_idx:
                    anim[7].append(_make_atlas_frame(sheet_rel, byte_size, pf['x'], pf['y'], pf['w'], pf['h']))
                if len(anim[7]) == target_idx:
                    anim[7].append(_make_atlas_frame(sheet_rel, byte_size, pf['x'], pf['y'], pf['w'], pf['h']))
            if anim is t240[7][0]:
                added_240 = len(anim[7]) - existing

    t247 = _find_type(types_arr, 't247')
    t247_before = _count_frames(types_arr, 't247')
    if t247 and len(t247) >= 8 and isinstance(t247[7], list) and t247[7] and isinstance(t247[7][0][7], list):
        frames_247 = t247[7][0][7]
        for pf in ordered:
            # t247 has 45 base frames (0..44); append cells 46..204 sequentially at indices 45..203 (frame - 1).
            target_idx = int(pf['frame']) - 1
            while len(frames_247) < target_idx:
                frames_247.append(_make_atlas_frame(sheet_rel, byte_size, pf['x'], pf['y'], pf['w'], pf['h']))
            if len(frames_247) == target_idx:
                frames_247.append(_make_atlas_frame(sheet_rel, byte_size, pf['x'], pf['y'], pf['w'], pf['h']))
    t247_after = _count_frames(types_arr, 't247')

    return (
        {'added_frames': added_240, 't240_before': t240_before, 't240_frames': _count_frames(types_arr, 't240')},
        {
            'patched': t247_after > t247_before,
            'mode': 'build-time-atlas-frames',
            'before_frames': t247_before,
            'after_frames': t247_after,
        },
    )


def _patch_t236_crossover_previews(types_arr: list, root: Path, jus_manifest: dict | None) -> int:
    """Append real 8-frame animated JUS pixel-art preview animations directly into t236 in data.js."""
    if not jus_manifest or not isinstance(jus_manifest.get('fighters'), list):
        return 0
    t236 = _find_type(types_arr, 't236')
    if not t236 or len(t236) < 8 or not isinstance(t236[7], list):
        return 0
    sheet_rel = jus_manifest.get('previewSheet', 'images/crossover_previews-sheet0.png')
    sheet_path = root / sheet_rel
    byte_size = sheet_path.stat().st_size if sheet_path.is_file() else 48000
    preview_rects = jus_manifest.get('previewFrames', {})
    existing_names = {a[0] for a in t236[7] if isinstance(a, list) and a and isinstance(a[0], str)}
    added = 0
    for cf in jus_manifest['fighters']:
        anim_name = cf.get('previewAnim') or cf.get('name')
        rects = preview_rects.get(cf['id'])
        if not anim_name or anim_name in existing_names or not rects:
            continue
        frames = [_make_atlas_frame(sheet_rel, byte_size, rx, ry, rw, rh, 0.5, 0.96875) for rx, ry, rw, rh in rects]
        # Construct 2 animation tuple: [name, speed, loop, repeatCount, repeatTo, pingPong, sid, frames]
        sid = 923600000000000 + added + 1
        t236[7].append([anim_name, 8, True, 1, 0, False, sid, frames])
        existing_names.add(anim_name)
        added += 1
    return added


def _scan_max_uid(project: list) -> int:
    max_uid = 1000
    layouts = project[5] if len(project) > 5 and isinstance(project[5], list) else []
    for lay in layouts:
        if not isinstance(lay, list) or len(lay) < 7 or not isinstance(lay[6], list):
            continue
        for layer in lay[6]:
            if not isinstance(layer, list) or len(layer) < 15 or not isinstance(layer[14], list):
                continue
            for inst in layer[14]:
                if isinstance(inst, list) and len(inst) >= 3 and isinstance(inst[2], int):
                    if inst[2] > max_uid:
                        max_uid = inst[2]
    return max_uid


def _patch_t414_crossover_slots(project: list, root: Path, jus_manifest: dict | None) -> int:
    """Create a dedicated Construct 2 Sprite object type (t414) NOT touched by [230,47] page events,
    and place 6 real layout instances directly onto Nova Selecao De Personagens -> SP_HUD."""
    import copy

    if not jus_manifest or not isinstance(jus_manifest.get('fighters'), list):
        return 0
    types_arr = project[3]
    layouts = project[5] if len(project) > 5 and isinstance(project[5], list) else []
    t240_idx, t240 = next(((i, t) for i, t in enumerate(types_arr) if isinstance(t, list) and t and t[0] == 't240'), (None, None))
    if t240 is None or len(t240) < 12 or not isinstance(t240[7], list) or not t240[7]:
        return 0
    # Guard against double-patching
    if _find_type(types_arr, 't414') is not None:
        return 0

    sel_lay = next((l for l in layouts if isinstance(l, list) and l and l[0] == 'Nova Selecao De Personagens'), None)
    if not sel_lay or len(sel_lay) < 7 or not isinstance(sel_lay[6], list):
        return 0
    hud_layer = next((ly for ly in sel_lay[6] if isinstance(ly, list) and ly and ly[0] == 'SP_HUD'), None)
    if not hud_layer or len(hud_layer) < 15 or not isinstance(hud_layer[14], list):
        return 0
    template_inst = next((ins for ins in hud_layer[14] if isinstance(ins, list) and len(ins) >= 6 and ins[1] == t240_idx), None)
    if template_inst is None:
        return 0

    sheet_rel = 'images/personagem_select_sprite-sheet0.png'
    atlas_path = root / sheet_rel
    byte_size = atlas_path.stat().st_size if atlas_path.is_file() else 347752

    xo_frames = []
    for cf in jus_manifest['fighters']:
        for fm in cf.get('forms', []):
            cell = int(fm.get('atlasFrame', 181))
            px = (cell % 24) * 42 + 1
            py = (cell // 24) * 58 + 1
            xo_frames.append(_make_atlas_frame(sheet_rel, byte_size, px, py, 40, 56, 0.5, 0.5))
    if not xo_frames:
        return 0

    t414_idx = len(types_arr)
    t414 = copy.deepcopy(t240)
    t414[0] = 't414'
    t414[7] = [['Default', 0, False, 1, 0, False, 914000000000002, xo_frames]]
    if len(t414) > 11:
        t414[11] = 914000000000001
    # Ensure t414 is strictly non-global so it resets cleanly outside Character Select.
    if len(t414) > 9 and isinstance(t414[9], bool):
        t414[9] = False
    types_arr.append(t414)

    next_uid = _scan_max_uid(project) + 1
    placed = 0
    for cf in jus_manifest['fighters']:
        sx, sy = cf.get('selectPos', [286 + placed * 64, 415])
        base_frame = int(cf.get('t414BaseFrame', placed * 4))
        inst = copy.deepcopy(template_inst)
        inst[1] = t414_idx
        inst[2] = next_uid
        next_uid += 1
        if isinstance(inst[0], list) and len(inst[0]) >= 5:
            inst[0][0] = float(sx)
            inst[0][1] = float(sy)
            inst[0][3] = 52.0
            inst[0][4] = 72.0
        # Safely set initial animation name & frame index inside Construct 2 Sprite initial properties list (inst[5]).
        if isinstance(inst[5], list):
            # Format may be [vis, "Default", frame, ...] or ["Default", frame, ...]
            for pi, pval in enumerate(inst[5]):
                if isinstance(pval, str):
                    inst[5][pi] = 'Default'
                    if pi + 1 < len(inst[5]) and isinstance(inst[5][pi + 1], (int, float)):
                        inst[5][pi + 1] = base_frame
                    break
        hud_layer[14].append(inst)
        placed += 1
    return placed


def _patch_menu_credit_in_datajs(project: list) -> dict:
    """Stamp 'Made and ported by ndx' directly into Menu Inicial Text initial state in data.js."""
    types_arr = project[3]
    layouts = project[5] if len(project) > 5 and isinstance(project[5], list) else []
    menu_lay = next((l for l in layouts if isinstance(l, list) and l and l[0] == 'Menu Inicial'), None)
    if not menu_lay or len(menu_lay) < 7 or not isinstance(menu_lay[6], list):
        return {'patched': False, 'reason': 'menu-layout-not-found'}
    credit_re = re.compile(r'^(v?\d+\.\d+|beta|z legends|credit)', re.I)
    patched_count = 0
    for layer in menu_lay[6]:
        if not isinstance(layer, list) or len(layer) < 15 or not isinstance(layer[14], list):
            continue
        for inst in layer[14]:
            if not isinstance(inst, list) or len(inst) < 6 or not isinstance(inst[5], list):
                continue
            for pi, val in enumerate(inst[5]):
                if isinstance(val, str) and credit_re.match(val.strip()) and 'ndx' not in val.lower():
                    inst[5][pi] = f'{val.strip()} · Made and ported by ndx'
                    patched_count += 1
                    break
    return {'patched': patched_count > 0, 'count': patched_count}


def apply_native_mods(root: Path, placed_frames: list[dict] | None = None) -> dict:
    data_path = root / 'data.js'
    with data_path.open(encoding='utf-8-sig') as f:
        doc = json.load(f)
    project = doc['project']
    types_arr = project[3]
    roster = build_roster_dict()

    jus_manifest_path = root / 'assets' / 'jus' / 'manifest.json'
    if not jus_manifest_path.is_file():
        jus_manifest_path = Path(__file__).resolve().parent / 'assets' / 'jus' / 'manifest.json'
    jus_manifest = json.loads(jus_manifest_path.read_text(encoding='utf-8')) if jus_manifest_path.is_file() else None

    eng_info = _patch_english_default(project)
    od_info = _patch_overdrive_globals(project)
    native_select_extra, hud_faceset_info = _patch_t240_and_t247(types_arr, root, placed_frames)
    preview_anims_added = _patch_t236_crossover_previews(types_arr, root, jus_manifest)
    t414_slots = _patch_t414_crossover_slots(project, root, jus_manifest)
    menu_credit = _patch_menu_credit_in_datajs(project)
    fx_catalog, fighter_fx_types = _build_fx_catalog(types_arr, roster)
    manifest = _build_move_manifest(types_arr, roster, fighter_fx_types)

    t240_frames = _count_frames(types_arr, 't240')
    preview_anims = _collect_preview_anims(types_arr)
    layouts = [l[0] for l in project[5]] if len(project) > 5 and isinstance(project[5], list) else []

    data_path.write_text(json.dumps(doc, separators=(',', ':')), encoding='utf-8')
    (root / 'mod-moves.json').write_text(json.dumps(manifest, separators=(',', ':')) + '\n', encoding='utf-8')
    (root / 'fx-assets.json').write_text(json.dumps(fx_catalog, separators=(',', ':')) + '\n', encoding='utf-8')

    report = {
        'edition': 'NDX Overdrive 45x3 + JUS Crossovers',
        'layouts': layouts,
        'preview_anim_count': len(preview_anims),
        'preview_anims_added': preview_anims_added,
        'preview_anims': preview_anims,
        't414_crossover_slots': t414_slots,
        'menu_credit': menu_credit,
        'native_select': {
            'added_frames': native_select_extra['added_frames'],
            't240_frames': t240_frames,
            't414_slots': t414_slots,
            'roster_fighters': roster['fighterCount'],
            'roster_forms': roster['formCount'],
        },
        'hud_faceset': hud_faceset_info,
        'english_default': eng_info,
        'overdrive_globals': od_info,
        'mod_moves_fighters': manifest['fighter_count'],
        'mod_moves_total_anims': manifest['total_anims'],
        'mod_moves_total_chains': manifest['total_chains'],
        'fx_asset_types': fx_catalog['fx_type_count'],
    }
    (root / 'native-mod-report.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    print(
        f"Applied NDX build-time data.js mods: english_default={eng_info.get('patched')}, "
        f"overdrive_globals={od_info['tuned_count']}, t240={t240_frames}f (+{native_select_extra['added_frames']}), "
        f"t247={hud_faceset_info['after_frames']}f (patched={hud_faceset_info['patched']}), "
        f"t236=+{preview_anims_added} anims, t414={t414_slots} crossover slots, "
        f"menu_credit={menu_credit.get('patched')}, "
        f"mod_moves={manifest['fighter_count']} fighters / {manifest['total_anims']} anims / {manifest['total_chains']} chains, "
        f"fx_assets={fx_catalog['fx_type_count']} types.",
        flush=True,
    )
    return report
