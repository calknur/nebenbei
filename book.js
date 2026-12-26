/* Nebenbei – opens EPUB, TXT and HTML files and pasted text (PDF: pdfbook.js) in the browser. Nothing is uploaded. */
(function (root) {
  'use strict';
  const td = e => new TextDecoder(e);
  const err = (m) => Object.assign(new Error(m), { friendly: true });

  async function unzip(buf) {
    const v = new DataView(buf), n = buf.byteLength; let e = n - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw err('Diese Datei ist beschädigt. Lad sie noch einmal herunter oder nimm das Buch in einem anderen Format.');
    let p = v.getUint32(e + 16, true); const count = v.getUint16(e + 10, true), files = new Map();
    for (let i = 0; i < count && v.getUint32(p, true) === 0x02014b50; i++) {
      const m = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true),
        xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
      files.set(td('utf-8').decode(new Uint8Array(buf, p + 46, nl)), { m, cs, off });
      p += 46 + nl + xl + cl;
    }
    async function bytes(name) {
      const f = files.get(name); if (!f) return null;
      const s = f.off + 30 + v.getUint16(f.off + 26, true) + v.getUint16(f.off + 28, true), raw = new Uint8Array(buf, s, f.cs);
      if (f.m === 0) return raw;
      if (typeof DecompressionStream === 'undefined') throw err('Dein Browser ist zu alt für EPUB-Dateien. Mit einer aktuellen Version klappt es.');
      return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    }
    return { files, bytes, text: async n => { const b = await bytes(n); return b && td('utf-8').decode(b); } };
  }
  const xml = s => new DOMParser().parseFromString(s, 'application/xml');
  const all = (d, t) => [...d.getElementsByTagNameNS('*', t)];
  const join = (dir, href) => {
    const out = []; for (const x of (dir + decodeURIComponent(href.split('#')[0])).split('/')) x === '..' ? out.pop() : x !== '.' && x !== '' && out.push(x);
    return out.join('/');
  };

  const KEEP = new Set('P H1 H2 H3 H4 H5 H6 EM I B STRONG BR HR BLOCKQUOTE DIV SPAN UL OL LI SUP SUB SMALL SECTION ARTICLE TABLE TBODY THEAD TR TD TH FIGURE FIGCAPTION DL DT DD'.split(' '));
  const DROP = new Set('SCRIPT STYLE HEAD TITLE LINK META IFRAME OBJECT EMBED FORM INPUT BUTTON TEXTAREA SELECT AUDIO VIDEO TEMPLATE NOSCRIPT MATH'.split(' '));
  /* copy only harmless elements, without any attributes of the book */
  function clean(src, doc, img) {
    const out = doc.createDocumentFragment();
    for (const n of src.childNodes) {
      if (n.nodeType === 3 || n.nodeType === 4) { out.append(n.data.replace(/\u00ad/g, '').replace(/[ \t\r\n]+/g, ' ')); continue; }
      if (n.nodeType !== 1) continue;
      const t = n.localName.toUpperCase();
      if (DROP.has(t)) continue;
      if (t === 'IMG' || t === 'IMAGE') {
        const h = n.getAttribute('src') || n.getAttribute('href') || n.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
        const key = h && img && img(h); if (key) { const i = doc.createElement('img'); i.dataset.k = key; i.alt = n.getAttribute('alt') || ''; out.append(i); }
        continue;
      }
      const kids = clean(n, doc, img);
      if (KEEP.has(t)) { const e = doc.createElement(t); e.append(kids); out.append(e); } else out.append(kids);
    }
    return out;
  }
  function toHtml(body, img) {
    const doc = document.implementation.createHTMLDocument(''), d = doc.createElement('div');
    d.append(clean(body, doc, img)); return { html: d.innerHTML, text: d.textContent.trim(), h: d.querySelector('h1,h2,h3') };
  }

  async function epub(buf) {
    const z = await unzip(buf), enc = await z.text('META-INF/encryption.xml');
    if (enc && all(xml(enc), 'EncryptionMethod').some(m => !/idpf\.org\/2008\/embedding|ns\.adobe\.com\/pdf\/enc#RC/.test(m.getAttribute('Algorithm') || '')))
      throw err('Dieses Buch hat einen Kopierschutz und lässt sich hier nicht öffnen. EPUBs ohne Kopierschutz oder mit Wasserzeichen funktionieren.');
    if (z.files.has('word/document.xml') || z.files.has('content.xml')) throw err('Textdokumente aus Word oder LibreOffice gehen nicht direkt. Speichere sie als PDF, oder kopier den Text und nimm »Text einfügen«.');
    const con = await z.text('META-INF/container.xml'); if (!con) throw err('In dieser Datei steckt kein Buch. Nimm ein EPUB, PDF, TXT oder HTML.');
    const opfPath = all(xml(con), 'rootfile')[0].getAttribute('full-path'), dir = opfPath.replace(/[^/]*$/, ''), opf = xml(await z.text(opfPath));
    const first = t => { const e = all(opf, t)[0]; return e ? e.textContent.trim() : ''; };
    const man = new Map(all(opf, 'item').map(i => [i.getAttribute('id'), { p: join(dir, i.getAttribute('href') || ''), t: i.getAttribute('media-type') || '', r: i.getAttribute('properties') || '' }]));
    const titles = new Map(), spine = all(opf, 'spine')[0];
    const nav = [...man.values()].find(i => /\bnav\b/.test(i.r)), ncx = man.get(spine && spine.getAttribute('toc')) || [...man.values()].find(i => /ncx/.test(i.t));
    const put = (d, h, t) => { const k = join(d, h || ''); t = t.replace(/\s+/g, ' ').trim(); if (h && t && !titles.has(k)) titles.set(k, t); };
    if (nav) { const d = nav.p.replace(/[^/]*$/, ''); all(xml(await z.text(nav.p)), 'a').forEach(a => put(d, a.getAttribute('href'), a.textContent)); }
    if (ncx && !titles.size) { const d = ncx.p.replace(/[^/]*$/, ''); all(xml(await z.text(ncx.p)), 'navPoint').forEach(p => put(d, all(p, 'content')[0].getAttribute('src'), all(p, 'text')[0].textContent)); }
    const images = {}, chapters = [];
    for (const ref of all(opf, 'itemref')) {
      const it = man.get(ref.getAttribute('idref')); if (!it || !/html/.test(it.t) || it === nav) continue;
      const s = await z.text(it.p); if (!s) continue;
      let d = xml(s); if (d.getElementsByTagName('parsererror').length) d = new DOMParser().parseFromString(s, 'text/html');
      const body = all(d, 'body')[0]; if (!body) continue;
      const idir = it.p.replace(/[^/]*$/, ''), c = toHtml(body, h => { const k = join(idir, h); if (!z.files.has(k)) return null; images[k] = 1; return k; });
      if (!c.text && !/<img/.test(c.html)) continue;
      chapters.push({ title: titles.get(it.p) || (c.h && c.h.textContent.trim().slice(0, 80)) || '', html: c.html });
    }
    const type = k => [...man.values()].find(i => i.p === k)?.t || 'image/jpeg';
    for (const k in images) { const b = await z.bytes(k); images[k] = new Blob([b], { type: type(k) }); }
    return { title: first('title') || 'Ohne Titel', author: first('creator'), lang: first('language').toLowerCase(), chapters, images };
  }

  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  function decode(buf) {
    const h = new Uint8Array(buf, 0, Math.min(2, buf.byteLength)); if (h[0] === 0xff && h[1] === 0xfe) return td('utf-16le').decode(buf); if (h[0] === 0xfe && h[1] === 0xff) return td('utf-16be').decode(buf);   // "Unicode" in old Windows editors
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return td('windows-1252').decode(buf); }
  }
  /* plain text: blank lines separate paragraphs; where the lines are long, every line is one */
  function fromText(text, name) {
    const s = text.replace(/\r\n?/g, '\n').replace(/\u00ad/g, ''), one = p => p.replace(/\s+/g, ' ').trim();
    const paras = (/\n\s*\n/.test(s) ? s.split(/\n\s*\n/).flatMap(b => { const l = b.split('\n'); return l.some(x => x.length > 120) ? l : [b]; }) : s.split('\n')).map(one).filter(Boolean);
    const chapters = []; let cur = null, n = 0;
    const isHead = p => p.length < 60 && /^(kapitel|teil|prolog|epilog|vorwort|nachwort|buch)\b|\bkapitel\b|^[IVXLC]+\.?$|^\d{1,3}\.?$/i.test(p);
    for (const p of paras) {
      if (!cur || isHead(p) || n > (cur.title ? 15000 : 5000)) { cur = { title: isHead(p) ? p : '', html: '' }; chapters.push(cur); n = 0; }
      cur.html += isHead(p) ? `<h2>${esc(p)}</h2>` : `<p>${esc(p)}</p>`; n += p.split(' ').length;
    }
    return { title: name, author: '', lang: '', chapters: chapters.filter(c => c.html), images: {} };
  }
  function page(buf, name) {
    const d = new DOMParser().parseFromString(decode(buf), 'text/html'), c = toHtml(d.body);
    return { title: (d.title || name).trim(), author: '', lang: (d.documentElement.lang || '').toLowerCase(), chapters: [{ title: '', html: c.html }], images: {} };
  }
  async function open(file, tell) {
    const buf = await file.arrayBuffer(), name = file.name.replace(/\.[^.]+$/, ''), head = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
    if (!buf.byteLength) throw err('Diese Datei ist leer.');
    if (head[0] === 0x50 && head[1] === 0x4b) return epub(buf);
    if (head[0] === 0x25 && head[1] === 0x50) return root.NB.openPdf(buf, name, tell);
    if (/\.(azw3?|mobi|kfx|prc)$/i.test(file.name)) throw err('Kindle-Dateien gehen nicht. Nimm das Buch als EPUB, PDF oder TXT.');
    if (head[0] === 0xd0 && head[1] === 0xcf || head[0] === 0x7b && head[1] === 0x5c) throw err('Textdokumente aus Word gehen nicht direkt. Speichere sie als PDF, oder kopier den Text und nimm »Text einfügen«.');
    if (/[\0-\x08]/.test(decode(buf).slice(0, 4000))) throw err('In dieser Datei steht kein lesbarer Text. Nimm ein EPUB, PDF, TXT oder HTML.');
    return /\.x?html?$/i.test(file.name) ? page(buf, name) : fromText(decode(buf), name);
  }
  root.NB = Object.assign(root.NB || {}, { openBook: open, fromText });
})(self);
