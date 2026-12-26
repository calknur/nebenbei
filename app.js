/* Nebenbei – the app: shelf, reading page, word card, practice, settings. */
(async function () {
  'use strict';
  const GIVE = '';                          // donation page, https://… – as long as it is empty, the app never mentions donations
  const $ = id => document.getElementById(id), html = document.documentElement;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
  const EAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h4l5 4v-13l-5 4zM16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11"/></svg>';

  /* Chrome and Edge offer to install the app; the button only shows where that works */
  let offer = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; $('install').hidden = false; });

  /* ---------- what is remembered on this device ---------- */
  const S = Object.assign({ level: 1, pace: 14, ask: false, mode: 'choose', size: 19, theme: 'auto', voice: 'fable', words: {}, off: [], notes: [] }, (() => { try { return JSON.parse(localStorage.getItem('nebenbei')) || {}; } catch { return {}; } })());
  const save = () => { try { localStorage.setItem('nebenbei', JSON.stringify(S)); } catch { /* private window */ } };
  const mem = new Map();
  const db = await new Promise(r => { try { const q = indexedDB.open('nebenbei', 1); q.onupgradeneeded = () => q.result.createObjectStore('books', { keyPath: 'id' }); q.onsuccess = () => r(q.result); q.onerror = q.onblocked = () => r(null); } catch { r(null); } });
  const tx = (m, f) => new Promise((r, j) => { const q = f(db.transaction('books', m).objectStore('books')); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error); });
  const books = {
    all: async () => { try { if (db) return await tx('readonly', s => s.getAll()); } catch { } return [...mem.values()]; },
    get: async id => { try { if (db) return await tx('readonly', s => s.get(id)) || mem.get(id); } catch { } return mem.get(id); },
    put: async b => { mem.set(b.id, b); try { if (db) { await tx('readwrite', s => s.put(b)); return true; } } catch { } return false; },   // false: only kept until the page is closed
    del: async id => { mem.delete(id); try { if (db) await tx('readwrite', s => s.delete(id)); } catch { } }
  };

  function theme() {
    const dark = S.theme === 'auto' ? (html.dataset.theme ? html.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches) : S.theme === 'dark';
    html.dataset.mode = dark ? 'dark' : S.theme === 'sepia' ? 'sepia' : 'light'; html.style.setProperty('--read', S.size + 'px');
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(html).getPropertyValue($('read').hidden ? '--gelb' : '--paper').trim();   // the phone's own bar matches the page
  }
  theme(); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);
  new MutationObserver(theme).observe(html, { attributes: true, attributeFilter: ['data-theme'] });

  let data; try { data = await (await fetch('words.de-en.json')).json(); } catch { $('msg').textContent = 'Nebenbei konnte nicht ganz geladen werden. Prüf deine Verbindung und lade die Seite neu.'; $('msg').hidden = false; return; }
  const W = NB.Weaver(data), words = W.words;
  const key = id => words[id][0] + '|' + words[id][2], ids = new Map(words.map((w, i) => [w[0] + '|' + w[2], i]));
  const sameEn = new Map(); words.forEach((w, i) => { const k = w[1].toLowerCase(); (sameEn.get(k) || sameEn.set(k, []).get(k)).push(i); });
  const formsOf = id => Object.keys(data.forms).filter(f => data.forms[f].some(x => x[0] === id));

  /* ---------- small helpers ---------- */
  let toastT; const toast = (m, undo) => {                 // with undo: a button that takes the last step back
    const t = $('toast'); t.textContent = ''; t.append(el('span', '', m)); t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, undo ? 8000 : 3200);
    if (undo) { const b = el('button', '', 'Rückgängig'); b.onclick = () => { t.hidden = true; undo(); }; t.append(b); }
  };
  /* Every word is recorded, so it sounds the same on every device. The device's own voice is only the way out if a recording is missing. */
  const player = new Audio(), packs = new Map(); let sounds = null;
  fetch('voice/index.json').then(r => r.ok ? r.json() : null).then(v => { sounds = v; }).catch(() => { });
  const soundKey = (en, de) => { const k = en.toLowerCase(); return k === 'read' && de && !/^(les|lies)/i.test(de) ? 'read|p' : k === 'lives' && /^Leben/.test(de || '') ? 'lives|n' : k; };
  function deviceVoice(t) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'en-GB'; const v = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-') === 'en-GB'); if (v) u.voice = v; u.rate = .9; speechSynthesis.speak(u); } catch { } }
  async function speak(en, de) {
    const k = soundKey(en, de), n = sounds && sounds.words[k], f = `voice/${S.voice}/${n}.json`;
    if (n == null) return deviceVoice(en);
    try {
      if (!packs.has(f)) packs.set(f, fetch(f).then(r => { if (!r.ok) throw 0; return r.json(); }));
      player.src = 'data:audio/mpeg;base64,' + (await packs.get(f))[k]; await player.play();
    } catch { packs.delete(f); deviceVoice(en); }
  }
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const nDe = s => s.trim().toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/^(der|die|das|ein|eine) /, '');
  const nEn = s => s.trim().toLowerCase().replace(/^(the|a|an|to) /, '').replace(/our/g, 'or').replace(/grey/g, 'gray').replace(/tre\b/g, 'ter').replace(/ise/g, 'ize').replace(/ll/g, 'l').replace(/-/g, ' ');
  const okDe = (id, de, s) => [de, ...sameEn.get(words[id][1].toLowerCase()).flatMap(i => [words[i][0], ...formsOf(i)])].some(x => nDe(x) === nDe(s));
  const okEn = (id, en, s) => [en, words[id][1]].some(x => nEn(x) === nEn(s));
  function others(id, side) {               // three wrong answers of the same kind
    const w = words[id], pool = words.map((x, i) => i).filter(i => i !== id && words[i][2] === w[2] && Math.abs(words[i][4] - w[4]) < 2 && words[i][1] !== w[1] && words[i][0].toLowerCase() !== w[0].toLowerCase());
    return shuffle(pool).slice(0, 3).map(i => words[i][side]);
  }
  const rec = id => S.words[key(id)] || (S.words[key(id)] = { m: 0, g: 0, b: 0 });

  /* ---------- paragraphs ---------- */
  const BLOCK = 'P,H1,H2,H3,H4,H5,H6,LI,BLOCKQUOTE,DIV,SECTION,ARTICLE,TD,TH,FIGCAPTION,DT,DD,UL,OL,TABLE,FIGURE';
  const paras = root => [...root.querySelectorAll('p,li,blockquote,div,section,article,td,th,figcaption,dt,dd')].filter(b => !b.querySelector(BLOCK) && b.textContent.trim());
  function textOf(b) {
    const w = document.createTreeWalker(b, 5), parts = []; let t = '', n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) { parts.push([n, t.length]); t += n.data; } else if (n.localName === 'br') t += '\n'; }
    return { t, parts };
  }
  const dom = h => { const d = document.implementation.createHTMLDocument('').createElement('div'); d.innerHTML = h; return d; };

  /* ---------- the reading plan of a book ---------- */
  const sig = b => [data.v, words.length, S.level, S.pace, S.off.join(), b.base.length].join('/');
  async function plan(b, tell) {
    if (b.sig === sig(b)) return;
    if (b.intro && b.names) {               // new settings or a new word file: what the reader has met so far stays English
      const [c, p] = b.pos, met = Object.keys(b.intro).filter(i => { const n = b.intro[i]; return n[0] < c || (n[0] === c && n[1] <= p); }).map(i => b.names[i]);
      b.base = [...new Set([...b.base, ...met])].filter(k => ids.has(k));
    }
    const scans = []; let tok = 0, hit = 0;
    for (const c of b.chapters) {
      if (tell) tell(Math.round(scans.length / b.chapters.length * 100));
      const s = paras(dom(c.html)).map(p => W.scan(textOf(p).t)); scans.push(s);
      c.n = 0; for (const p of s) { c.n += p.count; hit += p.length; } tok += c.n;
      await new Promise(r => setTimeout(r));
    }
    if (tok > 400 && hit / tok < .05) throw Object.assign(new Error('Dieses Buch scheint nicht auf Deutsch zu sein. Nebenbei mischt bisher nur Englisch in deutsche Bücher.'), { friendly: true });
    b.intro = NB.plan(scans, { known: new Set(b.base.map(k => ids.get(k))), off: new Set(S.off.map(k => ids.get(k))), level: S.level, pace: S.pace, words });
    b.names = Object.fromEntries(Object.keys(b.intro).map(i => [i, key(i)]));
    b.sig = sig(b);
  }
  async function add(raw, tell) {
    const b = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), pos: [0, 0], done: {}, no: [], base: Object.keys(S.words).filter(k => ids.has(k)), ...raw };
    if (!b.chapters.length) throw Object.assign(new Error('In dieser Datei steht kein Text.'), { friendly: true });
    await plan(b, tell); b.pos[0] = Math.max(0, b.chapters.findIndex(c => c.n > 150));   // skip cover and title page
    if (!await books.put(b)) b.lost = 1; else if (!b.sample) try { navigator.storage.persist().catch(() => { }); } catch { }   // ask the browser not to clear the shelf
    return b;
  }

  /* ---------- home ---------- */
  const share = b => { let a = 0, t = 0; b.chapters.forEach((c, i) => { t += c.n || 1; if (i < b.pos[0]) a += c.n || 1; }); if (b.end) return 100; return Math.min(99, Math.round((a + (b.frac || 0) * (b.chapters[b.pos[0]]?.n || 0)) / t * 100)); };
  const goOn = b => { $('go').hidden = false; $('go').lastElementChild.textContent = b.title; $('go').onclick = () => open(b.id); };
  async function home() {
    store(); document.title = 'Nebenbei'; $('read').hidden = true; $('home').hidden = false; theme(); hideCard(); closeDlg(); if (B && !B.end) goOn(B);
    const list = (await books.all()).sort((a, b) => (b.at || 0) - (a.at || 0)); $('shelf').hidden = !list.length; $('books').textContent = '';
    const last = list.find(b => !b.end); if (last) goOn(last); else $('go').hidden = true; $('pick').classList.toggle('main', !last); $('say').hidden = !!list.length; $('sample').hidden = list.some(b => b.sample);
    list.forEach(b => {
      const li = el('li'), c = el('button', 'cover k' + ([...b.title].reduce((n, x) => n + x.charCodeAt(0), 0) % 3)), p = share(b);
      c.append(el('i', '', b.author), el('b', '', b.title), el('u', '', p ? p + ' % gelesen' : 'Noch nicht begonnen'), el('s')); c.style.setProperty('--p', p + '%');
      c.onclick = () => open(b.id);
      const d = el('button', 'link', 'Entfernen'); d.setAttribute('aria-describedby', c.id = 'b' + b.id); d.onclick = async () => { if (d.dataset.sure) { await books.del(b.id); home(); } else { d.dataset.sure = 1; d.textContent = 'Wirklich entfernen?'; setTimeout(() => { delete d.dataset.sure; d.textContent = 'Entfernen'; }, 4000); } };
      li.append(c, d); $('books').append(li);
    });
    mine(false);
  }
  function mine(full) {
    const met = Object.entries(S.words).filter(([k, v]) => v.m && ids.has(k)).sort((a, b) => b[1].m - a[1].m), off = S.off.filter(k => ids.has(k));
    $('mine').hidden = !(met.length || off.length || S.notes.length);
    $('mineh').textContent = met.length ? `Deine ${met.length} Wörter` : 'Deine Wörter';
    $('notes').hidden = !S.notes.length; $('notesay').textContent = S.notes.length === 1 ? 'Du hast ein Wort notiert, das nicht gepasst hat.' : `Du hast ${S.notes.length} Wörter notiert, die nicht gepasst haben.`;
    $('words').textContent = '';
    off.forEach(k => { const li = el('li'), b = el('button', '', 'Wieder auf Englisch'); b.onclick = () => { S.off = S.off.filter(x => x !== k); save(); mine(full); }; li.append(el('span', '', words[ids.get(k)][0]), b); $('words').append(li); });
    (full ? met : met.slice(0, 24)).forEach(([k]) => { const w = words[ids.get(k)], li = el('li'), b = el('button', 'w', w[1]); b.lang = 'en-GB'; b.title = 'Anhören'; b.onclick = () => speak(w[1], w[0]); li.append(b, el('span', '', w[0])); $('words').append(li); });
    const known = met.filter(([, v]) => v.g > v.b).length; $('known').hidden = !known; $('known').textContent = known === 1 ? 'Eines davon hast du beim Üben schon gewusst.' : `${known} davon hast du beim Üben schon gewusst.`;
    $('more').hidden = full || met.length <= 24;
    $('give').hidden = !(GIVE && met.length);   // asked only once a chapter has been read, and never on the reading page
  }
  $('more').onclick = () => mine(true);
  if (GIVE) { document.querySelectorAll('[data-give]').forEach(a => { a.href = GIVE; a.target = '_blank'; a.rel = 'noopener noreferrer'; }); $('giveto').textContent = `Öffnet ${new URL(GIVE).hostname}.`; $('givefoot').hidden = false; }
  const noteText = () => S.notes.map(n => `${n.de} → ${n.en}\n   ${n.s}`).join('\n');
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText(noteText()); toast('Liste kopiert.'); } catch { const b = $('copybox'); b.hidden = false; b.value = noteText(); b.focus(); b.select(); } };
  $('clear').onclick = () => { const old = S.notes; S.notes = []; save(); mine(false); toast('Liste geleert.', () => { S.notes = [...old, ...S.notes]; save(); mine(false); }); };
  const say = m => { $('msg').textContent = m || ''; $('msg').hidden = !m; };
  async function take(get, btn) {
    const old = btn.textContent; say(''); btn.textContent = 'Wird vorbereitet …';
    try { const b = await add(await get(n => btn.textContent = `Wird gelesen … ${n} %`), n => btn.textContent = `Wird vorbereitet … ${n} %`); await open(b.id); if (b.lost) toast('Dein Browser konnte das Buch nicht speichern. Es bleibt nur da, bis du die Seite schließt.'); } catch (e) { console.error(e); say(e.friendly ? e.message : 'Die Datei lässt sich nicht öffnen. Versuch es mit einem EPUB oder PDF ohne Kopierschutz oder einer TXT-Datei.'); }
    btn.textContent = old;
  }
  $('file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) take(tell => NB.openBook(f, tell), $('pick')); };
  addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) take(tell => NB.openBook(f, tell), $('pick')); });
  /* pasted text: the first line gives the title */
  let draft = '';
  const nameOf = t => { const l = t.trim().split('\n')[0].replace(/\s+/g, ' ').trim(), w = l.split(' '); return l.length <= 70 ? l.replace(/[.:]$/, '') : w.slice(0, 7).join(' ') + ' …'; };
  $('paste').onclick = () => {
    const d = dlg('Text einfügen'), f = el('form', 'paste'), a = el('textarea'), b = el('button', 'btn main', 'Lesen'), m = el('p', 'hint', 'Zum Beispiel ein Artikel oder ein Kapitel auf Deutsch. Der Text bleibt auf diesem Gerät.');
    a.id = 'pasted'; a.setAttribute('aria-label', 'Dein Text'); a.placeholder = 'Text hier einfügen'; a.value = draft; a.lang = 'de'; b.disabled = !draft.trim();
    a.oninput = () => { draft = a.value; b.disabled = !draft.trim(); };
    f.onsubmit = async e => { e.preventDefault(); const t = draft; if (!t.trim()) return; b.disabled = true; closeDlg(); await take(async () => NB.fromText(t, nameOf(t)), $('paste')); if ($('msg').hidden) draft = ''; };
    f.append(m, a, b); d.append(f); a.focus();
  };
  $('sample').onclick = async () => { const b = (await books.all()).find(b => b.sample); b ? open(b.id) : take(async () => Object.assign(await (await fetch('samples/verwandlung.json')).json(), { images: {}, sample: true }), $('sample')); };

  /* ---------- reading ---------- */
  let B = null, items = [], blocks = [], urls = [];
  async function open(id) {
    B = await books.get(id); if (!B) return home();
    try { await plan(B); } catch (e) { say(e.message); return; }
    B.at = Date.now(); await books.put(B);
    $('home').hidden = true; $('read').hidden = false; $('books').textContent = ''; theme(); document.title = B.title;
    if (location.hash !== '#lesen') { try { history.pushState(null, '', '#lesen'); } catch { location.hash = 'lesen'; } }
    show(...B.pos);
  }
  addEventListener('popstate', () => { if (location.hash !== '#lesen' && !$('read').hidden) home(); });
  $('back').onclick = () => { try { if (location.hash === '#lesen') history.replaceState(null, '', location.pathname + location.search); } catch { } home(); };

  const mark = (node, a, b, make) => { const rest = node.splitText(a); rest.splitText(b - a); rest.replaceWith(make(rest.data)); };
  function span(h, isNew) {
    const s = el('span', 'en'); s.lang = 'en-GB'; s.tabIndex = 0; s.setAttribute('role', 'button'); s.dataset.id = h.id; s.dataset.de = h.de; s.dataset.en = h.en;
    if (isNew) {
      s.setAttribute('aria-label', `${h.en}, ${h.de}`); const r = el('ruby', '', h.en), t = el('rt', '', h.de); t.lang = 'de'; r.append(t); s.append(r); } else s.textContent = h.en;
    return s;
  }
  /* The place in the book: paragraph, and how far into it (0 to 1). Paragraphs can be several screens long on a phone. */
  const LINE = 70, place = () => {
    let i = blocks.findIndex(b => b.getBoundingClientRect().bottom > LINE + 10); if (i < 0) i = Math.max(0, blocks.length - 1);
    const q = blocks[i]?.getBoundingClientRect(); return [i, q && q.height ? Math.min(1, Math.max(0, (LINE - q.top) / q.height)) : 0];
  };
  const goTo = (i, f) => { const q = (i || f) && blocks[i]?.getBoundingClientRect(); scrollTo(0, q ? q.top + scrollY - LINE + (f || 0) * q.height : 0); };
  /* The sentence around a word. Too long: cut between two words, with dots. */
  function around(t, h) {
    let a = h.a, b = h.b; const starts = () => a === 0 || /[.!?…»“]\s$/.test(t.slice(Math.max(0, a - 2), a)) || t[a - 1] === '\n', ends = () => b >= t.length || /[.!?…\n]/.test(t[b]);
    while (!starts() && h.a - a < 170) a--; while (!ends() && b - h.b < 130) b++;
    let l = t.slice(a, h.a), r = t.slice(h.b, b + 1);
    if (!starts()) l = '… ' + l.replace(/^\S*(\s+|$)/, '').replace(/^[^\p{L}\p{N}»„]+/u, ''); if (!ends()) r = r.replace(/(^|\s+)\S*$/, '').replace(/[\s,;:–-]+$/, '') + ' …';
    return [l, r];
  }
  function show(ci, at, into) {
    const c = B.chapters[ci]; hideCard(); urls.forEach(URL.revokeObjectURL); urls = []; items = [];
    const page = $('page'); page.innerHTML = c.html;
    page.querySelectorAll('img').forEach(i => { const b = B.images && B.images[i.dataset.k]; if (b) { const u = URL.createObjectURL(b); urls.push(u); i.src = u; } else i.remove(); });
    blocks = paras(page);
    blocks.forEach((p, pi) => {
      const { t, parts } = textOf(p), news = new Set(), use = [];
      for (const h of W.scan(t)) {
        const n = B.intro[h.id]; if (!n || n[0] > ci || (n[0] === ci && n[1] > pi) || B.no.includes(`${ci}:${pi}:${h.n}`)) continue;
        h.fresh = n[2] === 1 && n[0] === ci && n[1] === pi && !news.has(h.id); if (h.fresh) news.add(h.id);
        h.born = n[2] === 1 && n[0] === ci; h.at = `${ci}:${pi}:${h.n}`; use.push(h);
        h.s = around(t, h); items.push(h);
      }
      for (let k = use.length - 1; k >= 0; k--) { const h = use[k], q = parts.filter(x => x[1] <= h.a).pop(); if (q && h.b <= q[1] + q[0].data.length) mark(q[0], h.a - q[1], h.b - q[1], () => { const s = span(h, h.fresh); s.h = h; return s; }); }
    });
    $('where').textContent = c.title ? (B.chapters.length > 1 && /^([IVXLC]+|\d+)\.?$/.test(c.title) ? `${B.title}, ${c.title}` : c.title) : B.chapters.length > 1 ? `${B.title}, Abschnitt ${ci + 1}` : B.title;
    $('prev').disabled = !ci; $('next').textContent = ci + 1 < B.chapters.length ? 'Weiter' : 'Buch beenden';
    const n = train(true); $('train').hidden = !n; $('train').textContent = n === 1 ? 'Ein Wort üben' : n + ' Wörter üben';
    B.pos = [ci, at || 0, into || 0]; far();
    goTo(at, into); if (document.fonts) document.fonts.ready.then(() => { if (!$('read').hidden) goTo(B.pos[1], B.pos[2]); });
  }
  const keep = () => { const [i, f] = place(); B.pos = [B.pos[0], i, f]; B.frac = blocks.length ? (i + f) / blocks.length : 0; far(); };
  const far = () => html.style.setProperty('--far', share(B) / 100);   // the thin line under the bar
  const store = () => { clearTimeout(scT); if (!$('read').hidden && B) books.put(B); };
  let scT, wide = html.clientWidth; addEventListener('scroll', () => {
    if ($('read').hidden || !B || html.clientWidth !== wide) return; clearTimeout(scT); keep();
    scT = setTimeout(store, 400);
  }, { passive: true });
  addEventListener('resize', () => { if (html.clientWidth === wide) return; wide = html.clientWidth; if (!$('read').hidden && B) goTo(B.pos[1], B.pos[2]); });   // turning the phone keeps the place
  document.addEventListener('visibilitychange', () => { if (document.hidden) store(); });                    // a phone may end the app any time after this
  function finish(ci) {                     // words of a chapter count as met once it has been read
    if (B.done[ci]) return; B.done[ci] = 1;
    const n = new Map(); items.forEach(h => n.set(h.id, (n.get(h.id) || 0) + 1)); n.forEach((c, id) => rec(id).m += c); save();
  }
  $('next').onclick = async () => { const ci = B.pos[0]; finish(ci); if (ci + 1 < B.chapters.length) { B.frac = 0; show(ci + 1); books.put(B); } else { B.end = 1; await books.put(B); toast('Zu Ende gelesen.'); $('back').click(); } };
  $('prev').onclick = () => { B.frac = 0; show(B.pos[0] - 1); books.put(B); };

  /* settings change: words already met stay, the rest of the book is planned again */
  async function replan() {
    save(); if (!B || $('read').hidden) return;
    keep(); const at = B.pos; await plan(B); await books.put(B); show(...at);
  }

  /* ---------- word card ---------- */
  let on = null;
  /* Android's back key closes the open card or dialog first (CloseWatcher, Chrome). Elsewhere it goes to the shelf as before. */
  let watcher = null; const unwatch = () => { const w = watcher; watcher = null; if (w) w.destroy(); };
  function watch() { if (watcher || !window.CloseWatcher) return; try { const w = watcher = new CloseWatcher(); w.onclose = () => { if (watcher !== w) return; watcher = null; $('dlg').hidden ? hideCard() : closeDlg(); }; } catch { } }
  /* The keyboard covers the bottom of the screen: sheets move above it. Chrome shrinks the page by itself (viewport meta), Safari doesn't. */
  const vv = window.visualViewport; let high = vv ? vv.height : 0;
  function keyboard() {
    const up = vv.scale < 1.05 && innerHeight - vv.height > 80, set = (n, v) => html.style.setProperty(n, v);
    set('--kb', up ? Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) + 'px' : '0px'); set('--vh', up ? Math.round(vv.height) + 'px' : '100dvh');
    if (Math.abs(vv.height - high) < 2) return; high = vv.height;
    const f = document.activeElement, d = f && f.closest('.sheet'); if (!d || !f.matches('input')) return;
    d.scrollTop = d.scrollHeight; inView();
  }
  if (vv) { vv.addEventListener('resize', keyboard); vv.addEventListener('scroll', keyboard); }
  function hideCard() { if (on && $('card').contains(document.activeElement)) on.focus({ preventScroll: true }); $('card').hidden = true; if ($('dlg').hidden) unwatch(); if (on) on.classList.remove('on'); on = null; }
  function head(box, h, close) {
    const r = el('div', 'head'), l = el('div'), w = el('span', 'word', h.en); w.lang = 'en-GB'; l.append(w);
    { const b = el('button', 'say2'); b.innerHTML = EAR; b.setAttribute('aria-label', 'Anhören'); b.onclick = () => speak(h.en, h.de); l.append(' ', b); }
    const x = el('button', 'x'); x.innerHTML = X; x.setAttribute('aria-label', 'Schließen'); x.onclick = close; r.append(l, x); box.append(r);
  }
  function choices(box, right, wrong, done) {
    const o = el('div', 'opts'); shuffle([right, ...wrong]).forEach(t => { const b = el('button', 'btn', t); b.onclick = () => { [...o.children].forEach(x => { x.disabled = true; if (x.textContent === right) x.classList.add('ok'); }); if (t !== right) b.classList.add('no'); done(t === right); }; o.append(b); }); box.append(o);
  }
  function typing(box, label, lang, test, done) {
    const f = el('form', 'typ'), i = el('input'), b = el('button', 'btn main', 'Prüfen'); i.setAttribute('aria-label', label); i.placeholder = label; i.lang = lang; i.autocomplete = 'off'; i.autocapitalize = 'off'; i.spellcheck = false; i.setAttribute('autocorrect', 'off');
    f.append(i, b); f.onsubmit = e => { e.preventDefault(); if (!i.value.trim() || i.disabled) return; i.disabled = b.disabled = true; done(test(i.value)); }; box.append(f); return i;
  }
  function meaning(box, h, live) {
    const w = words[h.id], m = el('p', 'mean', h.de); if (w[0] !== h.de) { m.append(' ', el('small', '', '(' + w[0] + ')')); } box.append(m); if (!live) return;
    const r = el('div', 'row'), a = el('button', 'link', 'Auf Deutsch lassen'), b = el('button', 'link', 'Passt hier nicht');
    a.onclick = async () => {
      const old = [B, B.intro, B.names, B.sig, B.base], k = key(h.id); S.off.push(k); hideCard(); await replan();
      toast(`»${w[0]}« bleibt ab jetzt deutsch.`, async () => { S.off = S.off.filter(x => x !== k); if (B === old[0]) [, B.intro, B.names, B.sig, B.base] = old; $('read').hidden ? (save(), mine(false)) : await replan(); });
    };
    b.onclick = () => {
      const n = { de: h.de, en: h.en, s: (h.s[0] + h.de + h.s[1]).trim() }, book = B; S.notes.push(n); save(); B.no.push(h.at); books.put(B); on.replaceWith(h.de); on = null; hideCard();
      toast('Danke, notiert. Die Liste steht unter »Deine Wörter«.', () => { S.notes = S.notes.filter(x => x !== n); save(); book.no = book.no.filter(x => x !== h.at); books.put(book); if ($('read').hidden) mine(false); else if (B === book) { keep(); show(...B.pos); } });
    };
    r.append(a, b); box.append(r);
  }
  function inView() {                       // the tapped word stays above the card
    if (!on || $('card').hidden) return; const r = on.getBoundingClientRect(), top = $('card').getBoundingClientRect().top;
    const by = Math.min(r.bottom - top + 60, r.top - LINE);
    if (r.bottom > top - 12 && by > 0) scrollBy({ top: by, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  }
  function card(s, keys) {                  // keys: opened from the keyboard, which then goes on inside the card
    const h = s.h; hideCard(); on = s; s.classList.add('on'); const box = $('card'), live = !$('read').hidden; box.textContent = ''; box.hidden = false;
    head(box, h, hideCard);
    if (live && S.ask && !s.told && !h.fresh) {   // a fresh word has its meaning written above it, nothing to ask
      const done = ok => { s.told = 1; const r = rec(h.id); ok ? r.g++ : r.b++; save(); const v = el('p', 'verdict ' + (ok ? 'ok' : 'no'), ok ? 'Richtig.' : 'Nicht ganz.'); box.append(v); meaning(box, h, true); inView(); };
      if (S.mode === 'choose') choices(box, words[h.id][0], others(h.id, 0), done); else typing(box, 'Was heißt das auf Deutsch?', 'de', v => okDe(h.id, h.de, v), done).focus();
    } else meaning(box, h, live);
    inView(); watch(); if (keys && !box.contains(document.activeElement)) box.querySelector('.opts .btn,.say2').focus({ preventScroll: true });
  }
  document.addEventListener('click', e => { const s = e.target.closest('.en'); if (s) return s === on ? hideCard() : card(s); if (!$('card').hidden && !$('card').contains(e.target) && e.target.isConnected) hideCard(); });
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('en')) { e.preventDefault(); card(e.target, true); } if (e.key === 'Escape') { $('dlg').hidden ? hideCard() : closeDlg(); } });

  /* ---------- dialogs ---------- */
  let back = null;
  function dlg(title) {
    hideCard(); $('toast').hidden = true; const d = $('dlg'); if (d.hidden) back = document.activeElement; d.textContent = ''; const h = el('div', 'head'), x = el('button', 'x'); x.innerHTML = X; x.setAttribute('aria-label', 'Schließen'); x.onclick = closeDlg; h.append(el('h2', '', title), x); d.append(h);
    d.setAttribute('aria-label', title); d.hidden = $('veil').hidden = false; $('home').inert = $('read').inert = true; d.scrollTop = 0; x.focus({ preventScroll: true }); watch(); return d;
  }
  function closeDlg() { $('dlg').hidden = $('veil').hidden = true; $('home').inert = $('read').inert = false; unwatch(); if (back && back.isConnected) back.focus({ preventScroll: true }); back = null; }
  $('veil').onclick = closeDlg;
  $('toc').onclick = () => { const d = dlg(B.title), l = el('div', 'list'); B.chapters.forEach((c, i) => { const b = el('button', '', c.title || `Abschnitt ${i + 1}`); if (i === B.pos[0]) b.setAttribute('aria-current', 'true'); b.onclick = () => { closeDlg(); B.frac = 0; show(i); books.put(B); }; l.append(b); }); d.append(l); l.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' }); };

  function seg(d, title, opts, get, set, hint) {
    const f = el('fieldset'), s = el('div', 'seg'); f.append(el('legend', '', title), s);
    opts.forEach(([v, t]) => { const b = el('button', '', t); b.setAttribute('aria-pressed', get() === v); b.onclick = async () => { [...s.children].forEach(x => x.setAttribute('aria-pressed', x === b)); await set(v); }; s.append(b); });
    if (hint) f.append(el('p', 'hint', hint)); d.append(f);
  }
  $('set').onclick = () => {
    const d = dlg('Einstellungen');
    seg(d, 'Dein Englisch', [[1, 'Anfang'], [2, 'Grundlagen'], [3, 'Gut']], () => S.level, v => { S.level = v; return replan(); }, 'Wörter unter deiner Stufe stehen gleich auf Englisch da.');
    seg(d, 'Neue Wörter', [[7, 'Wenige'], [14, 'Mittel'], [30, 'Viele']], () => S.pace, v => { S.pace = v; return replan(); });
    seg(d, 'Beim Antippen', [[false, 'Bedeutung zeigen'], [true, 'Erst fragen']], () => S.ask, v => { S.ask = v; save(); });
    seg(d, 'Antworten', [['choose', 'Auswählen'], ['type', 'Eintippen']], () => S.mode, v => { S.mode = v; save(); });
    seg(d, 'Stimme', [['fable', 'Mann'], ['emma', 'Frau']], () => S.voice, v => { S.voice = v; save(); speak('language', 'Sprache'); });
    seg(d, 'Schriftgröße', [[17, 'Klein'], [19, 'Mittel'], [22, 'Groß'], [26, 'Sehr groß']], () => S.size, v => { const at = place(); S.size = v; save(); theme(); if (!$('read').hidden) goTo(...at); });
    seg(d, 'Farben', [['auto', 'Auto'], ['light', 'Hell'], ['sepia', 'Sepia'], ['dark', 'Dunkel']], () => S.theme, v => { S.theme = v; save(); theme(); });
  };

  /* ---------- practice: the German sentence is shown, the English word is asked for ---------- */
  function train(count) {
    const seen = new Set(), list = items.filter(h => h.s[0].length + h.s[1].length > 12 && !seen.has(h.id) && seen.add(h.id));
    list.sort((a, b) => (b.born - a.born) || (rec0(a.id) - rec0(b.id)));
    const set = list.slice(0, 8).sort((a, b) => words[a.id][5] - words[b.id][5]); if (count) return set.length;
    let i = 0, good = 0; const missed = [];
    const step = () => {
      const h = set[i], d = dlg(`Wort ${i + 1} von ${set.length}`), q = el('p', 'quote'); q.lang = 'de'; q.append(h.s[0], el('mark', '', h.de), h.s[1]); d.append(q);
      const done = ok => {
        const r = rec(h.id); ok ? (r.g++, good++) : (r.b++, missed.push(h)); save();
        const v = el('p', 'verdict ' + (ok ? 'ok' : 'no'), ok ? 'Richtig: ' : 'Richtig wäre: '), w = el('b', '', h.en); w.lang = 'en-GB'; v.append(w); { const b = el('button', 'say2'); b.innerHTML = EAR; b.setAttribute('aria-label', 'Anhören'); b.onclick = () => speak(h.en, h.de); v.append(' ', b); }
        const n = el('button', 'btn main', i + 1 < set.length ? 'Nächstes Wort' : 'Fertig'); n.style.marginTop = '14px'; v.id = 'verdict'; n.setAttribute('aria-describedby', 'verdict'); n.onclick = () => { if (++i < set.length) return step(); const e = dlg('Geübt'); e.append(el('p', 'mean', missed.length ? `${good} von ${set.length} gewusst.` : 'Alles gewusst!')); if (missed.length) { e.append(el('p', 'hint', 'Die schau dir noch mal an:')); const l = el('ul', 'missed'); missed.forEach(h => { const li = el('li'), b = el('b', '', h.en); b.lang = 'en-GB'; li.append(b, el('span', '', h.de)); l.append(li); }); e.append(l); } const c = el('button', 'btn main', 'Weiterlesen'); c.style.marginTop = '16px'; c.onclick = closeDlg; e.append(c); c.focus(); }; d.append(v, n); n.focus();
      };
      if (S.mode === 'choose') choices(d, h.en.toLowerCase() === words[h.id][1].toLowerCase() ? words[h.id][1] : h.en, others(h.id, 1), done);
      else { typing(d, 'Auf Englisch', 'en', v => okEn(h.id, h.en, v), done).focus(); const t = el('button', 'link', 'Tipp'); t.onclick = () => { t.replaceWith(el('p', 'hint', `Beginnt mit »${h.en.slice(0, 1).toLowerCase()}« und hat ${h.en.replace(/ /g, '').length} Buchstaben.`)); }; d.append(t); }
    };
    step();
  }
  const rec0 = id => { const r = S.words[key(id)]; return r ? r.g - r.b : 0; };
  $('train').onclick = () => train();

  /* ---------- start ---------- */
  { const d = $('demo'), t = d.textContent, hs = W.scan(t); let o = 0; d.textContent = ''; hs.forEach(h => { d.append(t.slice(o, h.a)); const s = span(h, false); s.h = h; d.append(s); o = h.b; }); d.append(t.slice(o)); }
  try { if (location.hash) history.replaceState(null, '', location.pathname + location.search); } catch { }
  await home();
  $('install').firstElementChild.onclick = () => { if (offer) offer.prompt(); offer = null; $('install').hidden = true; };
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
})();
