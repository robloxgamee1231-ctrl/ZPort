#!/usr/bin/env python3
"""Extract the verified Android web bundle and replace its Cordova bootstrap."""
import argparse
import gzip
import hashlib
import html.parser
import re
from pathlib import Path, PurePosixPath
import shutil
import sys
import tempfile
import urllib.request
import zipfile

EXPECTED_SHA256 = '7d1314da7799718361ee245352a23c2884f630106ad8e349627daca504d3fa4a'
PAGE = 'https://www.mediafire.com/file/252iixvmyvi8gyt/base.apk/file'
ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'build'

class DownloadLink(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(); self.url = None
    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if tag == 'a' and d.get('id') == 'downloadButton': self.url = d.get('href')

def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent':'Mozilla/5.0'}), timeout=90)

def digest(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for b in iter(lambda:f.read(1024*1024), b''): h.update(b)
    return h.hexdigest()

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--apk', type=Path, help='Use a downloaded base.apk instead of fetching it')
    p.add_argument('--full-quality', action='store_true', help='Keep original textures; needs considerably more browser memory')
    args = p.parse_args()
    with tempfile.TemporaryDirectory(prefix='zlegends-') as tmp:
        apk = args.apk
        if apk is None:
            print('Fetching MediaFire download link...', flush=True)
            with get(PAGE) as r: page = r.read().decode('utf-8', 'replace')
            parser = DownloadLink(); parser.feed(page)
            if not parser.url: raise ValueError('MediaFire download link not found; download base.apk manually and use --apk')
            print('Downloading base.apk...', flush=True)
            apk = Path(tmp) / 'base.apk'
            with get(parser.url) as r, apk.open('wb') as f: shutil.copyfileobj(r, f)
        actual = digest(apk)
        if actual != EXPECTED_SHA256: raise ValueError(f'Unexpected APK SHA-256: {actual}; expected {EXPECTED_SHA256}')
        print('SHA-256 verified. Extracting web bundle...', flush=True)
        staging = Path(tmp) / 'web'; staging.mkdir()
        count = 0
        with zipfile.ZipFile(apk) as z:
            for info in z.infolist():
                prefix = 'assets/www/'
                if not info.filename.startswith(prefix) or info.is_dir(): continue
                relative = PurePosixPath(info.filename[len(prefix):])
                if not relative.parts or any(x in ('..', '.') for x in relative.parts) or relative.is_absolute() or '\\' in str(relative):
                    raise ValueError(f'Unsafe archive member: {info.filename}')
                target = staging.joinpath(*relative.parts)
                target.parent.mkdir(parents=True, exist_ok=True)
                with z.open(info) as src, target.open('wb') as dst: shutil.copyfileobj(src, dst)
                count += 1
        for needed in ('index.html', 'data.js', 'c2runtime.js', 'jquery-3.4.1.min.js'):
            if not (staging / needed).is_file(): raise ValueError(f'Missing {needed}')
        data = (staging / 'data.js').read_text(encoding='utf-8-sig')
        keys = sorted(set(re.findall(r'"([A-Za-z0-9_]+_Desbloqueado)"', data)))
        if len(keys) != 46: raise ValueError(f'Unexpected number of character unlock keys: {len(keys)}')
        import json
        (staging / 'game-setup.js').write_text('window.gameUnlockKeys=' + json.dumps(keys) + ';\n', encoding='utf-8')
        del data
        for source in ('index.html', 'game.html', 'shell.js', 'pc-controls.js', 'browser.js', 'fan-skins.js', 'mod-movesets.js', 'mod-cinematics.js', 'mod-audio-engine.js', 'mod-stage-fx.js', 'mod-vfx-engine.js', 'mod-ai-engine.js', 'mod-combo-system.js', 'mod-replay.js', 'mod-hud.js', 'in-game-select.js', 'resolution.js'):
            shutil.copyfile(ROOT / source, staging / source)
        if (ROOT / 'assets').is_dir():
            for child in (ROOT / 'assets').iterdir():
                if child.name == 'audio-en':
                    continue
                dst = staging / 'assets' / child.name
                if child.is_dir():
                    shutil.copytree(child, dst, dirs_exist_ok=True)
                else:
                    dst.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(child, dst)
        # Replace matching announcer/narrator clips directly inside media/ with English Ogg Vorbis audio.
        en_audio_dir = ROOT / 'assets' / 'audio-en'
        en_replaced = []
        en_skipped = []
        if en_audio_dir.is_dir():
            for src_audio in sorted(en_audio_dir.glob('*.ogg')):
                target_audio = staging / 'media' / src_audio.name
                if target_audio.is_file():
                    shutil.copyfile(src_audio, target_audio)
                    en_replaced.append(src_audio.name)
                else:
                    en_skipped.append(src_audio.name)
            print(f'Applied {len(en_replaced)} English announcer audio overrides ({len(en_skipped)} unmatched).', flush=True)
        if args.full_quality:
            (staging / 'low-memory.js').write_text('window.c2ImageScale={};\n', encoding='utf-8')
        else:
            from optimize import optimize
            optimize(staging)
        from fan_sprites import build_fan_sprites
        mod_sheet_counts, placed_select_frames = build_fan_sprites(staging)
        # Register frames 46..60 natively inside Construct 2's Character Select sprite (t240) in data.js.
        native_select_info = {'added_frames': 0, 'atlas_bytes': 0, 't240_anims': {}}
        if placed_select_frames:
            import copy
            atlas_path = staging / 'images' / 'personagem_select_sprite-sheet0.png'
            atlas_bytes = atlas_path.stat().st_size
            data_path = staging / 'data.js'
            raw_obj = json.loads(data_path.read_text(encoding='utf-8-sig'))
            types_arr = raw_obj['project'][3]
            t240 = next((t for t in types_arr if isinstance(t, list) and t and t[0] == 't240'), None)
            if t240 is None or len(t240) < 8 or not isinstance(t240[7], list):
                raise ValueError('Could not locate native Character Select sprite t240 in data.js')
            for anim in t240[7]:
                if not isinstance(anim, list) or len(anim) < 8 or not isinstance(anim[7], list):
                    continue
                frames = anim[7]
                if len(frames) != 46 or frames[45][0] != 'images/personagem_select_sprite-sheet0.png':
                    raise ValueError(f'Unexpected t240 animation schema in {anim[0]!r}: len={len(frames)}')
                for fr in frames:
                    if isinstance(fr, list) and len(fr) >= 6 and fr[0] == 'images/personagem_select_sprite-sheet0.png':
                        fr[1] = atlas_bytes
                template = frames[45]
                for entry in placed_select_frames:
                    nf = copy.deepcopy(template)
                    nf[1] = atlas_bytes
                    nf[2] = entry['x']
                    nf[3] = entry['y']
                    nf[4] = entry['w']
                    nf[5] = entry['h']
                    frames.append(nf)
                native_select_info['t240_anims'][anim[0]] = len(frames)
            data_path.write_text(json.dumps(raw_obj, separators=(',', ':'), ensure_ascii=False), encoding='utf-8')
            del raw_obj
            native_select_info['added_frames'] = len(placed_select_frames)
            native_select_info['atlas_bytes'] = atlas_bytes
            print(f'Registered {len(placed_select_frames)} native frames across {len(native_select_info["t240_anims"])} t240 animations in data.js.', flush=True)
        for name in ('data.js', 'c2runtime.js', 'jquery-3.4.1.min.js'):
            source_path = staging / name
            with source_path.open('rb') as source, (staging / (name + '.gz')).open('wb') as output:
                with gzip.GzipFile(filename='', mode='wb', fileobj=output, compresslevel=6, mtime=0) as compressed:
                    shutil.copyfileobj(source, compressed, 1024 * 1024)
        from PIL import Image
        all_files = [p for p in staging.rglob('*') if p.is_file()]
        disk_bytes = sum(p.stat().st_size for p in all_files)
        largest = max(all_files, key=lambda p: p.stat().st_size)
        decoded_bytes = 0
        png_stats = []
        for p in all_files:
            if p.suffix.lower() == '.png':
                with Image.open(p) as im:
                    w, h = im.size
                raw = w * h * 4
                decoded_bytes += raw
                png_stats.append((str(p.relative_to(staging)), w, h, round(p.stat().st_size / 1024, 1), round(raw / (1024 * 1024), 2)))
        def bucket(pred):
            items = [x for x in png_stats if pred(x[0])]
            return {'count': len(items), 'decoded_mb': round(sum(x[4] for x in items), 2)}
        audio_digest = b''.join(
            (en_audio_dir / name).read_bytes() for name in en_replaced
        ) if en_audio_dir.is_dir() else b''
        build_id = hashlib.sha256(b''.join(
            (staging / n).read_bytes() for n in (
                'index.html', 'game.html', 'shell.js', 'pc-controls.js',
                'browser.js', 'fan-skins.js', 'mod-movesets.js', 'mod-cinematics.js',
                'mod-audio-engine.js', 'mod-stage-fx.js', 'mod-vfx-engine.js', 'mod-ai-engine.js',
                'mod-combo-system.js', 'mod-replay.js', 'mod-hud.js',
                'in-game-select.js', 'resolution.js', 'low-memory.js', 'game-setup.js'
            )
        ) + audio_digest).hexdigest()[:10]
        # Bust browser/CDN caches across deploys on HTML and script references.
        index_html = (staging / 'index.html').read_text(encoding='utf-8')
        index_html = index_html.replace('src="game.html"', f'src="game.html?v={build_id}"')
        index_html = index_html.replace('src="shell.js"', f'src="shell.js?v={build_id}"')
        (staging / 'index.html').write_text(index_html, encoding='utf-8')
        game_html = (staging / 'game.html').read_text(encoding='utf-8')
        for script_name in ('jquery-3.4.1.min.js', 'low-memory.js', 'mod-audio-engine.js', 'c2runtime.js', 'resolution.js', 'fan-skins.js', 'mod-movesets.js', 'mod-cinematics.js', 'mod-stage-fx.js', 'mod-vfx-engine.js', 'mod-ai-engine.js', 'mod-combo-system.js', 'mod-replay.js', 'in-game-select.js', 'mod-hud.js', 'game-setup.js', 'pc-controls.js', 'browser.js'):
            game_html = game_html.replace(f'src="{script_name}"', f'src="{script_name}?v={build_id}"')
        (staging / 'game.html').write_text(game_html, encoding='utf-8')
        scaled_map = json.loads((staging / 'low-memory.js').read_text(encoding='utf-8').split('=', 1)[1].rstrip(';\n '))
        fan_count = sum(1 for p in (staging / 'fan-sprites').rglob('*.png'))
        portrait_count = sum(1 for p in (staging / 'mod-portraits').glob('*.png')) if (staging / 'mod-portraits').is_dir() else 0
        emblem_count = sum(1 for p in (staging / 'mod-emblems').glob('*.png')) if (staging / 'mod-emblems').is_dir() else 0
        fx_strip_count = sum(1 for p in (staging / 'mod-fx').glob('*.png')) if (staging / 'mod-fx').is_dir() else 0
        has_palettes_json = (staging / 'mod-palettes.json').is_file()
        info = {
            'build_id': build_id,
            'quality_mode': 'full' if args.full_quality else 'optimized',
            'file_count': len(all_files),
            'disk_mb': round(disk_bytes / (1024 * 1024), 2),
            'decoded_rgba_mb': round(decoded_bytes / (1024 * 1024), 2),
            'largest_file': str(largest.relative_to(staging)),
            'largest_file_mb': round(largest.stat().st_size / (1024 * 1024), 2),
            'scaled_textures': len(scaled_map),
            'fan_sprites': fan_count,
            'mod_sheets': mod_sheet_counts,
            'mod_portraits': portrait_count,
            'mod_emblems': emblem_count,
            'mod_fx_strips': fx_strip_count,
            'mod_palettes': has_palettes_json,
            'native_select': native_select_info,
            'english_audio': {'replaced_count': len(en_replaced), 'replaced': en_replaced, 'skipped': en_skipped},
            'png_count': len(png_stats),
            'fighters': bucket(lambda n: n.startswith('images/') and ('_inimigo-' in n or '_jogador-' in n)),
            'stages': bucket(lambda n: n.startswith('images/cenarios_') or n.startswith('images/cenarioselected_')),
            'hud': bucket(lambda n: n.startswith('images/hud_') or n.startswith('images/personagem_select_')),
            'cutscenes': bucket(lambda n: n.startswith('images/cutscenes_')),
            'top_images': sorted(png_stats, key=lambda x: x[4], reverse=True)[:10],
        }
        (staging / 'build-info.json').write_text(json.dumps(info, indent=2) + '\n', encoding='utf-8')
        # Export read-only fighter & variable metadata so custom-character mods use exact IDs.
        try:
            with (staging / 'data.js').open(encoding='utf-8-sig') as df:
                project = json.load(df)['project']
            types = project[3]
            fighters = []
            hud_types = []
            for t in types:
                if not isinstance(t, list) or len(t) < 8 or t[1] != 9 or not t[7]:
                    continue
                files = sorted({frame[0] for anim in t[7] for frame in anim[7] if isinstance(frame, list) and frame and isinstance(frame[0], str)})
                fighter_files = [fn for fn in files if '_inimigo-' in fn or '_jogador-' in fn]
                if fighter_files:
                    prefixes = sorted({fn.split('-sheet')[0] for fn in fighter_files})
                    anims = [anim[0] for anim in t[7] if isinstance(anim, list) and anim and isinstance(anim[0], str)]
                    fighters.append({'type': t[0], 'prefixes': prefixes, 'anim_count': len(anims), 'sample_anims': anims[:12]})
                if any('personagem_select' in fn or 'hud_painel' in fn or 'hud_botoes' in fn for fn in files):
                    hud_types.append({'type': t[0], 'files': files[:6]})
            raw_data = (staging / 'data.js').read_text(encoding='utf-8-sig')
            var_candidates = sorted({
                m for m in re.findall(r'"([A-Za-z][A-Za-z0-9_]{2,48})"', raw_data)
                if re.search(r'(Vida|HP|Life|Dano|Damage|Ki|Energ|Veloc|Speed|Forca|Ataq|Attack|Defes|Pulo|Jump|Jogador|Inimigo|Nome|Personag|Transform|BLOQUEAR|Stamin|Combo|Power|Special|Ultimate)', m, re.I)
                and not m.endswith(('_Desbloqueado', '.png', '.ogg', '.m4a'))
            })
            roster = {
                'fighter_type_count': len(fighters),
                'fighters': fighters,
                'hud_types': hud_types,
                'var_candidates': var_candidates[:200],
            }
            (staging / 'roster-info.json').write_text(json.dumps(roster, indent=2) + '\n', encoding='utf-8')
            # Export media inventory & Construct 2 layout/event-sheet metadata for native modding and English audio.
            media_files = []
            media_dir = staging / 'media'
            if media_dir.is_dir():
                for mp in sorted(media_dir.rglob('*')):
                    if mp.is_file():
                        media_files.append([str(mp.relative_to(staging)), mp.suffix.lower(), round(mp.stat().st_size / 1024, 1)])
            by_ext = {}
            for _, ext, kb in media_files:
                entry = by_ext.setdefault(ext or '(none)', {'count': 0, 'mb': 0.0})
                entry['count'] += 1
                entry['mb'] = round(entry['mb'] + kb / 1024, 2)
            audio_exts = {'.ogg', '.m4a', '.mp3', '.wav', '.webm', '.aac', '.opus'}
            other_audio = sorted(
                [str(p.relative_to(staging)), p.suffix.lower(), round(p.stat().st_size / 1024, 1)]
                for p in all_files
                if p.suffix.lower() in audio_exts and not str(p.relative_to(staging)).startswith('media/')
            )
            media_info = {
                'media_file_count': len(media_files),
                'media_total_mb': round(sum(x[2] for x in media_files) / 1024, 2),
                'by_ext': by_ext,
                'other_audio_count': len(other_audio),
                'other_audio_sample': other_audio[:40],
                'media_files': media_files,
            }
            (staging / 'media-info.json').write_text(json.dumps(media_info, separators=(',', ':')) + '\n', encoding='utf-8')

            slot_summary = []
            for idx, item in enumerate(project):
                if isinstance(item, list):
                    slot_summary.append([idx, 'list', len(item)])
                elif isinstance(item, dict):
                    slot_summary.append([idx, 'dict', len(item)])
                else:
                    slot_summary.append([idx, type(item).__name__, str(item)[:60]])
            layouts = []
            if len(project) > 5 and isinstance(project[5], list):
                for lay in project[5]:
                    if isinstance(lay, list) and lay:
                        layouts.append([lay[0], lay[1] if len(lay) > 1 else None, lay[2] if len(lay) > 2 else None, len(lay[6]) if len(lay) > 6 and isinstance(lay[6], list) else 0])
            events = []
            global_vars = []
            if len(project) > 6 and isinstance(project[6], list):
                for ev in project[6]:
                    if isinstance(ev, list) and ev:
                        events.append([ev[0], len(ev[1]) if len(ev) > 1 and isinstance(ev[1], list) else 0])
                        def walk_ev(node):
                            if not isinstance(node, list):
                                return
                            # Construct 2 event-sheet global variable entry: [1, name, var_type, init_val, ...]
                            if len(node) >= 4 and node[0] == 1 and isinstance(node[1], str) and isinstance(node[2], int) and not isinstance(node[3], list):
                                global_vars.append([ev[0], node[1], node[2], node[3]])
                                return
                            for ch in node:
                                if isinstance(ch, list):
                                    walk_ev(ch)
                        if len(ev) > 1:
                            walk_ev(ev[1])
            select_types = {}
            for target_name in ('t236', 't240', 't247', 't267'):
                t_obj = next((t for t in types if isinstance(t, list) and t and t[0] == target_name), None)
                if t_obj and len(t_obj) >= 8 and isinstance(t_obj[7], list):
                    anims = [[a[0], len(a[7]) if len(a) > 7 and isinstance(a[7], list) else 0] for a in t_obj[7] if isinstance(a, list) and a]
                    select_types[target_name] = {'anim_count': len(anims), 'sample_anims': anims[:80]}
            # Also find type names referencing fighter select sprites & language strings
            lang_strings = sorted({
                s for s in re.findall(r'"([^"\n]{2,64})"', raw_data)
                if re.search(r'(idioma|english|portug|narrad|announc|voice|audio|fight|lute|round|k\.?o|gogeta|vegito|gogito|selecao)', s, re.I)
                and not s.endswith('.png')
            })
            select_info = {
                'project_slots': slot_summary,
                'layout_count': len(layouts),
                'layouts': layouts,
                'event_sheet_count': len(events),
                'event_sheets': events,
                'global_var_count': len(global_vars),
                'global_vars': global_vars[:350],
                'select_types': select_types,
                'lang_string_sample': lang_strings[:200],
            }
            (staging / 'select-info.json').write_text(json.dumps(select_info, indent=2) + '\n', encoding='utf-8')
            # Export compact native-modding & voice-file inspection data (read-only).
            families = []
            if len(project) > 4 and isinstance(project[4], list):
                for fam in project[4]:
                    if isinstance(fam, list) and fam:
                        families.append([fam[0], fam[1] if len(fam) > 1 else None, len(fam[2]) if len(fam) > 2 and isinstance(fam[2], list) else fam[2:]])
            t56_idx, t56_obj = next(((i, t) for i, t in enumerate(types) if isinstance(t, list) and t and t[0] == 't56'), (None, None))
            t56_meta = None
            if t56_obj is not None:
                t56_meta = {
                    'index': t56_idx,
                    'len': len(t56_obj),
                    'slots': [[i, type(v).__name__, len(v) if isinstance(v, (list, dict)) else str(v)[:40]] for i, v in enumerate(t56_obj)],
                    'behaviors': [[b[0] if b else None, b[1] if len(b) > 1 else None] for b in (t56_obj[8] if len(t56_obj) > 8 and isinstance(t56_obj[8], list) else [])],
                    'sample_anim': [t56_obj[7][0][0], t56_obj[7][0][7][0]] if len(t56_obj) > 7 and t56_obj[7] and len(t56_obj[7][0]) > 7 and t56_obj[7][0][7] else None,
                }
            select_sprites = {}
            for name in ('t240', 't247', 't236'):
                idx_t, obj_t = next(((i, t) for i, t in enumerate(types) if isinstance(t, list) and t and t[0] == name), (None, None))
                if obj_t and len(obj_t) > 7 and obj_t[7]:
                    sample_frames = []
                    for fr in obj_t[7][0][7][:3]:
                        sample_frames.append(fr)
                    sheet_files = sorted({fr[0] for a in obj_t[7] for fr in a[7] if isinstance(fr, list) and fr})
                    select_sprites[name] = {'index': idx_t, 'sheets': sheet_files, 'first_anim': obj_t[7][0][0], 'first_anim_frame_count': len(obj_t[7][0][7]), 'sample_frames': sample_frames}
            ev_map = {ev[0]: ev[1] for ev in project[6] if isinstance(ev, list) and len(ev) > 1}
            sel_ev_raw = json.dumps(ev_map.get('eNova Selecao De Personagens', []), separators=(',', ':'))
            def count_refs(sheet_name):
                txt = json.dumps(ev_map.get(sheet_name, []))
                return {
                    'bytes': len(txt),
                    'Jogador': txt.count('"Jogador"'),
                    'Inimigo': txt.count('"Inimigo"'),
                    't56': txt.count(f'[{t56_idx},') if t56_idx is not None else 0,
                    'Gogeta': len(re.findall(r'Gogeta', txt, re.I)),
                    'Vegetto': len(re.findall(r'Vegetto|Vegito', txt, re.I)),
                    't240_idx': select_sprites.get('t240', {}).get('index'),
                    't240_refs': len(re.findall(rf'\b{select_sprites["t240"]["index"]}\b', txt)) if 't240' in select_sprites else 0,
                }
            # Count exact type-index references across ALL event sheets for t56 (Gogeta Blue)
            t56_sheet_counts = {ev[0]: len(re.findall(r'\[0,' + str(t56_idx) + r'[,\] ]|\[1,' + str(t56_idx) + r'[,\] ]|\b' + str(t56_idx) + r'\b', json.dumps(ev[1]))) for ev in project[6] if isinstance(ev, list) and len(ev) > 1}
            # Also extract voice / speech / announcer files from media/
            voice_re = re.compile(r'(voice|voz|entry|win|vitor|battlecall|battle_ready|battle_down|battlestart|battlefinish|assistready|narrad|announc|intro|talk|fala|say|scream|roar|laugh|kame|final|ult|transfor|fusion|potara|df_|di_|_en\b|_pt\b|_br\b|_jp\b|english|portug|idioma)', re.I)
            sfx_skip = re.compile(r'(_dash|_hit|_chrg|_expl|_slash|_step|_guard|_block|_jump|_shot|_fire|_act|_jmphiji|_jmkeri|_mwkeri|_pumch|_pmch|_tlp|_varier|_syoutei|_ki_|_aura|_bg_|_landbreak|_pushball|_ballborn|_ballend|_ballflaot|_furi|_throw|_roll|_rush\d|_gashi|_kidame)', re.I)
            voice_files = [m for m in media_files if voice_re.search(m[0]) and not sfx_skip.search(m[0])]
            non_ogg = [m for m in media_files if m[1] != '.ogg']
            battlecall_files = [m for m in media_files if re.search(r'(battlecall|battle_ready|battle_down|battlestart|battlefinish|assistready|announc|narrad|round|fight|ko|victory|win|lose|draw|select|menu|fusion)', m[0], re.I)]
            # Count references to battlecall & entry voices in data.js
            native_inspect = {
                'families': families,
                't56_meta': t56_meta,
                't56_sheet_counts': t56_sheet_counts,
                'select_sprites': select_sprites,
                'event_sheet_stats': {name: count_refs(name) for name in ('eNova Selecao De Personagens', 'eCena De Luta', 'eInimigo IA', 'INTROS E OUTRAS ANIMAÇOES', 'SALVAMENTO DO JOGO') if name in ev_map},
                'select_events_len': len(sel_ev_raw),
                'select_events_head': sel_ev_raw[:12000],
                'non_ogg_media': non_ogg,
                'battlecall_count': len(battlecall_files),
                'battlecall_files': battlecall_files[:120],
                'voice_count': len(voice_files),
                'voice_total_mb': round(sum(x[2] for x in voice_files) / 1024, 2),
                'voice_sample': voice_files[:150],
                'total_media': len(media_files),
                'all_media_prefixes': sorted({Path(m[0]).stem.split('_')[0] for m in media_files})[:120],
            }
            (staging / 'native-inspect.json').write_text(json.dumps(native_inspect, indent=2) + '\n', encoding='utf-8')
            # Export exact narrator/announcer/UI audio filenames + t240/t247 atlas geometry + spawn AST samples.
            from PIL import Image as _Img
            announcer_re = re.compile(r'(narrad|battlecall|battle_ready|battle_down|battlestart|battlefinish|assistready|na_round|characterselect|characterunlock|derrota|vitoria|_pt_|pt_vgs|gogetafusion|kefla_fusion|fusion|intro_narrator|voice)', re.I)
            ost_re = re.compile(r'(dragon ball fighterz ost|theme\.ogg|ultimate-tag-team)', re.I)
            announcer_files = [m for m in media_files if announcer_re.search(m[0]) and not ost_re.search(m[0])]
            atlas_info = {}
            for aname in ('images/personagem_select_sprite-sheet0.png', 'images/hud_faceset_sprite-sheet0.png'):
                ap = staging / aname
                if ap.is_file():
                    with _Img.open(ap) as im:
                        atlas_info[aname] = list(im.size)
            def last_frames(tname, anim_idx=0, n=6):
                obj = next((t for t in types if isinstance(t, list) and t and t[0] == tname), None)
                if not obj or len(obj) < 8 or not obj[7] or anim_idx >= len(obj[7]):
                    return []
                return obj[7][anim_idx][7][-n:]
            # Find AST examples where Jogador is compared to 2 (Gogeta Blue) and spawns type 56
            def find_events(node, pred, out, limit=6):
                if len(out) >= limit or not isinstance(node, list):
                    return
                if pred(node):
                    out.append(node)
                    return
                for ch in node:
                    if isinstance(ch, list):
                        find_events(ch, pred, out, limit)
            def is_spawn_gogeta(ev):
                if len(ev) < 7 or ev[0] != 0 or not isinstance(ev[5], list) or not isinstance(ev[6], list):
                    return False
                cs = json.dumps(ev[5])
                ac = json.dumps(ev[6])
                return '"Jogador"' in cs and '[0,2]' in cs and '56' in ac and len(cs) < 500 and len(ac) < 1200
            def is_select_gogeta(ev):
                if len(ev) < 7 or ev[0] != 0 or not isinstance(ev[5], list) or not isinstance(ev[6], list):
                    return False
                cs = json.dumps(ev[5])
                ac = json.dumps(ev[6])
                return ('240' in cs or '"Jogador"' in ac) and ('[0,45]' in cs or '[0,45]' in ac or '[0,2]' in ac) and len(cs) < 600 and len(ac) < 1200
            spawn_samples = []
            find_events(ev_map.get('eCena De Luta', []), is_spawn_gogeta, spawn_samples, 5)
            select_samples = []
            find_events(ev_map.get('eNova Selecao De Personagens', []), is_select_gogeta, select_samples, 8)
            english_info = {
                'announcer_count': len(announcer_files),
                'announcer_files': announcer_files,
                'atlas_sizes': atlas_info,
                't240_last_frames': last_frames('t240', 0, 6),
                't247_last_frames': last_frames('t247', 0, 6),
                'spawn_samples': spawn_samples,
                'select_samples': select_samples,
                'menu_music_and_sfx': [m for m in media_files if re.search(r'(narrad|battlecall|na_round|battle_ready|battle_down|battlestart|battlefinish|assistready|characterselect)', m[0], re.I)],
            }
            (staging / 'english-audio-and-slots.json').write_text(json.dumps(english_info, separators=(',', ':')) + '\n', encoding='utf-8')
            # Export exact in-game character select layout positions & t240 frame->fighter mapping for native pixel-art mods.
            t240_frames = []
            t240_obj = next((t for t in types if isinstance(t, list) and t and t[0] == 't240'), None)
            if t240_obj and len(t240_obj) > 7 and t240_obj[7]:
                for fi, fr in enumerate(t240_obj[7][0][7]):
                    t240_frames.append([fi, fr[2], fr[3], fr[4], fr[5]])
            # Collect every event block in eNova Selecao De Personagens that references type 240 or sets Jogador/Inimigo
            sel_blocks = []
            def walk_sel(node):
                if not isinstance(node, list) or len(sel_blocks) >= 120:
                    return
                if len(node) >= 7 and node[0] == 0 and isinstance(node[5], list) and isinstance(node[6], list):
                    s_cond = json.dumps(node[5], separators=(',', ':'))
                    s_act = json.dumps(node[6], separators=(',', ':'))
                    if ('"Jogador"' in s_act or '"Inimigo"' in s_act) and len(s_cond) + len(s_act) < 600:
                        sel_blocks.append([s_cond, s_act])
                    elif '240' in s_act and ('[4,240]' in s_act or '[240,' in s_act) and len(s_act) < 600:
                        sel_blocks.append([s_cond, s_act])
                for ch in node:
                    if isinstance(ch, list):
                        walk_sel(ch)
            walk_sel(ev_map.get('eNova Selecao De Personagens', []))
            # Also collect Nova Selecao De Personagens layout dimensions + instances of t240
            sel_layout_objs = []
            sel_lay = next((l for l in project[5] if isinstance(l, list) and l and l[0] == 'Nova Selecao De Personagens'), None)
            if sel_lay and len(sel_lay) > 6 and isinstance(sel_lay[6], list):
                for layer in sel_lay[6]:
                    if isinstance(layer, list) and len(layer) > 14 and isinstance(layer[14], list):
                        for inst in layer[14]:
                            if isinstance(inst, list) and len(inst) >= 2:
                                sel_layout_objs.append([layer[0], inst[1], inst[0][:4] if isinstance(inst[0], list) else inst[0]])
            (staging / 'select-layout.json').write_text(json.dumps({
                't240_frames': t240_frames,
                'sel_layout_obj_count': len(sel_layout_objs),
                'sel_layout_objs': sel_layout_objs[:40],
                'sel_blocks_count': len(sel_blocks),
                'sel_blocks': sel_blocks[:80],
            }, indent=2) + '\n', encoding='utf-8')
            del project, types, raw_data
        except Exception as exc:
            print(f'Roster metadata export skipped: {exc}', flush=True)
        print('Build summary:', json.dumps(info), flush=True)
        print('Prepared compressed scripts for faster network loading.', flush=True)
        if OUT.exists(): shutil.rmtree(OUT)
        shutil.move(str(staging), str(OUT))
        print(f'Built {count} web files in {OUT}.')

if __name__ == '__main__':
    try: main()
    except (OSError, ValueError, zipfile.BadZipFile, ImportError) as e:
        print(f'Build failed: {e}', file=sys.stderr); sys.exit(1)
