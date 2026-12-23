/* Nebenbei – turns a PDF back into running text: lines become paragraphs, words split at the line end
   are joined, page numbers and repeated headers go, footnotes move to the end of their chapter.
   Reading the file itself is done by Mozilla's pdf.js, loaded only when a PDF is opened. */
(function (root) {
  'use strict';
  const err = m => Object.assign(new Error(m), { friendly: true });
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
  const HEAD = /^(kapitel|teil|prolog|epilog|vorwort|nachwort)\b|\bkapitel$|^[IVXLC]{1,7}\.?$|^\d{1,3}\.?$/i;

  /* one page -> lines in reading order: {t: text, x, r: left and right edge, y, h: letter size} */
  function linesOf(items) {
    const out = []; let L = null;
    for (const it of items) {
      if (!it.str || Math.abs(it.transform[1]) > Math.abs(it.transform[0])) { if (it.hasEOL && L) L.end = true; continue; }   // empty, or turned sideways
      const h = Math.hypot(it.transform[2], it.transform[3]) || it.height, x = it.transform[4], y = it.transform[5], blank = !it.str.trim();
      const same = L && Math.abs(y - L.y) < Math.max(L.h, h) * .45 && x > L.r - L.h * 2;
      if (blank) { if (same) L.gap = true; continue; }
      if (!same) { L = { t: '', x, r: x, y, h, n: 0 }; out.push(L); }
      const raised = L.t && h < L.h * .8 && y > L.y + L.h * .15 && /^\d{1,3}\)?$/.test(it.str.trim());          // the small number of a footnote
      if (!raised) { L.t += (L.t && (L.gap || x - L.r > h * .17) && !/\s$/.test(L.t) ? ' ' : '') + it.str; if (it.str.length > L.n) { L.n = it.str.length; L.h = h; L.y = y; } }
      L.gap = false; L.r = Math.max(L.r, x + it.width);
    }
    for (const l of out) l.t = l.t.replace(/([¨´`ˆ˜])\s?([A-Za-z])/g, (m, a, b) => (b + { '¨': '\u0308', '´': '\u0301', '`': '\u0300', 'ˆ': '\u0302', '˜': '\u0303' }[a]).normalize('NFC')).replace(/[\u00a0\s]+/g, ' ').trim();
    return out.filter(l => l.t);
  }

  function rebuild(pages, marks) {            // pages: [{lines, h: page height}], marks: page number -> chapter title from the table of contents
    const all = pages.flatMap(p => p.lines), sizes = new Map();
    for (const l of all) { const k = Math.round(l.h * 2) / 2; sizes.set(k, (sizes.get(k) || 0) + l.t.length); }
    const body = [...sizes].sort((a, b) => b[1] - a[1])[0][0], isBody = l => Math.abs(l.h - body) < body * .08;

    /* headers and footers: the same words (numbers aside) at the top or bottom of many pages, or a lone page number */
    const key = l => l.t.replace(/\d+|\b[ivxlc]+\b/gi, '#').replace(/[^\p{L}#]/gu, '').toLowerCase(), often = new Map();
    const edge = p => { const s = [...p.lines].sort((a, b) => b.y - a.y); return [...s.slice(0, 2), ...s.slice(-2)]; };
    for (const p of pages) new Set(edge(p).map(key)).forEach(k => often.set(k, (often.get(k) || 0) + 1));
    const gaps = pages.flatMap(p => p.lines.slice(1).map((l, i) => isBody(l) && isBody(p.lines[i]) ? p.lines[i].y - l.y : 0)).filter(d => d > body * .8 && d < body * 3), usual = median(gaps) || body * 1.3;
    const sorted = pages.map(p => [...p.lines].sort((a, b) => b.y - a.y)), place = f => { const m = new Map(); sorted.forEach(s => { if (s.length > 2) { const k = Math.round(f(s).y / 2); m.set(k, (m.get(k) || 0) + 1); } }); const b = [...m].sort((x, y) => y[1] - x[1])[0]; return b && b[1] >= Math.max(3, pages.length * .3) ? b[0] * 2 : null; };
    const topAt = place(s => s[0]), lowAt = place(s => s[s.length - 1]);                                  // where running headers and footers sit
    pages.forEach((p, pi) => {
      const e = new Set(edge(p)), s = sorted[pi], hi = s[0], lo = s[s.length - 1];
      p.lines = p.lines.filter(l => {
        if (!e.has(l) || l.h > body * 1.1 || l.t.length > 90) return true;
        const k = key(l), top = l.y > hi.y - 2, low = l.y < lo.y + 2; if (!top && !low && l.y < p.h * .92 && l.y > p.h * .08) return true;
        const below = s.find(x => x.y < l.y - 2), above = [...s].reverse().find(x => x.y > l.y + 2), free = (!below || l.y - below.y > usual * 1.3) && (!above || above.y - l.y > usual * 1.3);
        if (/^#*$/.test(k)) return !(l.y > p.h * .86 || l.y < p.h * .14 || (low && above && free));
        if (free && ((topAt != null && Math.abs(l.y - topAt) < 3) || (lowAt != null && Math.abs(l.y - lowAt) < 3))) return false;
        return often.get(k) < Math.max(3, pages.length * .08);
      });
    });

    /* how does this book mark a new paragraph: by an indent, by a gap, or only by a short last line? */
    let nIndent = 0, nGap = 0;
    for (const p of pages) {
      const m = p.lines.filter(isBody), xs = new Map(); m.forEach(l => { const k = Math.round(l.x); xs.set(k, (xs.get(k) || 0) + 1); });
      const x0 = m.length ? [...xs].sort((a, b) => b[1] - a[1])[0][0] : 0;
      m.forEach((l, i) => { if (l.x - x0 > body * .7 && l.x - x0 < body * 6) nIndent++; if (i && m[i - 1].y - l.y > usual * 1.45 && m[i - 1].y - l.y < usual * 4) nGap++; });
    }
    const by = nIndent > Math.max(3, nGap) ? 'indent' : nGap > 3 ? 'gap' : 'short line';

    const chapters = []; let ch = null, para = null, words = 0;
    const open = title => { close(); if (ch && !ch.p.length && !ch.notes.length) chapters.pop(); ch = { title: title || '', p: [], notes: [] }; chapters.push(ch); words = 0; };
    const close = () => { if (para) { const t = para.t.trim(); if (t) { ch.p.push(`<p>${esc(t)}</p>`); words += t.split(' ').length; } para = null; } };
    const glue = (a, b) => {
      if (/[\u00ad]$/.test(a)) return a.slice(0, -1) + b;
      if (/[\p{L}][-\u2010]$/u.test(a)) return /^\p{Ll}/u.test(b) && !/^(und|oder|bis|noch|sowie)\b/.test(b) ? a.slice(0, -1) + b : /^\p{Lu}/u.test(b) ? a + b : a + ' ' + b;
      return a + ' ' + b;
    };
    pages.forEach((p, pi) => {
      const L = p.lines; if (!L.length) return;
      const main = L.filter(isBody), left = {};
      const count = new Map(); main.forEach(l => { const k = Math.round(l.x); count.set(k, (count.get(k) || 0) + 1); });
      const starts = []; [...count].sort((a, b) => b[1] - a[1]).forEach(([x, n]) => { if (n >= Math.max(2, main.length * .12) && starts.every(s => Math.abs(s - x) > body * 9)) starts.push(x); }); starts.sort((a, b) => a - b);
      const col = l => { let c = 0; starts.forEach((s, i) => { if (l.x > s - body) c = i; }); return c; };                                    // columns are told apart by where their lines start
      for (const l of main) { const c = col(l); (left[c] = left[c] || { x: [], r: [], d: [] }).x.push(l.x); left[c].r.push(l.r); }
      const most = a => { const m = new Map(); a.forEach(v => { const k = Math.round(v); m.set(k, (m.get(k) || 0) + 1); }); return [...m].sort((x, y) => y[1] - x[1] || x[0] - y[0])[0][0]; };
      const steps = main.slice(1).map((l, i) => main[i].y - l.y).filter(d => d > body * .8 && d < body * 3), lead = steps.length ? median(steps) : body * 1.3;
      for (const c in left) { left[c].x0 = most(left[c].x); left[c].r0 = Math.max(...left[c].r); }
      if (marks && marks.has(pi)) open(marks.get(pi));
      if (!ch) open('');
      let prev = null, drop = '', seenMain = false;
      L.forEach((l, i) => {
        const nx = L[i + 1];
        if (l.t.length <= 2 && l.h > body * 1.7 && nx && !/\d/.test(l.t) && nx.y > l.y - body * .3) { drop = l.t; close(); prev = null; return; }      // large first letter
        const c = left[col(l)], centred = c && l.x > c.x0 + body * 1.5 && Math.abs((l.x - c.x0) - (c.r0 - l.r)) < body * 1.5;
        const alone = (!prev || prev.y - l.y > lead * 1.35 || prev.y < l.y) && (!nx || l.y - nx.y > lead * 1.35);
        const head = l.t.length < 90 && !/[,;]$/.test(l.t) && (l.h > body * 1.15 || (alone && HEAD.test(l.t) && (centred || !c || l.t.length > 3)));
        if (head) {
          const was = ch.p.length ? null : ch.head; close();
          if (was && prev && prev.head) { ch.head = was + ' ' + l.t; if (!ch.fixed) ch.title = ch.head; }                                    // a heading over two lines
          else if (marks && ch.p.length === 0 && !ch.head) { ch.head = l.t; ch.fixed = !!ch.title; if (!ch.title) ch.title = l.t; }
          else if (marks) ch.p.push(`<h3>${esc(l.t)}</h3>`);
          else { open(l.t); ch.head = l.t; }
          prev = { ...l, head: true }; return;
        }
        if (l.h < body * .93 && seenMain && l.y < p.h * .45 && !L.slice(i).some(isBody)) {                                                    // footnotes under the text
          const n = ch.notes; if (!n.length || /^[\d*†]/.test(l.t)) n.push(l.t); else n[n.length - 1] = glue(n[n.length - 1], l.t); return;
        }
        if (isBody(l)) seenMain = true;
        const x0 = c ? c.x0 : l.x, r0 = c ? c.r0 : l.r, wrap = para && /[\p{L}\u00ad][-\u2010]$|\u00ad$/u.test(para.t);
        const indent = l.x - x0 > body * .7 && l.x - x0 < body * 6, jump = prev && !prev.head && prev.y - l.y > lead * 1.45;
        const newPage = !prev || prev.y < l.y;
        const shortBefore = by !== 'indent' && (by !== 'gap' || newPage) && para && para.r < para.r0 - body * 2.2 && /[.!?…:»«“”"’']$/.test(para.t);
        const verse = para && para.indent && indent && Math.abs(l.x - para.x) < 1.5;                                                         // a whole indented block stays one block
        if (!para || (!wrap && ((indent && !verse) || (jump && !/^\p{Ll}/u.test(l.t)) || shortBefore))) { close(); if (words > (ch.title || ch.head ? 15000 : 5000)) open(''); para = { t: drop + l.t, indent }; drop = ''; }
        else para.t = glue(para.t, l.t);
        para.x = l.x; para.r = l.r; para.r0 = r0; prev = l;
      });
    });
    close();
    return chapters.filter(c => c.p.length || c.notes.length).map(c => ({
      title: c.title, html: (c.head || c.title ? `<h2>${esc(c.head || c.title)}</h2>` : '') + c.p.join('') + (c.notes.length ? '<h3>Fußnoten</h3>' + c.notes.map(n => `<p>${esc(n)}</p>`).join('') : '')
    }));
  }

  let lib = null;
  async function openPdf(buf, name, tell) {
    try { lib = lib || await import(new URL('vendor/pdfjs/pdf.min.js', document.baseURI).href); } catch { lib = null; throw err('Der PDF-Teil lässt sich nicht laden. Prüf die Verbindung und versuch es noch einmal.'); }
    lib.GlobalWorkerOptions.workerSrc = new URL('vendor/pdfjs/pdf.worker.min.js', document.baseURI).href;
    const task = lib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, disableFontFace: true, verbosity: 0 });
    let doc; try { doc = await task.promise; }
    catch (e) { throw e && e.name === 'PasswordException' ? err('Dieses PDF ist mit einem Passwort geschützt und lässt sich hier nicht öffnen.') : err('Dieses PDF ist beschädigt und lässt sich nicht öffnen.'); }
    try {
      const pages = []; let letters = 0;
      for (let i = 1; i <= doc.numPages; i++) {
        const p = await doc.getPage(i), c = await p.getTextContent(), v = p.view, lines = linesOf(c.items);
        lines.forEach(l => { l.y -= v[1]; letters += l.t.length; }); pages.push({ lines, h: v[3] - v[1] }); p.cleanup();
        if (tell && i % 20 === 0) tell(Math.round(i / doc.numPages * 100));
      }
      if (letters < doc.numPages * 60) throw err('Dieses PDF besteht aus Bildern der Seiten, nicht aus Text. Damit kann Nebenbei nichts anfangen. Vielleicht gibt es das Buch als EPUB.');
      let marks = null; const toc = await doc.getOutline().catch(() => null);
      if (toc && toc.length) {
        marks = new Map(); const list = toc.length > 1 ? toc : toc[0].items || [];
        for (const e of list) { try { const d = typeof e.dest === 'string' ? await doc.getDestination(e.dest) : e.dest, n = d && await doc.getPageIndex(d[0]); if (n != null && !marks.has(n) && e.title.trim()) marks.set(n, e.title.replace(/\s+/g, ' ').trim()); } catch { /* a broken entry */ } }
        if (marks.size < 2) marks = null;
      }
      const info = (await doc.getMetadata().catch(() => ({}))).info || {}, ok = s => typeof s === 'string' && s.trim().length > 1 && !/\.(docx?|indd|qxd|pdf|tex)$|^(microsoft word|untitled|unbenannt)/i.test(s.trim());
      return { title: ok(info.Title) ? info.Title.trim() : name, author: ok(info.Author) ? info.Author.trim() : '', lang: '', chapters: rebuild(pages, marks), images: {} };
    } finally { task.destroy(); }
  }
  root.NB = Object.assign(root.NB || {}, { openPdf });
})(self);
