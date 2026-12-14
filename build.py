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
        for source in ('index.html', 'game.html', 'shell.js', 'pc-controls.js', 'browser.js', 'fan-skins.js', 'resolution.js'):
            shutil.copyfile(ROOT / source, staging / source)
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
        print('Prepared compressed scripts for faster network loading.', flush=True)
        if OUT.exists(): shutil.rmtree(OUT)
        shutil.move(str(staging), str(OUT))
        print(f'Built {count} web files in {OUT}.')

if __name__ == '__main__':
    try: main()
    except (OSError, ValueError, zipfile.BadZipFile, ImportError) as e:
        print(f'Build failed: {e}', file=sys.stderr); sys.exit(1)
