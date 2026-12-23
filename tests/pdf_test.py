#!/usr/bin/env python3
"""Sets the sample book as PDF in several layouts, imports each one and compares it with the original word for word.
Needs: pip install playwright reportlab pyphen pillow. python3 tests/pdf_test.py [your.pdf …] prints what the import makes of your own files."""
import difflib, html, json, os, re, sys, tempfile
import pyphen
from PIL import Image
from playwright.sync_api import sync_playwright
from reportlab.lib.pagesizes import A4, A5
from reportlab.lib.pdfencrypt import StandardEncryption
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from common import ROOT, serve, browser, check, done
pdfmetrics.registerFont(TTFont('S', 'Vera.ttf')); HY = pyphen.Pyphen(lang='de_DE'); D = tempfile.mkdtemp(); wide = lambda s, z: pdfmetrics.stringWidth(s, 'S', z)
CH = [[html.unescape(re.sub('<[^>]+>', '', p)) for p in re.findall('<p>(.*?)</p>', c['html'])] for c in json.load(open(ROOT + '/samples/verwandlung.json'))['chapters']]

def wrap(text, z, w, indent, big):                      # justified lines, words split as a German typesetter would
    ws = text.split(' '); lines = []; cur = []; cw = indent + big; i = 0; sp = wide(' ', z)
    while i < len(ws):
        need = wide(ws[i], z) + (sp if cur else 0)
        if cw + need <= w: cur.append(ws[i]); cw += need; i += 1; continue
        for a, b in reversed(list(HY.iterate(ws[i]))) if ws[i].isalpha() or ws[i][:-1].isalpha() else []:
            if len(a) > 1 and len(b) > 2 and cw + wide(a + '-', z) + (sp if cur else 0) <= w: cur.append(a + '-'); ws[i] = b; break
        lines.append(cur); cur = []; cw = big if len(lines) < 2 else 0
    return lines + [cur]

def book(name, chapters, names, z=9.5, lead=14, page=A5, cols=1, outline=False, notes=False, big=False, title='Die Verwandlung', lock=None):
    W, H = page; m, top, low, gap = 48, H - 60, 56, 20; cw = (W - 2 * m - gap * (cols - 1)) / cols; path = f'{D}/{name}.pdf'
    c = canvas.Canvas(path, pagesize=page, encrypt=StandardEncryption('x', canPrint=0) if lock else None); s = dict(n=2, col=0, y=top, notes=[], ch=0); k = 0
    if title: c.setTitle(title); c.setAuthor('Franz Kafka')
    c.setFont('S', 22); c.drawCentredString(W / 2, H * .65, 'Die Verwandlung'); c.showPage()
    def turn():
        c.setFont('S', 8); c.drawString(m, H - 36, 'Franz Kafka') if s['n'] % 2 == 0 else c.drawRightString(W - m, H - 36, names[s['ch']] if len(names) > 3 else 'Die Verwandlung')
        c.drawCentredString(W / 2, 28, str(s['n'])); y = low - 14 + 10 * len(s['notes'])
        for t in s['notes']: c.setFont('S', 7); c.drawString(m, y, t); y -= 10
        c.showPage(); s.update(n=s['n'] + 1, col=0, y=top, notes=[])
    def down():
        s['y'] -= lead
        if s['y'] < low + (14 if notes else 0): s.update(col=s['col'] + 1, y=top) if s['col'] + 1 < cols else turn()
    for ci, ch in enumerate(chapters):
        if ci: turn()
        s['ch'] = ci
        if outline: c.bookmarkPage(f'c{ci}'); c.addOutlineEntry('Teil ' + names[ci], f'c{ci}')
        c.setFont('S', z + 4); c.drawCentredString(m + cw / 2 + s['col'] * (cw + gap), s['y'], names[ci]); s['y'] -= lead * 2.5
        for pi, text in enumerate(ch):
            ind = 14 if pi else 0; drop = wide(text[0], z * 2.9) + 2 if big and not pi else 0; L = wrap(text, z, cw, ind, drop)
            for li, ws in enumerate(L):
                off = (ind if not li else 0) + (drop if li < 2 else 0); x = m + s['col'] * (cw + gap) + off
                if drop and not li: c.setFont('S', z * 2.9); c.drawString(x - drop, s['y'] - lead, ws[0][0]); ws = [ws[0][1:]] + ws[1:]
                g = (cw - off - sum(wide(w, z) for w in ws)) / (len(ws) - 1) if len(ws) > 1 and li < len(L) - 1 else wide(' ', z); c.setFont('S', z)
                for w in ws: c.drawString(x, s['y'], w); x += wide(w, z) + g
                if notes and not li and pi % 9 == 4: k += 1; c.setFont('S', 5.5); c.drawString(x - g, s['y'] + 4, str(k)); s['notes'].append(f'{k} Anmerkung Nummer {k}.')
                down()
    turn(); c.save(); return path

flat = [p for c in CH for p in c]; TEN = ['Der Morgen', 'Der Prokurist', 'Die Schwester', 'Milch und Brot', 'Das Bild', 'Der Apfel', 'Die Zimmerherren', 'Violinspiel', 'Die Bedienerin', 'Der Ausflug']; R = ['I', 'II', 'III']
def plain():                                            # a web page printed to PDF: space between paragraphs, no indents
    t = '<meta charset=utf-8><title>Die Verwandlung</title><style>body{font:12pt/1.5 serif}h2{break-before:page}p{margin:0 0 1em}</style>' + ''.join(f'<h2>{n}</h2>' + ''.join(f'<p>{html.escape(p)}</p>' for p in c) for n, c in zip(R, CH)); return t
JS = """async()=>{const f=document.getElementById('t').files[0];try{const b=await NB.openBook(f);return{title:b.title,ch:b.chapters.map(c=>[c.title,[...new DOMParser().parseFromString(c.html,'text/html').querySelectorAll('p')].map(p=>p.textContent)])}}catch(e){return{err:e.message}}}"""
with sync_playwright() as p:
    b = browser(p); g = b.new_page(); url = serve()
    def read(path): g.goto(url); g.wait_for_selector('#demo .en'); g.evaluate("()=>{const i=document.createElement('input');i.type='file';i.id='t';document.body.append(i)}"); g.set_input_files('#t', path); return g.evaluate(JS)
    if len(sys.argv) > 1:
        for x in sys.argv[1:]:
            r = read(x); print('\n' + x, '->', r.get('err') or r['title'])
            for t, ps in r.get('ch', []): print(f'  [{t}] {len(ps)} paragraphs, starts: {ps[0][:90] if ps else ""!r}')
        b.close(); raise SystemExit
    q = b.new_page(); q.set_content(plain()); q.pdf(path=D + '/web.pdf', format='A4'); q.close()
    made = {'novel': (book('novel', CH, R), R), 'contents and footnotes': (book('toc', CH, R, outline=True, notes=True, title='untitled'), ['Teil ' + x for x in R]), 'two columns': (book('cols', CH, R, z=8.5, lead=11.5, page=A4, cols=2), R),
            'ten chapters, large first letters': (book('ten', [flat[i:i + 10] for i in range(0, 97, 10)], TEN, big=True), TEN), 'printed web page': (D + '/web.pdf', R)}
    for name, (path, titles) in made.items():
        r = read(path); check(f'{name}: opens', 'err' not in r, r.get('err'))
        if 'err' in r: continue
        ps = [x for _, c in r['ch'] for x in c if not x[:1].isdigit() or 'Anmerkung' not in x]; a, z = ' '.join(flat).split(), ' '.join(ps).split()
        same = sum(m.size for m in difflib.SequenceMatcher(None, a, z, autojunk=False).get_matching_blocks()); whole = sum(x in set(ps) for x in flat)
        check(f'{name}: every word', same == len(a) and len(z) == len(a), (same, len(a), len(z))); [print('     not whole:', x[:60], '…', x[-50:]) for x in flat if x not in set(ps)]; check(f'{name}: paragraphs ({whole} of {len(flat)})', whole >= len(flat) - 2, whole); check(f'{name}: chapters', [t for t, _ in r['ch']] == titles, [t for t, _ in r['ch']])
    Image.new('RGB', (600, 850), 'white').save(D + '/scan.pdf', save_all=True, append_images=[Image.new('RGB', (600, 850), '#eee')] * 3); open(D + '/broken.pdf', 'wb').write(open(made['novel'][0], 'rb').read()[:30000])
    for path, w in ((D + '/scan.pdf', 'Bildern'), (book('locked', CH[:1], R, lock=True), 'Passwort'), (D + '/broken.pdf', 'beschädigt')): r = read(path); check(f'{os.path.basename(path)} is refused with a reason', w in r.get('err', ''), r.get('err', 'opened'))
    b.close()
done()
