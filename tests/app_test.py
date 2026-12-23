#!/usr/bin/env python3
"""Clicks through the whole app on a phone-sized screen: python3 tests/app_test.py [folder for screenshots]"""
import json, os, sys, tempfile, zipfile
from playwright.sync_api import sync_playwright
from common import ROOT, serve, browser, check, done
D = tempfile.mkdtemp(); SHOTS = sys.argv[1] if len(sys.argv) > 1 else None
f = lambda n: os.path.join(D, n)
open(f('english.txt'), 'w').write('The king lived in a small house near the river and he was very old. ' * 60)
open(f('Mein Buch.txt'), 'wb').write('Kapitel 1\n\nDer alte König ging über die Brücke. Er sah das Meer.\n\nKapitel 2\n\nSeine Tochter wartete im Garten auf ihn.'.encode('cp1252'))
def epub(name, locked=False):
    with zipfile.ZipFile(f(name), 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('mimetype', 'application/epub+zip')
        z.writestr('META-INF/container.xml', '<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="O/c.opf"/></rootfiles></container>')
        if locked: z.writestr('META-INF/encryption.xml', '<encryption xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><EncryptedData xmlns="http://www.w3.org/2001/04/xmlenc#"><EncryptionMethod Algorithm="http://www.w3.org/2001/04/xmlenc#aes128-cbc"/></EncryptedData></encryption>')
        z.writestr('O/c.opf', '<package xmlns="http://www.idpf.org/2007/opf" xmlns:dc="http://purl.org/dc/elements/1.1/"><metadata><dc:title>Der Wald</dc:title><dc:creator>A. Autor</dc:creator></metadata><manifest><item id="n" href="n.xhtml" properties="nav" media-type="application/xhtml+xml"/><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/></spine></package>')
        z.writestr('O/n.xhtml', '<html xmlns="http://www.w3.org/1999/xhtml"><body><nav><a href="a.xhtml">Am Morgen</a></nav></body></html>')
        z.writestr('O/a.xhtml', '<html xmlns="http://www.w3.org/1999/xhtml"><head><script>window.HACKED=1</script></head><body><h1>Am Morgen</h1><p onclick="window.HACKED=1">Der <em>alte</em> Hund schlief im Gar\u00adten.</p><script>window.HACKED=1</script></body></html>')
epub('wald.epub'); epub('locked.epub', True)
with sync_playwright() as p:
    b = browser(p); c = b.new_context(viewport=dict(width=360, height=740), has_touch=True, is_mobile=True); g = c.new_page(); errors = []; asked = []
    g.on('pageerror', lambda e: errors.append(str(e))); g.on('request', lambda r: asked.append(r.url))
    g.add_init_script("window.DEV=0;window.PLAYED=0;const o=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){this.addEventListener('ended',()=>PLAYED++,{once:true});return o.call(this)};if(window.speechSynthesis)speechSynthesis.speak=()=>{DEV++}")
    shot = lambda n: SHOTS and g.screenshot(path=os.path.join(SHOTS, n + '.png'))
    up = lambda n: g.set_input_files('#file', f(n)); page = lambda: g.wait_for_selector('#read:not([hidden])'); home = lambda: (g.click('#back'), g.wait_for_selector('#home:not([hidden])'))
    g.goto(serve()); g.wait_for_selector('#demo .en'); g.wait_for_timeout(300); shot('home')
    check('the example sentence has English words', g.locator('#demo .en').count() >= 5, g.locator('#demo .en').count())
    check('the PDF part is not loaded at the start', not any('vendor' in u for u in asked))
    for n, w in (('english.txt', 'nicht auf Deutsch'), ('locked.epub', 'Kopierschutz')):
        up(n); g.wait_for_function("w=>document.getElementById('msg').textContent.includes(w)", arg=w); check(f'{n} is refused with a reason', True)
    up('wald.epub'); page(); check('EPUB opens, title from the contents', g.inner_text('#where') == 'Am Morgen', g.inner_text('#where'))
    check('scripts in a book never run', g.evaluate('window.HACKED') is None); check('soft hyphens are removed', any(w in g.inner_text('#page') for w in ('Garten.', 'garden.')), g.inner_text('#page')); home()
    up('Mein Buch.txt'); page(); check('TXT with old encoding, chapters found', 'Kapitel 1' in g.inner_text('#where') and 'Brücke' in g.inner_text('#page') + 'Brücke' * ('bridge' in g.inner_text('#page')), g.inner_text('#page')); home()
    g.click('#paste'); check('paste button waits for text', g.locator('form.paste button').is_disabled()); g.fill('#pasted', 'Ein kurzer Artikel\n\nDer alte Hund schlief im Garten.'); g.click('form.paste button'); page(); check('pasted text opens', g.title() == 'Ein kurzer Artikel', g.title()); home()
    g.click('#sample'); page(); n = g.locator('#page .en').count(); check('Kafka opens with English words', n > 40, n); shot('reading')
    g.locator('#page .en').nth(6).click(); check('a tap shows the meaning', g.locator('#card .mean').count() == 1); shot('card'); g.click('#card .say2'); g.wait_for_function('PLAYED>0', timeout=8000); check('the word is spoken by Fable', any('voice/fable/' in u for u in asked))
    g.click('#set'); g.locator('#dlg .seg button', has_text='Frau').click(); g.wait_for_function('PLAYED>1', timeout=8000); check('Emma can be chosen', any('voice/emma/' in u for u in asked)); shot('settings')
    g.locator('#dlg .seg button', has_text='Viele').click(); g.wait_for_timeout(700); g.locator('#dlg .seg button', has_text='Erst fragen').click(); g.click('#dlg .x'); m = g.locator('#page .en').count(); check('"Viele" brings more words', m > n, m)
    g.locator('#page .en').nth(9).click(); check('the question has four answers', g.locator('#card .opts .btn').count() == 4); g.locator('#card .opts .btn').first.click(); check('the answer is judged', g.locator('#card .verdict').count() == 1)
    g.click('text=Passt hier nicht'); check('a wrong word goes back to German', g.locator('#page .en').count() == m - 1, g.locator('#page .en').count())
    g.locator('#page .en').nth(3).click(); g.locator('#card .opts .btn').first.click(); g.click('text=Auf Deutsch lassen'); g.wait_for_timeout(700)
    g.click('#set'); g.locator('#dlg .seg button', has_text='Eintippen').click(); g.click('#dlg .x'); g.click('#train'); g.fill('.typ input', 'xyz'); g.keyboard.press('Enter'); check('practice shows the right answer', 'Richtig wäre' in g.inner_text('#dlg .verdict')); shot('practice'); g.click('#dlg .x')
    g.evaluate('scrollTo(0,3000)'); g.wait_for_timeout(700); g.reload(); g.wait_for_selector('.cover'); check('books stay after a reload', g.locator('.cover').count() == 4, g.locator('.cover').count()); check('noted words are listed', 'notiert' in g.inner_text('#notesay')); shot('shelf')
    g.locator('.cover', has_text='Die Verwandlung').click(); page(); g.wait_for_timeout(500); check('reading goes on where it stopped', g.evaluate('scrollY') > 1500, g.evaluate('scrollY')); g.go_back(); g.wait_for_timeout(300); check('the back key leads to the shelf', g.is_visible('#home'))
    def newer(route):                                    # the same word file with one more word at the front, so every number moves
        d = json.load(open(ROOT + '/words.de-en.json')); d['v'] += 1; d['words'].insert(0, ['Zzz', 'zzz', 'n', 'm', 3, 1, '']); d['forms'] = {k: [[i + 1, c] for i, c in v] for k, v in d['forms'].items()}; route.fulfill(json=d)
    words = lambda: g.evaluate("[...document.querySelectorAll('#page .en')].filter(e=>e.getBoundingClientRect().top<0).map(e=>e.dataset.de)")
    g.locator('.cover', has_text='Die Verwandlung').click(); page(); g.wait_for_timeout(500); had = words(); c.route('**/words.de-en.json', newer); g.reload(); g.wait_for_selector('.cover'); g.locator('.cover', has_text='Die Verwandlung').click(); page(); g.wait_for_timeout(900); now = words()
    check(f'a new word file keeps the {len(set(had))} words already met', len(had) > 20 and not set(had) - set(now), sorted(set(had) - set(now))); c.unroute('**/words.de-en.json'); g.go_back(); g.reload(); g.wait_for_selector('#demo .en')
    miss = g.evaluate("""async()=>{const d=await(await fetch('words.de-en.json')).json(),v=(await(await fetch('voice/index.json')).json()).words,m=new Set();for(const w of d.words)if(!(w[1].toLowerCase() in v))m.add(w[1]);for(const f in d.forms)for(const x of d.forms[f])for(const k in x[1])if(!(x[1][k].toLowerCase() in v))m.add(x[1][k]);return[...m]}""")
    check('every English form is recorded', not miss, miss); check("the device's own voice was never needed", g.evaluate('DEV') == 0); check('nothing is wider than the screen', g.evaluate('document.documentElement.scrollWidth') <= 360); check('no script errors', not errors, errors); b.close()
done()
