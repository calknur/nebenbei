"""Shared by the browser tests: serves the project folder and opens it in Chrome. Needs: pip install playwright, and Chrome."""
import functools, http.server, os, shutil, threading
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = os.environ.get('CHROME') or next((p for p in ('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', shutil.which('google-chrome'), shutil.which('chromium'), shutil.which('chromium-browser')) if p and os.path.exists(p)), None)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def serve():
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=s.serve_forever, daemon=True).start(); return f'http://127.0.0.1:{s.server_port}/'
def browser(p): return p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
bad = []
def check(name, ok, seen=''):
    print('ok   ' if ok else 'WRONG', name, '' if ok else f'(got {seen!r})')
    if not ok: bad.append(name)
def done():
    print(f'{len(bad)} wrong' if bad else 'all fine'); raise SystemExit(1 if bad else 0)
