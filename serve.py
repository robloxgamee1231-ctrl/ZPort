#!/usr/bin/env python3
"""Serve the generated game with gzip for large scripts and short asset caching."""
import argparse
import email.utils
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent / 'build'


def accepts_gzip(header):
    wildcard = None
    for entry in header.split(','):
        parts = entry.strip().lower().split(';')
        encoding = parts[0].strip()
        quality = 1.0
        for option in parts[1:]:
            key, separator, value = option.strip().partition('=')
            if separator and key == 'q':
                try:
                    quality = float(value)
                except ValueError:
                    quality = 0.0
        if encoding == 'gzip':
            return 0 < quality <= 1
        if encoding == '*':
            wildcard = 0 < quality <= 1
    return bool(wildcard)


class GameHandler(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def end_headers(self):
        path = self.path.split('?', 1)[0]
        if path.endswith('.js'):
            self.send_header('Vary', 'Accept-Encoding')
        if path.startswith(('/images/', '/media/')):
            self.send_header('Cache-Control', 'public, max-age=3600')
        elif path.endswith(('.js', '.html')) or path == '/':
            self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def send_head(self):
        path = Path(self.translate_path(self.path))
        compressed = path.with_name(path.name + '.gz')
        if (path.suffix == '.js' and path.is_file() and compressed.is_file()
                and not self.headers.get('Range')
                and accepts_gzip(self.headers.get('Accept-Encoding', ''))):
            try:
                original_stat = path.stat()
                gzip_stat = compressed.stat()
                if gzip_stat.st_mtime_ns < original_stat.st_mtime_ns:
                    return super().send_head()
                since = self.headers.get('If-Modified-Since')
                if since and not self.headers.get('If-None-Match'):
                    try:
                        parsed = email.utils.parsedate_to_datetime(since)
                        if parsed and int(original_stat.st_mtime) <= int(parsed.timestamp()):
                            self.send_response(304)
                            self.end_headers()
                            return None
                    except (TypeError, ValueError, OverflowError):
                        pass
                stream = compressed.open('rb')
                self.send_response(200)
                self.send_header('Content-Type', self.guess_type(str(path)))
                self.send_header('Content-Encoding', 'gzip')
                self.send_header('Content-Length', str(gzip_stat.st_size))
                self.send_header('Last-Modified', self.date_time_string(original_stat.st_mtime))
                self.end_headers()
                return stream
            except OSError:
                self.send_error(404, 'File not found')
                return None
        return super().send_head()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=8000)
    parser.add_argument('--bind', default='0.0.0.0')
    args = parser.parse_args()
    if not (ROOT / 'index.html').is_file():
        parser.error('build/ is missing; run python3 build.py first')
    handler = partial(GameHandler, directory=str(ROOT))
    with ThreadingHTTPServer((args.bind, args.port), handler) as server:
        print(f'Game server listening on {args.bind}:{args.port}', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
