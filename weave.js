/* Nebenbei – decides which German words in a sentence can safely be shown in English.
   Rule of thumb: when the sentence does not make the meaning clear, the German word stays. */
(function (root) {
  'use strict';
  const set = s => new Set(s.split(' '));
  const WORD = /[A-Za-zÀ-ÖØ-öø-ÿŒœ]+(?:[-’'][A-Za-zÀ-ÖØ-öø-ÿŒœ]+)*/g;
  const PARTICLES = set('ab an auf aus bei da dar ein entgegen empor entlang fehl fest fort frei heim her herab heran herauf heraus herbei herein herum herunter hervor hin hinab hinauf hinaus hinein hinüber hinunter hinzu inne kennen los mit nach nieder statt teil über um unter vor voran voraus vorbei vorüber weg weiter wieder zu zurück zusammen auseinander aneinander');
  const CONJ = set('und oder aber sondern denn');
  const SEIN = set('ist sind war waren bin bist seid sei seien wäre wären warst gewesen sein wurde wurden wird werden würde bleibt blieb blieben scheint schien schienen');
  const REFL = set('mich dich sich uns euch');
  const SG = set('das dem des ein eines einem einen eine einer kein keinem keines im am zum zur vom beim ins ans jeder jede jedes jedem jeden dieses diesem jenes jenem welches welchem manches manchem mein dein sein ihr unser euer meinem deinem seinem ihrem unserem unserm eurem meines deines seines ihres unseres eures aufs durchs fürs ums');
  const PL = set('zwei drei vier fünf sechs sieben acht neun zehn elf zwölf zwanzig dreißig vierzig fünfzig hundert tausend viele vielen vieler alle allen aller einige einigen einiger mehrere mehreren mehrerer wenige wenigen beide beiden beider sämtliche andere anderen');
  const DIE = set('die diese jene meine deine seine ihre unsere eure keine welche manche solche');
  const DER = set('der dieser jener meiner deiner seiner ihrer unserer eurer keiner welcher');
  const DEN = set('den diesen jenen meinen deinen seinen ihren unseren unsern euren keinen welchen');
  const POSS = /^(mein|dein|sein|ihr|unser|eu(e)?r)(e|em|en|er|es)?$/;
  const PREP = set('in an auf mit von zu bei aus nach vor hinter über unter durch für gegen ohne um neben zwischen wie als ins im am zum zur vom beim');
  const POLITE = set('Sie Ihnen Ihr Ihre Ihrem Ihren Ihrer Ihres');
  const NOADJ = set('oder aber wieder hinter unter über neben ihnen allem wenn denn dann sie jeder gegen wegen immer selber daher sondern außer ohne eben aller andere');
  const PRON3 = set('er sie es man wer niemand jemand keiner jeder der');
  const isCap = w => w[0] !== w[0].toLowerCase();
  const adjEnd = w => /..(e|en|er|es|em)$/.test(w);
  const cap = s => s[0].toUpperCase() + s.slice(1);

  function tokenise(text) {
    const t = []; let m; WORD.lastIndex = 0;
    while ((m = WORD.exec(text))) t.push({ w: m[0], a: m.index, b: m.index + m[0].length });
    for (let i = 0; i < t.length; i++) {
      const gap = text.slice(i ? t[i - 1].b : 0, t[i].a);
      t[i].gap = gap;
      t[i].tight = i > 0 && /^\s+$/.test(gap);                    // only white space before it
      t[i].start = i === 0 || /[.!?…:»«„“”"‚‘›‹–—\n]/.test(gap);  // may be the start of a sentence
      t[i].brk = i === 0 || /[^\s]/.test(gap);                     // a clause may end before it
      t[i].num = /\d\s*$/.test(gap);
      t[i].l = t[i].w.toLowerCase();
    }
    return t;
  }

  function Weaver(data) {
    const W = data.words, F = data.forms;
    const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null;
    const isAdjForm = w => { const f = own(F, w); return !!f && f.some(x => W[x[0]][2] === 'a'); };

    function clause(t, i) {               // indexes of the clause around word i
      let a = i, b = i;
      while (a > 0 && !t[a].brk) a--;
      while (b + 1 < t.length && !t[b + 1].brk) b++;
      return [a, b];
    }
    function partEnd(t, i) {              // last word before the clause ends or "und" joins the next one
      let b = i;
      while (b + 1 < t.length && !t[b + 1].brk && !CONJ.has(t[b + 1].l)) b++;
      return b;
    }
    function beforeNoun(t, i) {           // is an adjective at i followed by its noun?
      for (let k = i + 1; k < t.length && k <= i + 3; k++) {
        if (!/^[\s,]+$/.test(t[k].gap)) return false;
        if (isCap(t[k].w)) return !t[k].start && !POLITE.has(t[k].w);
        if (t[k].l === 'und') continue;
        const l = t[k].l;
        if (!adjEnd(l) || SG.has(l) || PL.has(l) || DIE.has(l) || DER.has(l) || DEN.has(l) || POSS.test(l) || NOADJ.has(l)) return false;
      }
      return false;
    }
    function determiner(t, i) {           // walk left over adjectives to the article
      for (let k = i; k > 0 && i - k < 4; k--) {
        if (t[k].num) return { d: '#', at: k };
        if (!/^[\s,]+$/.test(t[k].gap)) return null;
        const p = t[k - 1], l = p.l;
        if (SG.has(l) || PL.has(l) || DIE.has(l) || DER.has(l) || DEN.has(l) || POSS.test(l)) return { d: l, at: k - 1 };
        if (isCap(p.w) || !(adjEnd(l) && l.length > 3)) return PREP.has(l) ? { d: l, at: k - 1, prep: true } : null;
      }
      return null;
    }

    function noun(t, i, e, c) {
      const [g, en, , x, , , flags] = W[e], tk = t[i], prev = t[i - 1], next = t[i + 1];
      const det = determiner(t, i);
      if (prev && tk.tight && isCap(prev.w) && !prev.start) return null;             // "Peter Wolf", "Frau Stein"
      if (prev && tk.tight && /^(Herr|Herrn|Frau|Fräulein|Doktor|Dr)$/.test(prev.w)) return null;
      if (flags.includes('!') && (!det || (det.prep && !/^(am|im|zum|zur|vom|beim|ins|ans)$/.test(det.d)))) return null;
      if (tk.start && !det && own(F, tk.l)) return null;
      const nextName = next && next.tight && isCap(next.w) && !POLITE.has(next.w);
      if ((g === 'Frau' || g === 'Mann') && nextName) return null;
      if (g === 'Tag' && next && /^(aus|ein|für)$/.test(next.l)) return null;
      if (g === 'Ende' && prev && prev.l === 'zu') return null;
      if (det && det.d && POSS.test(det.d) && c.s && det.at === i - 1) {
        if (g === 'Frau') return 'wife';
        if (g === 'Mann') return 'husband';
      }
      if (c.s && c.p) {
        const d = det && !det.prep ? det.d : null;
        if (!d) return tk.w !== g && !c.g ? c.p : null;
        if (d === '#' || PL.has(d)) return c.p;
        if (SG.has(d)) return c.s;
        if (DIE.has(d)) return x === 'f' ? null : c.p;
        if (DER.has(d)) return x === 'm' ? (tk.w === g ? c.s : null) : c.p;
        if (DEN.has(d)) return c.g ? null : x === 'm' ? c.s : c.p;
        return null;
      }
      if (c.s) return c.s;
      const single = det && !det.prep && SG.has(det.d) || det && /^(am|im|zum|zur|vom|beim|ins|ans)$/.test(det.d);
      if (c.p && !single) return c.p;                                              // "das Reisen" is not "journeys"
      if (c.g) return det && !det.prep ? c.g : null;
      return null;
    }

    function adj(t, i, e, c) {
      const flags = W[e][6], next = t[i + 1];
      const [a, b] = clause(t, i);
      let sein = false; for (let k = a; k <= b; k++) if (k !== i && SEIN.has(t[k].l)) sein = true;
      const nextJoins = next && !next.brk;
      const modifies = nextJoins && (isAdjForm(next.w) || /^ge.+(t|en)$/.test(next.l) && !/^ge(wesen|worden)$/.test(next.l));
      if (c.a && beforeNoun(t, i)) return c.a;
      if (c['0'] && !modifies && !(nextJoins && isCap(next.w) && !POLITE.has(next.w)) && (flags.includes('~') || sein)) return c['0'];
      if (c.c && !(nextJoins && isCap(next.w)) && (!c.a || sein || (next && next.l === 'als'))) return c.c;
      return null;
    }

    function verb(t, i, e, c) {
      const [g, , , , , , flags] = W[e], prev = t[i - 1], next = t[i + 1];
      const near = s => (prev && !t[i].brk && s.has(prev.l)) || (next && !next.brk && s.has(next.l));
      const [a, b] = clause(t, i);
      const has = f => { for (let k = a; k <= b; k++) if (k !== i && f(t[k].l)) return true; return false; };
      if (!c.n || c.p || c.i) {           // finite: "sah … aus" is not "saw"
        const z = partEnd(t, i);
        if (z > i && PARTICLES.has(t[z].l)) return null;
      }
      if (flags.includes('r') && has(l => REFL.has(l))) return null;
      if (flags.includes('e') && near(set('es'))) return null;
      if (flags.includes('b') && has(l => /^(stehen|sitzen|liegen|übrig)$/.test(l))) return null;
      if (g === 'stehen' && has(l => /^(bleib|blieb|geblieben)/.test(l))) return null;
      if (g === 'kennen' && has(l => /^(ge)?lern/.test(l))) return null;
      const start = isCap(t[i].w);
      if (c['1'] && c['3']) return near(set('ich')) ? c['1'] : near(PRON3) ? c['3'] : null;
      if (c['1']) return near(set('ich')) ? c['1'] : null;
      if (c['3']) return near(set('ihr du')) ? null : c['3'];
      if (c.i) return start && !(next && next.tight && /^(Sie|wir|sie)$/.test(next.w)) ? null : c.i;
      return c.p || c.n || null;
    }

    function other(t, i, e, c) {
      const g = W[e][0], next = t[i + 1];
      if (g === 'sehr') return next && !next.brk && !isCap(next.w) && (isAdjForm(next.w) || own(F, next.w) || /(ig|lich|isch|bar|sam|voll|los|end)(e|en|er|es|em)?$/.test(next.l)) ? c['0'] : null;
      const prev = t[i - 1], pl = prev && !t[i].brk ? prev.l : '', nl = next && !next.brk ? next.l : '';
      if (g === 'immer') { const f = next && own(F, next.w); if (nl === 'wieder' || nl === 'noch' || pl === 'noch' || nl === 'mehr' || (f && f.some(x => x[1].c))) return null; }
      if (g === 'wieder' && pl === 'immer') return null;
      if (g === 'alles' && /^(das|dies|dem|all)$/.test(pl)) return null;
      if (g === 'acht' && /^(geben|gab|gibt|haben|außer|nehmen)$/.test(nl || pl)) return null;
      if (g === 'zusammen' && partEnd(t, i) === i) return null;
      return c['0'];
    }

    function resolve(t, i) {              // -> [word number, English text] or null
      const tk = t[i];
      if (tk.w.length < 2 || tk.w === tk.w.toUpperCase()) return null;
      let list = own(F, tk.w), low = false;
      if (!list && tk.start && isCap(tk.w)) { list = own(F, tk.l); low = true; }
      if (!list && !low) return null;
      let hit = null;
      for (const [e, c] of list || []) {
        const p = W[e][2];
        if ((p === 'n') !== isCap(tk.w) && !low) continue;
        const r = p === 'n' ? noun(t, i, e, c) : p === 'a' ? adj(t, i, e, c) : p === 'v' ? verb(t, i, e, c) : other(t, i, e, c);
        if (r) { hit = [e, r]; break; }
      }
      if (hit && tk.start && isCap(tk.w)) hit = [hit[0], cap(hit[1])];
      return hit;
    }

    function scan(text) {                 // every swappable word in one paragraph
      const t = tokenise(text), out = [];
      for (let i = 0; i < t.length; i++) { const r = resolve(t, i); if (r) out.push({ a: t[i].a, b: t[i].b, de: t[i].w, id: r[0], en: r[1], n: i }); }
      out.count = t.length;
      return out;
    }
    return { words: W, scan, weave: text => { let o = '', p = 0; for (const h of scan(text)) { o += text.slice(p, h.a) + '[' + h.en + ']'; p = h.b; } return o + text.slice(p); } };
  }

  /* The reading plan: new words arrive a few at a time and stay in English from then on. */
  function plan(chapters, opts) {
    // chapters: [[ {id,…}… with .count per paragraph ]…]; opts: known:Set, off:Set, level, pace (new words per 1000 words), words
    const seen = new Map(), counts = new Map(), intro = {};
    for (const ch of chapters) for (const p of ch) for (const h of p) counts.set(h.id, (counts.get(h.id) || 0) + 1);
    let budget = 4;
    chapters.forEach((ch, ci) => ch.forEach((p, pi) => {
      budget = Math.min(budget + p.count * opts.pace / 1000, 12);
      const fresh = [];
      for (const h of p) {
        if (seen.has(h.id) || opts.off.has(h.id)) continue;
        const lv = opts.words[h.id][4];
        if (opts.known.has(h.id) || lv < opts.level) { seen.set(h.id, 1); intro[h.id] = [ci, pi, 0]; continue; }
        fresh.push(h.id);
      }
      [...new Set(fresh)].sort((a, b) => opts.words[a][4] - opts.words[b][4] || counts.get(b) - counts.get(a))
        .forEach(id => { if (budget >= 1 && (counts.get(id) > 1 || opts.words[id][4] <= opts.level)) { budget--; seen.set(id, 1); intro[id] = [ci, pi, 1]; } });
    }));
    return intro;                         // word number -> [chapter, paragraph, 1 = new to the reader]
  }

  const api = { Weaver, tokenise, plan };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NB = Object.assign(root.NB || {}, api);
})(typeof self !== 'undefined' ? self : this);
