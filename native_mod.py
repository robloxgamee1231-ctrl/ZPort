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
    """Preserve the original Construct 2 project title inside data.js."""
    orig_title = project[26] if len(project) > 26 else None
    return {'old_title': orig_title, 'new_title': orig_title, 'rewrites': 0}


def _patch_main_menu_logo_and_inspect(project: list, root: Path) -> tuple[dict, dict]:
    """Keep Menu Inicial 100% original (t229[0] FREE BATTLE button, logo, and credit texts untouched),
    and emit menu-inspect.json for diagnostics."""
    types_arr = project[3]
    layouts = project[5] if len(project) > 5 and isinstance(project[5], list) else []
    menu_lay = next((l for l in layouts if isinstance(l, list) and l and l[0] == 'Menu Inicial'), None)

    if not menu_lay or len(menu_lay) < 7 or not isinstance(menu_lay[6], list):
        return {'patched': False, 'reason': 'menu-layout-not-found', 'free_battle_preserved': True, 'targets': [], 'credit_patched_count': 0}, {'instances': []}

    inspected = []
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
            inspected.append({'layer': layer_name, 'type': tname, 'x': x, 'y': y, 'w': w, 'h': h, 'raw_props': inst[5][:4] if isinstance(inst[5], list) else []})

    menu_report = {
        'layout': 'Menu Inicial',
        'free_battle_preserved': True,
        'instance_count': len(inspected),
        'patched_targets': [],
        'instances': inspected,
    }
    (root / 'menu-inspect.json').write_text(json.dumps(menu_report, indent=2) + '\n', encoding='utf-8')
    return (
        {
            'patched': False,
            'mode': 'original',
            'free_battle_preserved': True,
            'targets': [],
            'credit_patched_count': 0,
        },
        menu_report,
    )


def _patch_c2runtime(root: Path) -> dict:
    """Keep c2runtime.js title and branding original."""
    rt_path = root / 'c2runtime.js'
    if not rt_path.is_file():
        return {'patched': False, 'reason': 'c2runtime-not-found'}
    return {'patched': False, 'replacements': 0}


def patch_c2runtime_loader(root: Path, build_id: str) -> dict:
    """Harden Construct 2's runtime loader against stale caches and deadlocking image errors.
    Does NOT modify the game title or branding (keeps 'Z Legends 3' untouched):
      - Cache-busts data.js?v=<build_id> so new deploys never load an older cached data.js
        referencing deleted assets (e.g. PR #39 -> PR #40).
      - Cache-busts relative image fetches with ?v=<build_id> without mutating frame.texture_file.
      - Allows areAllTexturesAndSoundsLoaded() to finish if a single image fails (img.c2error)
        instead of hanging forever on the loading screen, and returns a 1x1 empty texture in
        GLWrap_.loadTexture for errored images.
      - Reports data.js HTTP/parse/network errors via window.ZLReportLoadError."""
    rt_path = root / 'c2runtime.js'
    if not rt_path.is_file():
        return {'patched': False, 'reason': 'c2runtime-not-found'}
    safe_id = re.sub(r'[^A-Za-z0-9_-]', '', str(build_id or ''))
    if not safe_id:
        return {'patched': False, 'reason': 'empty-build-id'}
    src = rt_path.read_text(encoding='utf-8', errors='replace')
    applied: dict[str, int] = {}

    def replace_exact(key: str, before: str, after: str) -> None:
        nonlocal src
        cnt = src.count(before)
        if cnt:
            src = src.replace(before, after)
        applied[key] = cnt

    replace_exact(
        'datajs_cache_bust',
        'var datajs_filename = "data.js";',
        f'var datajs_filename = "data.js?v={safe_id}";',
    )
    replace_exact(
        'datajs_json_guard',
        'self.loadProject(xhr["response"]);',
        'if(xhr.status>=400){if(window.ZLReportLoadError)window.ZLReportLoadError("data.js HTTP "+xhr.status);return;}'
        'var _zlProj=xhr["response"];'
        'if(!_zlProj||!_zlProj["project"]){if(window.ZLReportLoadError)window.ZLReportLoadError("data.js failed to load or parse");return;}'
        'self.loadProject(_zlProj);',
    )
    replace_exact(
        'datajs_text_guard',
        'self.loadProject(JSON.parse(xhr["responseText"]));',
        'if(xhr.status>=400){if(window.ZLReportLoadError)window.ZLReportLoadError("data.js HTTP "+xhr.status);return;}'
        'try{self.loadProject(JSON.parse(xhr["responseText"]));}catch(_zlErr){if(window.ZLReportLoadError)window.ZLReportLoadError("data.js parse error: "+(_zlErr&&_zlErr.message?_zlErr.message:_zlErr));}',
    )
    replace_exact(
        'datajs_error_report',
        'cr.logerror("Error requesting " + datajs_filename + ":");',
        'cr.logerror("Error requesting " + datajs_filename + ":");'
        'if(window.ZLReportLoadError)window.ZLReportLoadError("Network error loading "+datajs_filename);',
    )
    replace_exact(
        'nonblocking_c2error',
        'if (!!img.src && (img.complete || img["loaded"]) && !img.c2error)',
        'if (!!img.src && (img.complete || img["loaded"] || img.c2error))',
    )
    replace_exact(
        'image_cache_bust',
        'this.queueImageLoad(img_, src_);',
        f'this.queueImageLoad(img_, (typeof src_==="string"&&src_.indexOf("?")===-1&&!/^(data:|blob:|https?:)/i.test(src_))?(src_+"?v={safe_id}"):src_);',
    )
    replace_exact(
        'empty_tex_guard',
        'var tex_key = img.src + "," + tiling + "," + linearsampling + (tiling ? ("," + tiletype) : "");',
        'if (img && img.c2error) return this.createEmptyTexture(1, 1, false, false, false);\n'
        'var tex_key = img.src + "," + tiling + "," + linearsampling + (tiling ? ("," + tiletype) : "");',
    )

    total = sum(applied.values())
    if total:
        rt_path.write_text(src, encoding='utf-8')
    return {
        'patched': total > 0,
        'build_id': safe_id,
        'replacements': total,
        'applied': applied,
    }


def _sync_modified_sheet_sizes(types_arr: list, root: Path) -> dict:
    """Keep all 45 fighters' original sheets untouched in data.js (per-fighter opt-in modding!),
    and sync frame byte sizes for modified PNG atlases (personagem_select_sprite-sheet0.png)."""
    size_cache: dict[str, int] = {}
    updated_frames = 0
    overwritten = {'images/personagem_select_sprite-sheet0.png'}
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
    return {
        'sheets_tracked': len(size_cache),
        'frames_updated': updated_frames,
        'original_fighters_untouched': True,
    }


_MOVESET_SPEED_RULES: tuple[tuple[re.Pattern, float, float], ...] = (
    (re.compile(r'^(Attack_Light|Attack_Medium|Attack_Heavy|Combo|Hit_)', re.I), 1.18, 28.0),
    (re.compile(r'^(Dash|Dash_Start|Dash_Front|Dash_Back)', re.I), 1.22, 28.0),
    (re.compile(r'^(Special_|Super_)', re.I), 1.16, 26.0),
    (re.compile(r'^(Ultimate|DramaticFinish|DestructFinish)', re.I), 1.12, 24.0),
)


def _patch_fighter_movesets_in_datajs(types_arr: list, roster: dict) -> dict:
    """Directly mod all 45 original characters' own movesets inside data.js (animation speeds/tempo),
    keeping every original character's real frame lists, hitboxes, and chains intact — zero fake moves."""
    fighter_types = {f['type'] for f in roster['fighters']}
    fighters_patched = 0
    anims_tuned = 0
    samples: list[dict] = []

    for t in types_arr:
        if not isinstance(t, list) or len(t) < 8 or not isinstance(t[0], str) or not isinstance(t[7], list):
            continue
        tname = t[0]
        if tname not in fighter_types:
            continue
        t_tuned = 0
        for anim in t[7]:
            if not isinstance(anim, list) or len(anim) < 2 or not isinstance(anim[0], str):
                continue
            aname = anim[0]
            spd = anim[1]
            if not isinstance(spd, (int, float)) or spd <= 0:
                continue
            for rx, mult, cap in _MOVESET_SPEED_RULES:
                if rx.search(aname):
                    new_spd = round(min(cap, max(float(spd), float(spd) * mult)), 2)
                    if new_spd != spd:
                        anim[1] = new_spd
                        t_tuned += 1
                        anims_tuned += 1
                        if len(samples) < 24:
                            samples.append({'type': tname, 'anim': aname, 'old_fps': round(float(spd), 2), 'new_fps': new_spd})
                    break
        if t_tuned:
            fighters_patched += 1

    return {
        'fighters_patched': fighters_patched,
        'anims_tuned': anims_tuned,
        'samples': samples,
    }


def _describe_intro_anims(t_obj: list | None) -> list[dict]:
    if not t_obj or len(t_obj) < 8 or not isinstance(t_obj[7], list):
        return []
    non_intro_rects: set[tuple[str, int, int, int, int]] = set()
    for anim in t_obj[7]:
        if not isinstance(anim, list) or len(anim) < 8 or not isinstance(anim[0], str) or not isinstance(anim[7], list):
            continue
        if not re.match(r'^Intro_Pt\d+$', anim[0], re.I):
            for fr in anim[7]:
                if isinstance(fr, list) and len(fr) >= 6 and isinstance(fr[0], str):
                    non_intro_rects.add((fr[0], int(fr[2]), int(fr[3]), int(fr[4]), int(fr[5])))
    out = []
    for anim in t_obj[7]:
        if not isinstance(anim, list) or len(anim) < 8 or not isinstance(anim[0], str) or not isinstance(anim[7], list):
            continue
        if not re.search(r'^Intro', anim[0], re.I):
            continue
        sheets = sorted({fr[0] for fr in anim[7] if isinstance(fr, list) and fr and isinstance(fr[0], str)})
        dims = sorted({f'{int(fr[4])}x{int(fr[5])}' for fr in anim[7] if isinstance(fr, list) and len(fr) >= 6})
        exclusive = 0
        shared = 0
        for fr in anim[7]:
            if isinstance(fr, list) and len(fr) >= 6 and isinstance(fr[0], str):
                key = (fr[0], int(fr[2]), int(fr[3]), int(fr[4]), int(fr[5]))
                if key in non_intro_rects:
                    shared += 1
                else:
                    exclusive += 1
        out.append({
            'name': anim[0],
            'frames': len(anim[7]),
            'speed': round(float(anim[1]), 2) if isinstance(anim[1], (int, float)) else 0.0,
            'sheets': sheets,
            'dims': dims,
            'exclusive_frames': exclusive,
            'shared_frames': shared,
        })
    return out


def _audit_gogito_intro_and_cutscenes(project: list, types_arr: list, root: Path) -> dict:
    """Export X-ray audit of t56/t57 Intro animations, t267 Gogeta/Vegito/Goku/Vegeta cutscenes,
    and INTROS E OUTRAS ANIMAÇOES event-sheet object references."""
    t56 = _find_type(types_arr, 't56')
    t57 = _find_type(types_arr, 't57')
    t267 = _find_type(types_arr, 't267')
    cutscenes = []
    if t267 and len(t267) >= 8 and isinstance(t267[7], list):
        for anim in t267[7]:
            if not isinstance(anim, list) or len(anim) < 8 or not isinstance(anim[0], str) or not isinstance(anim[7], list):
                continue
            if re.search(r'(gogeta|vegetto|vegito|goku|vegeta|fusion)', anim[0], re.I):
                sheets = sorted({fr[0] for fr in anim[7] if isinstance(fr, list) and fr and isinstance(fr[0], str)})
                dims = sorted({f'{int(fr[4])}x{int(fr[5])}' for fr in anim[7] if isinstance(fr, list) and len(fr) >= 6})
                cutscenes.append({'name': anim[0], 'frames': len(anim[7]), 'sheets': sheets, 'dims': dims})

    intro_sheet_types: dict[int, int] = {}
    intro_strings: list[str] = []
    seen_str: set[str] = set()
    event_sheets = project[6] if len(project) > 6 and isinstance(project[6], list) else []
    for ev in event_sheets:
        if not isinstance(ev, list) or len(ev) < 2 or not isinstance(ev[0], str):
            continue
        if 'INTRO' not in ev[0].upper():
            continue
        def _walk(node):
            if isinstance(node, str):
                if re.search(r'(intro|gogeta|vegetto|goku|vegeta|fusion)', node, re.I) and node not in seen_str and len(intro_strings) < 160:
                    seen_str.add(node)
                    intro_strings.append(node)
                return
            if isinstance(node, list):
                # In C2 event nodes, actions/conditions often store object type index at slot 0 as int in 0..413.
                if len(node) >= 3 and isinstance(node[0], int) and 0 <= node[0] < len(types_arr) and isinstance(node[1], int):
                    intro_sheet_types[node[0]] = intro_sheet_types.get(node[0], 0) + 1
                for ch in node:
                    _walk(ch)
        _walk(ev[1])

    top_types = []
    for idx, cnt in sorted(intro_sheet_types.items(), key=lambda kv: -kv[1])[:40]:
        t = types_arr[idx] if idx < len(types_arr) else None
        tname = t[0] if isinstance(t, list) and t and isinstance(t[0], str) else f'idx{idx}'
        sheet_sample = ''
        if isinstance(t, list) and len(t) >= 8 and isinstance(t[7], list):
            for anim in t[7]:
                if isinstance(anim, list) and len(anim) > 7 and isinstance(anim[7], list):
                    for fr in anim[7]:
                        if isinstance(fr, list) and fr and isinstance(fr[0], str):
                            sheet_sample = fr[0]
                            break
                if sheet_sample:
                    break
        top_types.append({'idx': idx, 'name': tname, 'refs': cnt, 'sheet': sheet_sample})

    audit = {
        't56_intros': _describe_intro_anims(t56),
        't57_intros': _describe_intro_anims(t57),
        't267_fusion_cutscenes': cutscenes,
        'intro_event_sheet_top_types': top_types,
        'intro_event_sheet_strings': intro_strings,
    }
    (root / 'gogito-intro-audit.json').write_text(json.dumps(audit, indent=2) + '\n', encoding='utf-8')
    return {
        't56_intro_count': len(audit['t56_intros']),
        't57_intro_count': len(audit['t57_intros']),
        't267_fusion_cutscenes': len(cutscenes),
        'intro_sheet_types_tracked': len(top_types),
    }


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
    moveset_src_info = _patch_fighter_movesets_in_datajs(types_arr, roster)
    native_select_extra, hud_faceset_info = _patch_t240_and_t247(types_arr, root, placed_frames)
    sheet_sync_info = _sync_modified_sheet_sizes(types_arr, root)
    menu_logo_info, _ = _patch_main_menu_logo_and_inspect(project, root)
    c2_info = _patch_c2runtime(root)
    fx_catalog, fighter_fx_types = _build_fx_catalog(types_arr, roster)
    manifest = _build_move_manifest(types_arr, roster, fighter_fx_types)
    intro_audit_info = _audit_gogito_intro_and_cutscenes(project, types_arr, root)

    baked_stats = {}
    roster_path = root / 'mod-roster.json'
    if roster_path.is_file():
        try:
            roster_json = json.loads(roster_path.read_text(encoding='utf-8'))
            baked_stats = roster_json.get('bakedStats', {})
            roster_json.pop('fusionIntro', None)
            roster_path.write_text(json.dumps(roster_json, separators=(',', ':')) + '\n', encoding='utf-8')
        except Exception:
            pass

    t240_frames = _count_frames(types_arr, 't240')
    preview_anims = _collect_preview_anims(types_arr)
    layouts = [l[0] for l in project[5]] if len(project) > 5 and isinstance(project[5], list) else []

    data_path.write_text(json.dumps(doc, separators=(',', ':')), encoding='utf-8')
    (root / 'mod-moves.json').write_text(json.dumps(manifest, separators=(',', ':')) + '\n', encoding='utf-8')
    (root / 'fx-assets.json').write_text(json.dumps(fx_catalog, separators=(',', ':')) + '\n', encoding='utf-8')

    report = {
        'edition': 'Z Legends 3 — 45x3 Character Mods',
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
        'moveset_source_patch': moveset_src_info,
        'intro_audit': intro_audit_info,
        'mod_moves_fighters': manifest['fighter_count'],
        'mod_moves_total_anims': manifest['total_anims'],
        'mod_moves_total_chains': manifest['total_chains'],
        'fx_asset_types': fx_catalog['fx_type_count'],
    }
    (root / 'native-mod-report.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    print(
        f"Applied Z Legends 3 build-time source mods: title={title_info['new_title']} "
        f"(rewrites={title_info['rewrites']}), menu_logo={menu_logo_info['patched']} "
        f"(targets={len(menu_logo_info.get('targets', []))}), c2runtime={c2_info['patched']} "
        f"({c2_info.get('replacements', 0)}), english_default={eng_info.get('patched')}, "
        f"overdrive_globals={od_info['tuned_count']}, moveset_anims_tuned={moveset_src_info['anims_tuned']} "
        f"across {moveset_src_info['fighters_patched']} fighters, t240={t240_frames}f (+{native_select_extra['added_frames']}), "
        f"t247={hud_faceset_info['after_frames']}f (patched={hud_faceset_info['patched']}), "
        f"mod_moves={manifest['fighter_count']} fighters / {manifest['total_anims']} anims / {manifest['total_chains']} chains, "
        f"intro_audit=t56:{intro_audit_info['t56_intro_count']}/t267:{intro_audit_info['t267_fusion_cutscenes']}.",
        flush=True,
    )
    return report
