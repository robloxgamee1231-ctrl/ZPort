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
        for source in ('index.html', 'game.html', 'shell.js', 'pc-controls.js', 'browser.js', 'fan-skins.js', 'gogito-intro.js', 'resolution.js'):
            shutil.copyfile(ROOT / source, staging / source)
        if (ROOT / 'assets').is_dir():
            shutil.copytree(ROOT / 'assets', staging / 'assets', dirs_exist_ok=True)
        if args.full_quality:
            (staging / 'low-memory.js').write_text('window.c2ImageScale={};\n', encoding='utf-8')
        else:
            from optimize import optimize
            optimize(staging)
        from fan_sprites import build_fan_sprites
        build_fan_sprites(staging)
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
        build_id = hashlib.sha256(b''.join(
            (staging / n).read_bytes() for n in (
                'index.html', 'game.html', 'shell.js', 'pc-controls.js',
                'browser.js', 'fan-skins.js', 'gogito-intro.js', 'resolution.js', 'low-memory.js', 'game-setup.js'
            )
        )).hexdigest()[:10]
        # Bust browser/CDN caches across deploys on HTML and script references.
        index_html = (staging / 'index.html').read_text(encoding='utf-8')
        index_html = index_html.replace('src="game.html"', f'src="game.html?v={build_id}"')
        index_html = index_html.replace('src="shell.js"', f'src="shell.js?v={build_id}"')
        (staging / 'index.html').write_text(index_html, encoding='utf-8')
        game_html = (staging / 'game.html').read_text(encoding='utf-8')
        for script_name in ('jquery-3.4.1.min.js', 'low-memory.js', 'c2runtime.js', 'resolution.js', 'fan-skins.js', 'gogito-intro.js', 'game-setup.js', 'pc-controls.js', 'browser.js'):
            game_html = game_html.replace(f'src="{script_name}"', f'src="{script_name}?v={build_id}"')
        (staging / 'game.html').write_text(game_html, encoding='utf-8')
        scaled_map = json.loads((staging / 'low-memory.js').read_text(encoding='utf-8').split('=', 1)[1].rstrip(';\n '))
        fan_count = sum(1 for p in (staging / 'fan-sprites').rglob('*.png'))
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
