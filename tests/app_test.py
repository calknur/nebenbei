#!/usr/bin/env python3
"""Clicks through the whole app on a phone-sized screen: python3 tests/app_test.py [folder for screenshots]"""
import json, os, re, sys, tempfile, zipfile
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
    new = g.locator('#page .en:has(rt)').first; new.click(); check('a word that is new here is explained, not asked', g.locator('#card .opts').count() == 0 and g.locator('#card .mean').count() == 1); g.keyboard.press('Escape')
    old = g.locator('#page .en:not(:has(rt))'); old.nth(2).click(); check('the question has four answers', g.locator('#card .opts .btn').count() == 4); g.locator('#card .opts .btn').first.click(); check('the answer is judged', g.locator('#card .verdict').count() == 1)
    g.click('text=Passt hier nicht'); check('a wrong word goes back to German', g.locator('#page .en').count() == m - 1, g.locator('#page .en').count())
    old.nth(1).click(); g.locator('#card .opts .btn').first.click(); g.click('text=Auf Deutsch lassen'); g.wait_for_timeout(700)
    g.click('#set'); g.locator('#dlg .seg button', has_text='Eintippen').click(); g.click('#dlg .x'); g.click('#train'); g.fill('.typ input', 'xyz'); g.keyboard.press('Enter'); check('practice shows the right answer', 'Richtig wäre' in g.inner_text('#dlg .verdict')); shot('practice'); g.click('#dlg .x')
    g.evaluate('scrollTo(0,3000)'); g.wait_for_timeout(700); g.reload(); g.wait_for_selector('.cover'); check('books stay after a reload', g.locator('.cover').count() == 4, g.locator('.cover').count()); check('noted words are listed', 'notiert' in g.inner_text('#notesay')); shot('shelf')
    g.locator('.cover', has_text='Die Verwandlung').click(); page(); g.wait_for_timeout(500); check('reading goes on where it stopped', g.evaluate('scrollY') > 1500, g.evaluate('scrollY')); g.go_back(); g.wait_for_timeout(300); check('the back key leads to the shelf', g.is_visible('#home'))
    def newer(route):                                    # the same word file with one more word at the front, so every number moves
        d = json.load(open(ROOT + '/words.de-en.json')); d['v'] += 1; d['words'].insert(0, ['Zzz', 'zzz', 'n', 'm', 3, 1, '']); d['forms'] = {k: [[i + 1, c] for i, c in v] for k, v in d['forms'].items()}; route.fulfill(json=d)
    words = lambda: g.evaluate("[...document.querySelectorAll('#page .en')].filter(e=>e.getBoundingClientRect().top<0).map(e=>e.dataset.de)")
    g.locator('.cover', has_text='Die Verwandlung').click(); page(); g.wait_for_timeout(500); had = words(); c.route('**/words.de-en.json', newer); g.reload(); g.wait_for_selector('.cover'); g.locator('.cover', has_text='Die Verwandlung').click(); page(); g.wait_for_timeout(900); now = words()
    check(f'a new word file keeps the {len(set(had))} words already met', len(had) > 20 and not set(had) - set(now), sorted(set(had) - set(now))); c.unroute('**/words.de-en.json'); g.go_back(); g.reload(); g.wait_for_selector('#demo .en')
    miss = g.evaluate("""async()=>{const d=await(await fetch('words.de-en.json')).json(),v=(await(await fetch('voice/index.json')).json()).words,m=new Set();for(const w of d.words)if(!(w[1].toLowerCase() in v))m.add(w[1]);for(const f in d.forms)for(const x of d.forms[f])for(const k in x[1])if(!(x[1][k].toLowerCase() in v))m.add(x[1][k]);return[...m]}""")
    check('every English form is recorded', not miss, miss); check("the device's own voice was never needed", g.evaluate('DEV') == 0); check('nothing is wider than the screen', g.evaluate('document.documentElement.scrollWidth') <= 360); 
    code = open(ROOT + '/app.js').read(); live = re.search(r"const GIVE = '(.*?)';", code)[1]; fund = ROOT + '/.github/FUNDING.yml'; fund = open(fund).read() if os.path.exists(fund) else ''; readme = open(ROOT + '/README.md').read()
    check('the donation link is the same in app, README and FUNDING.yml, or in none', (live in readme and live.split('/')[-1] in fund and live.startswith('https://')) if live else not fund and 'ko-fi' not in readme, live)
    def giving(link):                                    # the app with this donation link, on a new device
        c2 = b.new_context(viewport=dict(width=360, height=740), has_touch=True, is_mobile=True, service_workers='block'); c2.route('**/app.js', lambda r: r.fulfill(body=code.replace(f"const GIVE = '{live}'", f"const GIVE = '{link}'"), content_type='text/javascript'))
        q = c2.new_page(); q.on('pageerror', lambda e: errors.append(str(e))); seen = []; c2.on('request', lambda r: seen.append(r.url)); q.goto(g.url); q.wait_for_selector('#demo .en'); return c2, q, seen
    visible = lambda q: [a.inner_text() for a in q.locator('[data-give]').all() if a.is_visible()]
    def read(q): q.click('#sample'); q.wait_for_selector('#read:not([hidden])'); q.wait_for_timeout(300); r = visible(q); q.click('#next'); q.wait_for_timeout(300); q.click('#back'); q.wait_for_selector('.cover'); return r
    c2, q, _ = giving(''); read(q); check('without a donation link nothing about donations shows', not visible(q) and 'spende' not in q.inner_text('body').lower()); c2.close()
    c2, q, seen = giving('https://example.org/nebenbei'); check('a new reader only sees the small donation link at the bottom', visible(q) == ['Für Nebenbei spenden'], visible(q)); check('no donation link on the reading page', read(q) == []); check('after a chapter the shelf shows it', visible(q) == ['Spenden', 'Für Nebenbei spenden'], visible(q))
    if SHOTS: q.wait_for_timeout(300); q.locator('#give').scroll_into_view_if_needed(); q.screenshot(path=os.path.join(SHOTS, 'give.png'), full_page=True)
    check('the donation site is not contacted before a tap', not any('example.org' in u for u in seen)); c2.route('https://example.org/**', lambda r: r.fulfill(body='ok'))
    with c2.expect_page() as new: q.locator('#give a').click()
    new.value.wait_for_url('https://example.org/nebenbei'); check('a tap opens the donation page in a new tab', q.is_visible('#home')); check('donation part not wider than the screen', q.evaluate('document.documentElement.scrollWidth') <= 360); c2.close()
    check('no script errors', not errors, errors); b.close()

# What only a phone does: turning it, the keyboard, the back key, long paragraphs on a small screen
PLACE = """()=>{const p=document.elementFromPoint(180,90).closest('#page p'),c=document.caretRangeFromPoint(40,100),r=document.createRange();if(!p)return null;r.setStart(p,0);r.setEnd(c.startContainer,c.startOffset);
  const f=r.cloneContents();f.querySelectorAll('rt').forEach(x=>x.remove());return [[...document.querySelectorAll('#page p')].indexOf(p),f.textContent.length]}"""
with sync_playwright() as p:
    b = browser(p); c = b.new_context(viewport=dict(width=360, height=740), has_touch=True, is_mobile=True); g = c.new_page(); errors = []; g.on('pageerror', lambda e: errors.append(str(e))); size = lambda w, h: (g.set_viewport_size(dict(width=w, height=h)), g.wait_for_timeout(700))
    pick = lambda t: (g.click('#set'), g.locator('#dlg .seg button', has_text=t).last.click(), g.wait_for_timeout(900), g.click('#dlg .x'), g.wait_for_timeout(500))
    g.goto(serve()); g.wait_for_selector('#demo .en'); g.click('#sample'); g.wait_for_selector('#read:not([hidden])'); g.wait_for_timeout(400); g.evaluate('scrollTo(0,9000)'); g.wait_for_timeout(700); was = g.evaluate(PLACE)
    def same(what): now = g.evaluate(PLACE); check(f'{what} keeps the place', was and now and now[0] == was[0] and abs(now[1] - was[1]) < 110, (was, now))
    check('the test stands deep inside a long paragraph', was and was[1] > 300, was)
    pick('Sehr groß'); same('a bigger font'); pick('Viele'); same('another number of words'); pick('Klein'); same('a smaller font'); size(740, 360); same('turning the phone'); size(360, 740); same('turning it back')
    g.click('#back'); g.click('.cover'); g.wait_for_selector('#read:not([hidden])'); g.wait_for_timeout(600); same('closing and opening the book')
    g.evaluate('scrollTo(0,12000)'); g.wait_for_timeout(60); was = g.evaluate(PLACE); g.click('#back'); g.click('.cover'); g.wait_for_selector('#read:not([hidden])'); g.wait_for_timeout(600); same('leaving right after scrolling')
    s = g.evaluate("[...document.querySelectorAll('#page .en')].map(e=>[e.h.s[0]+e.h.de+e.h.s[1],e.closest('p,h1,h2').textContent])"); full = json.load(open(ROOT + '/samples/verwandlung.json'))['chapters'][0]['html']
    clean = lambda t: t.replace('\u00ad', ''); words = set(re.findall(r'\w+', clean(full))); torn = [x for x, _ in s if set(re.findall(r'\w+', clean(x))) - words]; check('practice sentences are never cut inside a word', len(s) > 300 and not torn, torn[:3])
    g.click('#set'); g.locator('#dlg .seg button', has_text='Eintippen').click(); g.click('#dlg .x'); g.click('#train'); size(360, 384); y = g.evaluate("(()=>{const r=document.querySelector('.typ input').getBoundingClientRect();return[r.top,r.bottom,innerHeight]})()"); check('the answer field stays above the keyboard', 0 < y[0] and y[1] < y[2], y); size(360, 740)
    escape = "addEventListener('keydown',e=>{if(e.key==='Escape')e.stopImmediatePropagation()},true)"      # without the app's own Escape key only the system's close signal is left, the same one Android's back key sends
    g.evaluate(escape); g.keyboard.press('Escape'); g.wait_for_timeout(200); check('the back key closes the dialog, not the book', g.is_hidden('#dlg') and g.is_visible('#read'))
    g.click('#set'); g.locator('#dlg .seg button', has_text='Wenige').click(); g.wait_for_timeout(900); g.keyboard.press('Escape'); g.wait_for_timeout(200); check('also after a setting has redrawn the page', g.is_hidden('#dlg') and g.is_visible('#read'))
    g.evaluate('scrollTo(0,0)'); g.locator('#page .en').nth(1).click(); g.keyboard.press('Escape'); g.wait_for_timeout(200); check('the back key closes the word card', g.is_hidden('#card') and g.is_visible('#read'))
    check('the bar of the phone is white while reading', g.get_attribute('meta[name=theme-color]', 'content') == '#fff'); g.click('#back'); check('and yellow on the shelf', g.get_attribute('meta[name=theme-color]', 'content') == '#ffd60a')
    size(320, 568); g.click('#paste'); g.fill('#pasted', 'Zwei\n\nDer alte Hund schlief im Garten.'); g.click('form.paste button'); g.wait_for_selector('#read:not([hidden])'); g.click('#back'); g.wait_for_selector('.cover'); check('two books side by side on a small phone', len({x['y'] for x in [g.locator('.cover').nth(i).bounding_box() for i in (0, 1)]}) == 1)
    # Safari leaves the page as it is and lays the keyboard over it: a stand-in for its visualViewport
    c2 = b.new_context(viewport=dict(width=390, height=760), has_touch=True, is_mobile=True); i = c2.new_page(); i.add_init_script("const t=new EventTarget();t.scale=1;t.height=760;t.offsetTop=0;Object.defineProperty(window,'visualViewport',{value:t});localStorage.nebenbei=JSON.stringify({mode:'type'})")
    i.goto(serve()); i.wait_for_selector('#demo .en'); i.click('#sample'); i.wait_for_selector('#read:not([hidden])'); i.click('#train'); i.evaluate("visualViewport.height=420;visualViewport.dispatchEvent(new Event('resize'))"); i.wait_for_timeout(300)
    y = i.evaluate("(()=>{const r=document.querySelector('.typ input').getBoundingClientRect(),d=document.getElementById('dlg').getBoundingClientRect();return[d.top,r.top,r.bottom,d.bottom]})()"); check('also where the keyboard lies over the page (Safari)', 0 <= y[0] and 0 < y[1] and y[2] < 420 and y[3] <= 421, y)
    i.evaluate("visualViewport.offsetTop=280;visualViewport.dispatchEvent(new Event('scroll'))"); i.wait_for_timeout(200); y = i.evaluate("(()=>{const r=document.querySelector('.typ input').getBoundingClientRect(),d=document.getElementById('dlg').getBoundingClientRect();return[d.top,r.top,r.bottom,d.bottom]})()"); check('and when Safari has pushed the page up', y[0] >= 280 and y[2] < 700 and y[3] <= 701, y)
    i.evaluate("visualViewport.offsetTop=0;visualViewport.height=760;visualViewport.dispatchEvent(new Event('resize'))"); check('the dialog comes down again', i.evaluate("document.getElementById('dlg').getBoundingClientRect().bottom") == 760); check('no script errors on the phone round', not errors, errors); b.close()

# Every screen in every colour: names, contrast, width. And what makes the first minute and a slip of the finger easier
AUDIT = """()=>{const out=[],seen=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[inert],.vh');
  const rgb=c=>{const m=c.match(/[\\d.]+/g).map(Number);return m.length<4?[...m,1]:m},lum=c=>{const[r,g,b]=c.map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b};
  const back=e=>{for(;e;e=e.parentElement){const c=rgb(getComputedStyle(e).backgroundColor);if(c[3]>.99)return c}return[255,255,255,1]};
  for(const e of document.querySelectorAll('button,a[href],input,textarea,[role=button]'))if(seen(e)&&!(e.getAttribute('aria-label')||e.textContent.trim()||e.labels&&e.labels.length))out.push('no name: '+e.outerHTML.slice(0,80));
  const w=document.createTreeWalker(document.body,4);let n;while(n=w.nextNode()){const e=n.parentElement;if(!n.data.trim()||!seen(e)||e.closest('script,:disabled')||e.closest('.en.on:has(rt)'))continue;
    const a=lum(rgb(getComputedStyle(e).color).slice(0,3)),b=lum(back(e).slice(0,3)),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);if(k<4.5)out.push(k.toFixed(2)+' '+n.data.trim().slice(0,30))}
  if(document.documentElement.scrollWidth>innerWidth)out.push('wider than the screen: '+document.documentElement.scrollWidth);
  for(const e of document.querySelectorAll('.sheet:not([hidden])'))if(e.scrollWidth>e.clientWidth)out.push('sheet wider than itself');return[...new Set(out)]}"""
with sync_playwright() as p:
    b = browser(p); errors = []
    for width in (320, 360, 412, 768, 1200, 1400):
        c = b.new_context(viewport=dict(width=width, height=740), reduced_motion='reduce'); g = c.new_page(); g.on('pageerror', lambda e: errors.append(str(e))); found = []
        look = lambda where: found.extend(f'{where}: {x}' for x in g.evaluate(AUDIT))
        g.goto(serve()); g.wait_for_selector('#demo .en'); look('home'); g.click('#paste'); look('paste'); g.click('#dlg .x'); g.click('#sample'); g.wait_for_selector('#read:not([hidden])')
        for colour in ('Hell', 'Sepia', 'Dunkel'):
            g.click('#set'); g.locator('#dlg .seg button', has_text=colour).click(); g.locator('#dlg .seg button', has_text='Sehr groß').click(); look(colour + ' settings'); g.click('#dlg .x'); look(colour + ' page'); g.locator('#page .en').nth(6).click(); look(colour + ' card'); g.keyboard.press('Escape')
            g.click('#toc'); look(colour + ' contents'); g.click('#dlg .x'); g.click('#train'); look(colour + ' practice'); g.locator('.opts .btn').first.click(); look(colour + ' answer'); g.click('#dlg .x')
            g.locator('#page .en').nth(6).click(); g.click('text=Passt hier nicht'); look(colour + ' note')
            g.click('#back'); g.wait_for_selector('.cover'); look(colour + ' shelf'); g.click('#go'); g.wait_for_selector('#read:not([hidden])')
        g.click('#next'); g.click('#back'); look('shelf with words'); check(f'{width} px: every control has a name, contrast 4.5, no sideways scroll', not found, found[:6]); c.close()
    c = b.new_context(viewport=dict(width=360, height=740)); g = c.new_page(); g.on('pageerror', lambda e: errors.append(str(e))); g.goto(serve()); g.wait_for_selector('#demo .en')
    check('no "Weiterlesen" without a book', g.is_hidden('#go') and g.is_visible('#say'))
    def refused(name, data, words): open(f(name), 'wb').write(data); g.set_input_files('#file', f(name)); g.wait_for_function("w=>document.getElementById('msg').textContent.includes(w)", arg=words, timeout=5000); check(f'{name}: the message helps', True)
    with zipfile.ZipFile(f('brief.docx'), 'w') as z: z.writestr('word/document.xml', '<w/>')
    refused('brief.docx', open(f('brief.docx'), 'rb').read(), 'Text einfügen'); refused('leer.txt', b'', 'leer'); refused('bild.jpg', b'\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01' * 20, 'kein lesbarer Text'); refused('alt.doc', b'\xd0\xcf\x11\xe0' + b'\x00' * 99, 'Word')
    open(f('Windows.txt'), 'wb').write('Der alte König ging über die Brücke.'.encode('utf-16')); g.set_input_files('#file', f('Windows.txt')); g.wait_for_selector('#read:not([hidden])'); check('TXT saved as "Unicode" on Windows', 'über die' in g.inner_text('#page'), g.inner_text('#page')); g.click('#back')
    g.click('#sample'); g.wait_for_selector('#read:not([hidden])'); g.wait_for_timeout(300); n = lambda: g.locator('#page .en').count(); was = n()
    g.locator('#page .en').nth(6).click(); g.click('text=Passt hier nicht'); less = n(); g.click('#toast button'); check('"Passt hier nicht" can be undone', less == was - 1 and n() == was and not g.evaluate('JSON.parse(localStorage.nebenbei).notes.length'), (was, less, n()))
    g.locator('#page .en').nth(6).click(); g.click('text=Auf Deutsch lassen'); g.wait_for_selector('#toast button'); less = n(); g.click('#toast button'); g.wait_for_timeout(900); check('"Auf Deutsch lassen" can be undone', less != was and n() == was and not g.evaluate('JSON.parse(localStorage.nebenbei).off.length'), (was, less, n()))
    g.locator('#page .en').nth(3).focus(); g.keyboard.press('Enter'); inside = g.evaluate("document.getElementById('card').contains(document.activeElement)"); g.keyboard.press('Escape'); check('keyboard: Enter leads into the card, Escape back to the word', inside and g.evaluate("document.activeElement===document.querySelectorAll('#page .en')[3]"))
    g.click('#set'); left = 0
    for _ in range(40): g.keyboard.press('Tab'); left += g.evaluate("document.activeElement!==document.body&&!document.getElementById('dlg').contains(document.activeElement)")
    check('keyboard: Tab stays in the open dialog', not left, left); g.keyboard.press('Escape')
    g.click('#train')
    while g.locator('.opts').count(): g.locator('.opts .btn').first.click(); g.locator('#dlg .btn.main').click()
    r = g.evaluate("Object.values(JSON.parse(localStorage.nebenbei).words).reduce((n,w)=>[n[0]+w.g,n[1]+w.b],[0,0])"); check('after practice the missed words are listed', g.locator('.missed li').count() == r[1], r); g.click('#dlg .x')
    g.evaluate('scrollTo(0,6000)'); g.wait_for_timeout(500); check('the thin line shows how far the book is read', 0 < float(g.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--far')")) < .3); g.click('#next'); g.wait_for_timeout(200); g.click('#back'); g.wait_for_selector('.cover'); check('the shelf starts with the book being read', g.inner_text('#go').split('\n') == ['Weiterlesen', 'Die Verwandlung'] and g.is_hidden('#sample'), g.inner_text('#go')); g.evaluate("document.getElementById('go').click()"); g.wait_for_selector('#read:not([hidden])'); check('and goes on in the second chapter', g.inner_text('#where').endswith('II')); c.close()
    # offline, as an installed app: the service worker only runs on https, so the test lifts that condition
    c = b.new_context(viewport=dict(width=360, height=740)); code = open(ROOT + '/app.js').read(); assert "location.protocol === 'https:'" in code; u = serve(); c.route('**/app.js', lambda r: r.fulfill(body=code.replace("location.protocol === 'https:'", 'true'), content_type='text/javascript')); g = c.new_page(); g.on('pageerror', lambda e: errors.append(str(e)))
    g.goto(u); g.evaluate('navigator.serviceWorker.ready'); g.wait_for_function('navigator.serviceWorker.controller'); c.unroute('**/app.js'); c.set_offline(True); g.reload(); g.wait_for_selector('#demo .en'); g.click('#sample'); g.wait_for_selector('#read:not([hidden])'); check('opens and reads without a connection', g.locator('#page .en').count() > 40); c.close()
    check('no script errors on the third round', not errors, errors); b.close()
done()
