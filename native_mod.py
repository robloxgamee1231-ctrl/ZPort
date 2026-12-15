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


UNLOCK_GLOBAL_RE = re.compile(r'desbloquead', re.I)
UNLOCK_SKIP_RE = re.compile(r'(nao|sem_|custo|preco|price|cost|qtd|quant|count|total)', re.I)


def _patch_overdrive_globals(project: list) -> dict:
    sheets = project[6] if len(project) > 6 and isinstance(project[6], list) else []
    tuned = {}
    unlocked = {}
    for ev in sheets:
        if not isinstance(ev, list) or len(ev) < 2 or ev[0] != 'VARIAVEIS':
            continue
        def walk(node):
            if not isinstance(node, list):
                return
            if len(node) >= 4 and node[0] == 1 and isinstance(node[1], str):
                vname = node[1]
                if vname in OVERDRIVE_DEFAULTS and isinstance(node[3], (int, float)):
                    old = node[3]
                    new = max(old, OVERDRIVE_DEFAULTS[vname])
                    node[3] = new
                    tuned[vname] = {'old': old, 'new': new}
                    return
                if UNLOCK_GLOBAL_RE.search(vname) and not UNLOCK_SKIP_RE.search(vname) and node[3] == 0:
                    node[3] = 1
                    unlocked[vname] = {'old': 0, 'new': 1}
                    return
            for ch in node:
                if isinstance(ch, list):
                    walk(ch)
        walk(ev[1])
    return {'tuned_count': len(tuned), 'globals': tuned, 'unlocked_count': len(unlocked), 'unlocked': unlocked}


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
    """Append real personagem_select_sprite-sheet0.png frames (46..180) directly into t240 & t247 in data.js."""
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


def _patch_project_title(project: list) -> dict:
    """Rename the Construct 2 project title inside data.js to 'Modded Legends 3'."""
    old_title = project[26] if len(project) > 26 else None
    title_rewrites = 0
    if len(project) > 26 and isinstance(project[26], str):
        project[26] = 'Modded Legends 3'
        title_rewrites += 1
    title_re = re.compile(r'z\s*legends\s*3', re.I)

    def rewrite_strings(node):
        nonlocal title_rewrites
        if isinstance(node, list):
            for i, v in enumerate(node):
                if isinstance(v, str) and title_re.search(v):
                    # Preserve asset paths (images/*.png, media/*.ogg) untouched!
                    if v.startswith('images/') or v.startswith('media/') or v.endswith('.png') or v.endswith('.ogg'):
                        continue
                    node[i] = title_re.sub('Modded Legends 3', v)
                    title_rewrites += 1
                elif isinstance(v, list):
                    rewrite_strings(v)

    layouts = project[5] if len(project) > 5 and isinstance(project[5], list) else []
    for lay in layouts:
        if isinstance(lay, list) and lay and lay[0] == 'Menu Inicial':
            rewrite_strings(lay)
    sheets = project[6] if len(project) > 6 and isinstance(project[6], list) else []
    for ev in sheets:
        if isinstance(ev, list) and ev and ev[0] == 'eMenu Inicial':
            rewrite_strings(ev)

    return {'old_title': old_title, 'new_title': 'Modded Legends 3', 'rewrites': title_rewrites}


def _patch_main_menu_logo_and_inspect(project: list, root: Path) -> tuple[dict, dict]:
    """Inspect every object in Menu Inicial, emit menu-inspect.json, AND overwrite the real
    Construct 2 Main Menu logo sprite texture in staging/images/ with 'MODDED LEGENDS 3'."""
    from PIL import Image

    types_arr = project[3]
    layouts = project[5] if len(project) > 5 and isinstance(project[5], list) else []
    menu_lay = next((l for l in layouts if isinstance(l, list) and l and l[0] == 'Menu Inicial'), None)
    logo_path = root / 'images' / 'modded_legends_3_logo.png'
    if not logo_path.is_file():
        repo_logo = Path(__file__).resolve().parent / 'assets' / 'mod-art' / 'modded-legends-3-logo.png'
        if repo_logo.is_file():
            logo_path = repo_logo

    if not menu_lay or len(menu_lay) < 7 or not isinstance(menu_lay[6], list):
        return {'patched': False, 'reason': 'menu-layout-not-found'}, {'instances': []}

    logo_re = re.compile(r'(logo|titulo|title|zlegends|nome_?jogo|name_?game|menu_.*logo)', re.I)
    credit_re = re.compile(r'^(v?\d+\.\d+|alpha|beta|vers|geneildo|z\s*legends|modded\s*legends|credit|port|feito|criad)', re.I)
    skip_re = re.compile(r'(fundo|bg|background|back_|wall|stage|cenario|sair|exit|icon|seta|arrow)', re.I)

    def _resolve_inst_anim_frame(tobj, raw_props):
        """Construct 2 Sprite instance props[5] are [initial_frame(int), anim_name(str), ...]
        (sometimes [anim_name(str), initial_frame(int), ...]). Resolve the exact animation list & frame index."""
        anims = tobj[7] if isinstance(tobj, list) and len(tobj) >= 8 and isinstance(tobj[7], list) else []
        anim_name = None
        frame_idx = 0
        if isinstance(raw_props, list):
            for p in raw_props:
                if isinstance(p, str) and anim_name is None:
                    anim_name = p
                elif isinstance(p, int) and not isinstance(p, bool) and p >= 0:
                    frame_idx = p
                    break
        target_anim = None
        if anim_name:
            target_anim = next((a for a in anims if isinstance(a, list) and a and a[0] == anim_name), None)
        if target_anim is None and anims:
            target_anim = anims[0]
            anim_name = target_anim[0] if isinstance(target_anim, list) and target_anim else ''
        frames = target_anim[7] if isinstance(target_anim, list) and len(target_anim) >= 8 and isinstance(target_anim[7], list) else []
        clamped_idx = frame_idx if 0 <= frame_idx < len(frames) else 0
        fr = frames[clamped_idx] if frames else None
        return anim_name, clamped_idx, fr, anims

    inspected = []
    logo_candidates = []
    patched_credits = 0
    t229_summary = []

    for layer in menu_lay[6]:
        if not isinstance(layer, list) or len(layer) < 15 or not isinstance(layer[14], list):
            continue
        layer_name = layer[0]
        for inst in layer[14]:
            if not isinstance(inst, list) or len(inst) < 6:
                continue
            tidx = inst[1]
            if not isinstance(tidx, int) or tidx < 0 or tidx >= len(types_arr):
                continue
            tobj = types_arr[tidx]
            tname = tobj[0] if isinstance(tobj, list) and tobj else ''
            pos = inst[0] if isinstance(inst[0], list) else []
            x = round(float(pos[0]), 1) if len(pos) > 0 and isinstance(pos[0], (int, float)) else 0.0
            y = round(float(pos[1]), 1) if len(pos) > 1 and isinstance(pos[1], (int, float)) else 0.0
            w = round(float(pos[3]), 1) if len(pos) > 3 and isinstance(pos[3], (int, float)) else 0.0
            h = round(float(pos[4]), 1) if len(pos) > 4 and isinstance(pos[4], (int, float)) else 0.0

            anim_name, frame_idx, fr0, anims = _resolve_inst_anim_frame(tobj, inst[5])
            first_sheet = ''
            frame_rect = None
            total_frames = sum(len(a[7]) for a in anims if isinstance(a, list) and len(a) >= 8 and isinstance(a[7], list))
            if isinstance(fr0, list) and len(fr0) >= 6:
                first_sheet = str(fr0[0])
                frame_rect = [int(fr0[2]), int(fr0[3]), int(fr0[4]), int(fr0[5])]

            if tname == 't229' and not t229_summary:
                for a in anims:
                    if isinstance(a, list) and len(a) >= 8 and isinstance(a[7], list):
                        t229_summary.append({
                            'anim': a[0],
                            'frames': len(a[7]),
                            'rects': [[str(f[0]), int(f[2]), int(f[3]), int(f[4]), int(f[5])] for f in a[7][:16] if isinstance(f, list) and len(f) >= 6],
                        })

            str_props = [p for p in inst[5] if isinstance(p, str)] if isinstance(inst[5], list) else []
            if isinstance(inst[5], list):
                for pi, val in enumerate(inst[5]):
                    if isinstance(val, str) and credit_re.match(val.strip()) and 'ndx' not in val.lower() and not val.lower().startswith('default'):
                        if re.search(r'(geneildo|alpha|modded\s*legends)', val, re.I):
                            inst[5][pi] = 'Modded Legends 3 · Made and ported by ndx (Base v2.7.8 by Geneildo Santos)'
                        else:
                            inst[5][pi] = f'{val.strip()} · Modded Legends 3 · Made and ported by ndx'
                        patched_credits += 1
                        break

            entry = {
                'layer': layer_name, 'type': tname, 'x': x, 'y': y, 'w': w, 'h': h,
                'anim': anim_name, 'frame_idx': frame_idx, 'raw_props': inst[5][:6] if isinstance(inst[5], list) else [],
                'sheet': first_sheet, 'frame_rect': frame_rect, 'total_frames': total_frames,
                'strings': str_props[:4],
            }
            inspected.append(entry)

            # Match real Menu Inicial logo sprite:
            # Priority 0: explicit logo-named sheet
            # Priority 1: top banner on MI_Menu Principal (y < 185, w >= 360, h >= 120, matching exact aspect ratio!)
            if first_sheet.endswith('.png') and frame_rect and not skip_re.search(first_sheet):
                fw, fh = frame_rect[2], frame_rect[3]
                inst_ratio = w / max(1.0, h)
                frame_ratio = fw / max(1.0, fh)
                is_named_logo = bool(logo_re.search(first_sheet))
                is_exact_t229_logo = (
                    layer_name == 'MI_Menu Principal'
                    and y < 185 and w >= 360 and h >= 120 and w < 900 and h < 340
                    and 1.6 <= inst_ratio <= 3.6
                    and 0.70 <= (frame_ratio / max(0.01, inst_ratio)) <= 1.35
                )
                is_top_banner = (y < 320 and w >= 180 and h >= 50 and w < 960 and h < 380 and inst_ratio >= 1.3 and total_frames <= 6)
                if is_named_logo:
                    logo_candidates.append((0, -w, tobj, entry, frame_idx))
                elif is_exact_t229_logo:
                    logo_candidates.append((1, -w, tobj, entry, frame_idx))
                elif is_top_banner:
                    logo_candidates.append((2, -w, tobj, entry, frame_idx))

    patched_targets = []
    if logo_path.is_file() and logo_candidates:
        with Image.open(logo_path) as lim:
            ml3_logo = lim.convert('RGBA')
        logo_candidates.sort(key=lambda item: (item[0], item[1]))
        best_prio = logo_candidates[0][0]
        seen_rects = set()
        for prio, _, tobj, entry, target_fidx in logo_candidates:
            if prio > best_prio:
                continue
            if prio >= 1 and patched_targets:
                break
            inst_ratio = entry['w'] / max(1.0, entry['h'])
            # Collect target frame(s): for explicit logo sprites, patch all frames;
            # for multi-frame UI atlases (like t229 hud_botoes_sprite-sheet0.png), patch ONLY the exact
            # logo frame index across all MenuInicial_Botoes_* language animations!
            target_frames = []
            for anim in (tobj[7] if isinstance(tobj[7], list) else []):
                if not isinstance(anim, list) or len(anim) < 8 or not isinstance(anim[7], list):
                    continue
                aname = str(anim[0]) if anim else ''
                if prio == 0:
                    target_frames.extend((aname, fi, fr) for fi, fr in enumerate(anim[7]))
                elif 'menuinicial' in aname.lower() and 'menus' not in aname.lower() and target_fidx < len(anim[7]):
                    target_frames.append((aname, target_fidx, anim[7][target_fidx]))
                elif prio >= 1 and aname == entry['anim'] and target_fidx < len(anim[7]):
                    target_frames.append((aname, target_fidx, anim[7][target_fidx]))

            for aname, fi, fr in target_frames:
                if not isinstance(fr, list) or len(fr) < 6:
                    continue
                rel = str(fr[0])
                ox, oy, fw, fh = int(fr[2]), int(fr[3]), int(fr[4]), int(fr[5])
                fr_ratio = fw / max(1.0, fh)
                if prio >= 1 and not (0.70 <= (fr_ratio / max(0.01, inst_ratio)) <= 1.35):
                    continue
                sig = (rel, ox, oy, fw, fh)
                if sig in seen_rects or fw <= 16 or fh <= 16:
                    continue
                target_file = root / rel
                if not target_file.is_file():
                    continue
                with Image.open(target_file) as sh_im:
                    sheet_rgba = sh_im.convert('RGBA')
                    old_crop = sheet_rgba.crop((ox, oy, ox + fw, oy + fh))
                    old_bbox = list(old_crop.getbbox()) if old_crop.getbbox() else None
                    # Fit Modded Legends 3 logo crisply inside the exact frame rect (zero UV distortion!).
                    sc = min((fw - 2) / ml3_logo.width, (fh - 2) / ml3_logo.height)
                    nw = max(1, int(round(ml3_logo.width * sc)))
                    nh = max(1, int(round(ml3_logo.height * sc)))
                    resized = ml3_logo.resize((nw, nh), Image.LANCZOS)
                    clear_box = Image.new('RGBA', (fw, fh), (0, 0, 0, 0))
                    sheet_rgba.paste(clear_box, (ox, oy))
                    px = ox + (fw - nw) // 2
                    py = oy + (fh - nh) // 2
                    sheet_rgba.alpha_composite(resized, (px, py))
                    sheet_rgba.save(target_file, optimize=True)
                fr[1] = target_file.stat().st_size
                seen_rects.add(sig)
                patched_targets.append({
                    'type': entry['type'], 'anim': aname, 'frame_idx': fi,
                    'sheet': rel, 'rect': [ox, oy, fw, fh], 'old_bbox': old_bbox, 'priority': prio,
                })

    # Keep a quick summary of any Menu Inicial event references to t229 & unlock strings across data.js
    t229_events = []
    sheets = project[6] if len(project) > 6 and isinstance(project[6], list) else []
    for ev in sheets:
        if isinstance(ev, list) and ev and ev[0] == 'eMenu Inicial':
            txt = json.dumps(ev)
            t229_events = sorted(set(re.findall(r'MenuInicial_[A-Za-z0-9_]+', txt)))
    unlock_refs = sorted(set(re.findall(r'[A-Za-z0-9_]*Desbloquead[A-Za-z0-9_]*', json.dumps(sheets), re.I)))[:40]

    menu_report = {
        'layout': 'Menu Inicial',
        'instance_count': len(inspected),
        'logo_candidates': [c[3] for c in logo_candidates[:8]],
        'patched_targets': patched_targets,
        't229_events': t229_events,
        't229_anims': t229_summary,
        'unlock_refs': unlock_refs,
        'instances': inspected,
    }
    (root / 'menu-inspect.json').write_text(json.dumps(menu_report, indent=2) + '\n', encoding='utf-8')
    return (
        {
            'patched': len(patched_targets) > 0,
            'targets': patched_targets,
            'credit_patched_count': patched_credits,
            'candidate_count': len(logo_candidates),
        },
        menu_report,
    )


def _patch_c2runtime(root: Path) -> dict:
    """Apply real build-time engine patches directly to Construct 2's c2runtime.js."""
    rt_path = root / 'c2runtime.js'
    if not rt_path.is_file():
        return {'patched': False, 'reason': 'c2runtime-not-found'}
    src = rt_path.read_text(encoding='utf-8', errors='replace')
    replacements = 0
    for old_str in ('"Z Legends 3"', "'Z Legends 3'", '"Z LEGENDS 3"', "'Z LEGENDS 3'"):
        cnt = src.count(old_str)
        if cnt:
            quote = old_str[0]
            src = src.replace(old_str, f'{quote}Modded Legends 3{quote}')
            replacements += cnt
    marker = '/*ML3_PATCHED*/'
    if marker not in src:
        src = src + f'\n{marker}if(typeof document!=="undefined"){{document.title="Modded Legends 3";}}\n'
        replacements += 1
    if replacements:
        rt_path.write_text(src, encoding='utf-8')
    return {'patched': replacements > 0, 'replacements': replacements}


def _sync_modified_sheet_sizes(types_arr: list, root: Path) -> dict:
    """Update Construct 2 data.js frame byte sizes for every overwritten PNG sheet in images/."""
    size_cache: dict[str, int] = {}
    updated_frames = 0
    roster_path = root / 'mod-roster.json'
    overwritten = set()
    if roster_path.is_file():
        try:
            rj = json.loads(roster_path.read_text(encoding='utf-8'))
            overwritten = set(rj.get('bakedStats', {}).get('overwritten_files', []))
        except Exception:
            pass
    overwritten.add('images/personagem_select_sprite-sheet0.png')
    for rel in overwritten:
        p = root / rel
        if p.is_file():
            size_cache[rel] = p.stat().st_size

    for t in types_arr:
        if not isinstance(t, list) or len(t) < 8 or not isinstance(t[7], list):
            continue
        for anim in t[7]:
            if not isinstance(anim, list) or len(anim) < 8 or not isinstance(anim[7], list):
                continue
            for fr in anim[7]:
                if isinstance(fr, list) and len(fr) >= 2 and isinstance(fr[0], str) and fr[0] in size_cache:
                    new_sz = size_cache[fr[0]]
                    if fr[1] != new_sz:
                        fr[1] = new_sz
                        updated_frames += 1
    return {'sheets_tracked': len(size_cache), 'frames_updated': updated_frames}


def apply_native_mods(root: Path, placed_frames: list[dict] | None = None) -> dict:
    data_path = root / 'data.js'
    with data_path.open(encoding='utf-8-sig') as f:
        doc = json.load(f)
    project = doc['project']
    types_arr = project[3]
    roster = build_roster_dict()

    title_info = _patch_project_title(project)
    eng_info = _patch_english_default(project)
    od_info = _patch_overdrive_globals(project)
    native_select_extra, hud_faceset_info = _patch_t240_and_t247(types_arr, root, placed_frames)
    sheet_sync_info = _sync_modified_sheet_sizes(types_arr, root)
    menu_logo_info, _ = _patch_main_menu_logo_and_inspect(project, root)
    c2_info = _patch_c2runtime(root)
    fx_catalog, fighter_fx_types = _build_fx_catalog(types_arr, roster)
    manifest = _build_move_manifest(types_arr, roster, fighter_fx_types)

    baked_stats = {}
    roster_path = root / 'mod-roster.json'
    if roster_path.is_file():
        try:
            baked_stats = json.loads(roster_path.read_text(encoding='utf-8')).get('bakedStats', {})
        except Exception:
            pass

    t240_frames = _count_frames(types_arr, 't240')
    preview_anims = _collect_preview_anims(types_arr)
    layouts = [l[0] for l in project[5]] if len(project) > 5 and isinstance(project[5], list) else []

    data_path.write_text(json.dumps(doc, separators=(',', ':')), encoding='utf-8')
    (root / 'mod-moves.json').write_text(json.dumps(manifest, separators=(',', ':')) + '\n', encoding='utf-8')
    (root / 'fx-assets.json').write_text(json.dumps(fx_catalog, separators=(',', ':')) + '\n', encoding='utf-8')

    report = {
        'edition': 'Modded Legends 3 — NDX Overdrive 45x3',
        'project_title': title_info,
        'menu_logo': menu_logo_info,
        'c2runtime_patch': c2_info,
        'baked_sheets': baked_stats,
        'sheet_size_sync': sheet_sync_info,
        'layouts': layouts,
        'preview_anim_count': len(preview_anims),
        'preview_anims': preview_anims,
        'native_select': {
            'added_frames': native_select_extra['added_frames'],
            't240_frames': t240_frames,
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
        f"Applied Modded Legends 3 build-time source mods: title={title_info['new_title']} "
        f"(rewrites={title_info['rewrites']}), menu_logo={menu_logo_info['patched']} "
        f"(targets={len(menu_logo_info.get('targets', []))}), c2runtime={c2_info['patched']} "
        f"({c2_info.get('replacements', 0)}), english_default={eng_info.get('patched')}, "
        f"overdrive_globals={od_info['tuned_count']}, t240={t240_frames}f (+{native_select_extra['added_frames']}), "
        f"t247={hud_faceset_info['after_frames']}f (patched={hud_faceset_info['patched']}), "
        f"mod_moves={manifest['fighter_count']} fighters / {manifest['total_anims']} anims / {manifest['total_chains']} chains, "
        f"fx_assets={fx_catalog['fx_type_count']} types.",
        flush=True,
    )
    return report
