/* Nebenbei – decides which German words in a sentence can safely be shown in English.
   Rule of thumb: when the sentence does not make the meaning clear, the German word stays. */
(function (root) {
  'use strict';
  const CUES = typeof module !== 'undefined' && module.exports ? require('./cues.js') : (root.NB || {}).cues;
  const set = s => new Set(s.split(' '));
  const WORD = /[A-Za-zÀ-ÖØ-öø-ÿŒœ]+(?:[-’'][A-Za-zÀ-ÖØ-öø-ÿŒœ]+)*/g;
  const PARTICLES = set('ab an auf aus bei da dar ein entgegen empor entlang fehl fest fort frei heim her herab heran herauf heraus herbei herein herum herunter hervor hin hinab hinauf hinaus hinein hinüber hinunter hinzu inne kennen los mit nach nieder statt teil über um unter vor voran voraus vorbei vorüber weg weiter wieder zu zurück zusammen auseinander aneinander umher hinterher herüber beiseite davon zurecht hoch leid preis übrig wahr dran drauf rein raus rauf runter rüber ran bereit klar');
  const CONJ = set('und oder aber sondern denn');
  const SEIN = set('ist sind war waren bin bist seid sei seien wäre wären warst gewesen sein wurde wurden wird werden würde bleibt blieb blieben scheint schien schienen');
  const REFL = { mich: 'ich', mir: 'ich', dich: 'du', dir: 'du', uns: 'wir', euch: 'ihr' };       // reflexive with this subject
  const SUBJ = set('ich du er sie es wir ihr man wer niemand jemand der das');
  const RMORE = set('fragen drücken erlauben schicken schreiben denken fürchten erhalten stören holen wissen');  // with sich another meaning, like flag r
  const WIEDER = set('kommen holen finden erkennen bringen bekommen sehen');                         // "kam wieder", but "lächelte wieder"
  const LOOK = set('auf in nach zu über durch hinter unter aus an vor'), HARK = set('auf');
  const PRICE = /^(geld|mark|euro|pfennig|groschen|taler|gulden|kronen|franken|dollar|cent|(?:viel|mehr|weniger|wenig|nichts|was|wie)$|leben|zeit|mühe|kopf|preis|münze|pfund|summe|vermögen)/;      // otherwise "kosten" may be tasting
  const ZU = set('bleiben stehen wissen verstehen gehen suchen kommen');                                   // "wusste zu lenken" is not "knew"
  const SUB = set('als weil wenn dass daß obwohl ob wie nachdem bevor ehe während da damit bis sobald solange indem um ohne statt der die das dem den dessen deren was wer wo wohin woher warum');
  const AUX = set('war waren hat hatte hatten habe haben ist sind bin wird werden wurde wurden kann konnte konnten muss mußte musste mussten will wollte wollten soll sollte sollten darf durfte durften mag mochte ließ ließen');
  const STRONG = /^(trat|stieg|griff|hob|hielt|trug|schlug|bot|bog|kroch|schlich|riss|riß|schnitt|sank|strich|trieb|wandte|tat|that|gab|hing|lud|fuhr|zog|ließ|sprang|stieß|traf|wies|goss|goß|floss|floß|schoss|schoß|glitt|schritt|fing|empfing|blies|lieh|pfiff|schwieg|wog|mied)(en)?$/;
  const NOTVERB = set('heute bitte sitte letzte dritte erste zweite rechte linke gute alte gestern unten hinten mitten oben eben neben gegen wegen zwischen ihnen denen allen vielen einen keinen meinen deinen seinen ihren unseren euren jeden diesen jenen den wen beiden anderen einigen wenigen selten zusammen drinnen draußen morgen dagegen deswegen außen innen');
  // Nouns: a neighbour that points to another meaning, or a form that has no good English.
  const LOW = set('macht wolle weg wegen fest feste reis dank morgen laut trotz kraft ehe haut stahl verbot gebet stolz spitze breite tiefe stille wüste wunde grenze reise reihe ehre fliege pflanze kette schere zahl siege befehle hefte heften kreuze stiere winden berge bergen kreise morde orten lande landen küsse stürme feiern mauern regeln klingeln zweifeln knien tanz koch schmuck pfeifen mitten');                               // at the start of a sentence also another word
  const PLACE = set('Hof Burg');                                                                    // "aus Hof", "nach Burg": towns
  const NOPLURAL = set('breads wools moneys helps bloods behaviours lightnings smokes fogs laughters honeys milks magics strengths thunders griefs airs natures faiths supports sugars salts');
  const NEEDART = set('Witz Nachricht Kunde');                                                       // "mit Witz" is wit, "ein Witz" a joke; "Nachricht geben" is news
  const INN = /(gasthaus|gasthof|gaststätte|wirtshaus|wirtschaft|hotel|schenke|herberge|apotheke|schänke|weinstube)e?$/;
  const GENDER = {                                                                                  // "das Bauer" is a cage, "die Flur" a field
    m: set('der dem des den ein eines einem einen am im zum vom beim'), f: set('die der eine einer zur'), n: set('das dem des ein eines einem am im zum vom beim ins ans aufs durchs fürs ums')
  };
  const fits = (d, x) => {
    if (!GENDER[x]) return true;
    if (GENDER[x].has(d)) return true;
    if (SG.has(d) && /^(am|im|zum|vom|beim|ins|ans|aufs|durchs|fürs|ums|zur|das|dem|des|ein|eines|einem|einen|eine|einer)$/.test(d)) return false;
    if (d === 'die' || d === 'den' || d === 'der') return false;
    const m = /^(dies|jen|jed|welch|manch|kein|mein|dein|sein|ihr|unser|eu(?:e)?r)(e|em|en|er|es)?$/.exec(d);
    if (!m) return true;
    return { undefined: 'mn', e: 'f', em: 'mn', en: 'm', er: /^(dies|jen|jed|welch|manch)$/.test(m[1]) ? 'mf' : 'f', es: 'n' }[m[2]].includes(x);
  };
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
  const TIMES = /^(stunde|tag|nacht|nächte|woche|monat|jahr|minute|sekunde|abend|weile|zeit|jahrhundert)(e|n|en)?$/;  // "zwei Tage lang"
  // "big" only for things and animals: "große Freude", "große Vorsicht", "ein großer Dichter" are great
  const BIG = /^(auge|bahnhof|ball|baum|bäume|berg|bett|bild|blume|boot|brief|buch|bücher|dorf|dörfer|ecke|ei|eimer|elefant|familie|fehler|feld|fenster|feuer|fisch|flasche|fleck|flügel|fuß|füße|garten|gebäude|glas|gläser|glocke|gruppe|halle|hand|hände|haus|häuser|hotel|huhn|hund|hut|insel|käfig|kanne|katze|kessel|kiste|kirche|koffer|kopf|köpfe|korb|körbe|krug|küche|kuchen|kuh|kühe|laden|lampe|loch|löcher|löwe|messer|mund|nase|ohr|ofen|paket|pferd|platz|rad|räder|ratte|raum|räume|saal|sack|säcke|schachtel|schatten|schiff|schloss|schloß|schlüssel|schrank|schuh|schüssel|see|sofa|spiegel|spinne|stadt|städte|stein|stern|stiefel|stuhl|tasche|tasse|teller|teppich|tier|tisch|topf|töpfe|tor|treppe|tür|uhr|vogel|vögel|wagen|wald|wälder|wand|wände|welle|wiese|wohnung|wolf|wolke|zahn|zähne|zelt|zimmer)(e|n|en|s|es|er|ern)?$/;
  const PERSON = /^(mann|männer|frau|junge|mädchen|kind|kinder|herr|dame|tochter|sohn|bruder|schwester|bauer|wirt|kerl|mensch|leute|onkel|tante|koch|köchin|knabe|bube)(n|en|s|es|e|r|rn)?$/;
  const EVIL = /^(hexe|geist|geister|könig|königin|stiefmutter|zauberer|mensch|menschen|mann|männer|feind|wolf|macht|mächte|tat|taten|riese|drache|zwerg)(n|en|s|es|e)?$/;
  const NOCOMP = set('unter hinter über wieder aber oder sicher bitter heiter munter finster sauber leer schwer teuer selber hier her vier der er wer jeder einer keiner dieser jener unser euer ihrer seiner meiner deiner außer immer');
  const AFTER = set('als wie genug für hat hatte hatten haben geworden er sie es ich du wir ihr man');                            // what may follow "er war müde"
  const OBJ = set('ihn mich dich etwas nichts jemand jemanden niemand niemanden');
  const DATIVE = /^(mir|dir|ihm|ihnen|uns|euch)$/;
  const TELL = { say: 'tell', said: 'told' }, SAY = { speak: 'say', speaks: 'says', spoke: 'said', spoken: 'said' };
  const ANSWER = /^(antwort|lösung|ergebnis|aussprache|reihenfolge|schreibweise|übersetzung|zahl)/;   // correct; anything else "richtig" is right
  const UPDOWN = /^(her|hin)(auf|aus|ab|ein|unter|über|an)/;                                         // "wieder heraus" is back out
  // "kam ins Haus", but not "kam in Fahrt": verbs of moving and being somewhere stay German next to a noun that is no place, thing or person.
  const PLACED = set('kommen gehen laufen fallen stehen liegen bringen bleiben springen fliegen');
  const WHERE = set('in an auf aus zu unter über vor hinter neben zwischen bei durch um ins im am ans aufs zum zur beim vom von durchs');
  const SOLID = new RegExp('(' + ('haus|häuser|stadt|städt|dorf|dörfer|zimmer|stube|küche|keller|garten|gärten|hof|höfe|straße|gasse|weg|platz|plätze|markt|kirche|schule|tür|türe|tor|fenster|treppe|stufe|brücke|wald|wälder|wiese|feld|felder|acker|berg|tal|täler|fluss|fluß|flusse|ufer|see|meer|'
    + 'strand|insel|küste|boot|schiff|wagen|auto|zug|bus|bahnhof|bahnsteig|hotel|laden|büro|fabrik|gefängnis|bett|tisch|stuhl|stühle|sessel|sofa|bank|boden|wand|wände|mauer|ecke|schrank|regal|ofen|kamin|herd|feuer|baum|bäume|busch|gebüsch|gras|sand|schnee|regen|sonne|nebel|wasser|bach|erde|stein|grab|friedhof|turm|zaun|hügel|brunnen|'
    + 'stall|scheune|hütte|schloss|schloß|schlosse|burg|palast|gasthaus|wirtshaus|schenke|kneipe|theater|kino|museum|rand|mitte|himmel|land|grenze|flur|gang|saal|raum|teller|kiste|korb|koffer|dach|balkon|fass|loch|graben|höhle|zelt|lager|käfig|nest|ast|zweig|dunkeln|dunkelheit|schreibtisch|spiegel|vorhang|park|amerika|europa|'
    + 'holz|luft|körper|küchentisch|blume|blumen|buch|bienenstock|kragen|herde|gebirge|kreuz|deich|pfeiler|einfahrt|pforte|pult|wache|mole|kai|hafen|decke|teppich|tablett|geschirr|lampe|stein|felsen|fels|klippe|düne|eis|schatten|mond|wolke|leiter|bühne|kanzel|altar|zelle|schuppen|garage|werkstatt|parkplatz|spielplatz|schulhof|schwelle|terrasse|veranda|laube|theke|tresen|kanapee|couch|matratze|kissen|heu|stroh|laub|moos|blatt|blätter|hecke|kasten|schublade|truhe|sarg|gepäck|sattel|kutsche|karren|flugzeug|straßenbahn|aufzug|fabrik|mühle|ladentisch|schaufenster|'
    + 'mutter|vater|frau|mann|männer|kind|kinder|mädchen|junge|arzt|onkel|tante|bruder|schwester|sohn|tochter|freund|freunde|freundin|leute|menschen|nachbar|lehrer|großvater|großmutter|oma|opa|eltern|könig|königin|hund|katze|pferd|pferde|wirt|bauer|bauern|krämer|knie|knien|rücken|bauch|füße|füßen').split('|').join('|') + ')(e|n|en|s|es|er|ern)?$');
  const WHEN = /(weise|art|reihe|zeit|tag|tage|nacht|nächte|morgen|abend|mittag|jahr|monat|woche|stunde|minute|augenblick|moment|sommer|winter|herbst|frühling|uhr|mal|januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember|ostern|weihnachten|jahrhundert|mitternacht|ende|anfang|seite|nähe|hause|haus)(e|n|en|s|es)?$/;
  const BARE = /^(wasser|gras|schnee|sand|regen|nebel|sonne|weihnachten|gold|silber|eis|erde|holz|papier|stein|seide|leder|butter|milch|honig|zucker|salz|frieden|freiheit|januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|mitternacht|leuten|kaffee|tee|wein|bier|brot|staub|tinte|asche|stroh|dunkelheit|kälte|hitze|armut|gefahr|wahrheit|angst)$/;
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
      t[i].stop = i === 0 || /[.!?…:;\n]/.test(gap);                // a sentence ends before it
      t[i].quote = /[»«›‹„“”"]/.test(gap);
      t[i].l = t[i].w.toLowerCase();
    }
    return t;
  }

  function Weaver(data) {
    const W = data.words, F = data.forms;
    const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null;
    // Books from before 1901: Thür, Muth, roth. The new spelling is looked up when the old one is unknown.
    const modern = w => w.replace(/th/g, 't').replace(/^Th/, 'T').replace(/ß/, 'ss').replace(/^rauh/, 'rau');   // and häßlich, rauh
    const look = w => own(F, w) || (/th|ß|^rauh/i.test(w) ? own(F, modern(w)) : null);
    const isAdjForm = w => { const f = look(w); return !!f && f.some(x => W[x[0]][2] === 'a'); };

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
    function isVerb(t, k) {               // could word k be the verb of its clause?
      const l = t[k].l;
      if (isCap(t[k].w) || NOTVERB.has(l)) return false;
      if (AUX.has(l) || STRONG.test(l)) return true;
      const f = look(l);
      if (f) return f.some(x => W[x[0]][2] === 'v');
      return /..(te|ten|tet|test)$/.test(l);
    }
    function part(t, i) {                 // the words that belong to verb i: "setzte sich und | schrieb einen Brief"
      const [a, b] = clause(t, i); let x = a, y = b;
      for (let k = i - 1, v = false; k > a; k--) if (CONJ.has(t[k].l)) { if (/^(da(ss|ß)|weil|wenn|ob|als)$/.test(t[k + 1].l)) v = true; for (let j = a; j < k; j++) if (isVerb(t, j)) v = true; if (v) { x = k + 1; break; } }
      for (let k = i + 1, v = false; k < b; k++) if (CONJ.has(t[k].l)) { if (/^(da(ss|ß)|weil|wenn|ob|als)$/.test(t[k + 1].l)) v = true; for (let j = k + 1; j <= b; j++) if (isVerb(t, j)) v = true; if (v) { y = k - 1; break; } }
      return [x, y];
    }
    const opens = (t, a) => SUB.has(t[a].l) || a + 1 < t.length && PREP.has(t[a].l) && /^(der|die|das|dem|den|denen|dessen|deren|welche[mnrs]?)$/.test(t[a + 1].l) && !(a + 2 < t.length && isCap(t[a + 2].w));
    function split(t, i, c, g) {             // "sah … aus": does the verb at i have a particle further on?
      const loose = k => !isCap(t[k].w) && PARTICLES.has(t[k].l) && (t[k].l !== 'wieder' || WIEDER.has(g));
      let z = partEnd(t, i);
      if (z > i && loose(z)) return true;
      const [a0, b0] = clause(t, i);
      for (let k = i + 1; k + 1 < b0; k++) if (loose(k) && t[k].l !== 'zu' && t[k + 1].l === 'zu' && infinitive(t, k + 2)) return true;   // "fing an zu weinen"
      for (let k = i + 1; k < b0; k++) if (loose(k) && /^(als|wie)$/.test(t[k + 1].l)) return true;   // "sah kleiner aus als", "kommt einem vor wie"
      if (i > a0 && (t[i - 1].l === 'zu' || z === i && opens(t, a0))) return false;   // "zu fragen", "als er kam": nothing follows
      if (c.i) for (let k = a0; k <= b0; k++) if (k !== i && isVerb(t, k)) return false;
      while (z + 1 < t.length && !t[z + 1].stop && !t[z + 1].quote) {                                  // "sah gesund und munter aus", "kam, als es hell war, zurück"
        let a = z + 1; const comma = t[a].brk; z = a;
        while (z + 1 < t.length && !t[z + 1].brk && !CONJ.has(t[z + 1].l)) z++;
        if (CONJ.has(t[a].l)) a++;
        if (a > z) continue;
        let v = false; for (let k = a; k <= z; k++) if (isVerb(t, k)) v = true;
        if (comma && opens(t, a) && (v || !loose(z))) continue;                                     // "fällt mir, wenn ich daran denke, der Name ein"
        if (!v && loose(z)) return true;
        if (v) return false;
      }
      return false;
    }
    function infinitive(t, k) {
      const l = t[k].l;
      if (l === 'sein' || l === 'tun' || l === 'thun') return true;
      if (isCap(t[k].w) && !t[k].start || NOTVERB.has(l) || POSS.test(l) || PL.has(l) || PREP.has(l)) return false;
      const f = look(l);
      if (f && !f.some(x => W[x[0]][2] === 'v')) return false;
      return /..(en|ern|eln)$/.test(l);
    }
    function zuInf(t, i) {                // "wusste das Schiff zu lenken", "bleibt abzuwarten"
      const [a, b] = part(t, i);
      for (let k = a; k <= b; k++) {
        if (k === i) continue;
        if (/^(ab|an|auf|aus|bei|dar|durch|ein|fest|fort|her|hin|los|mit|nach|um|vor|weg|wieder|zu|zurück|heraus|hinein|zusammen).*zu..+(en|ern|eln)$/.test(t[k].l)) return true;
        if (t[k].l === 'zu' && k + 1 !== i && k < b && infinitive(t, k + 1) && (k + 1 === b || k + 2 === i || CONJ.has(t[k + 2].l))) return true;
      }
      return false;
    }
    function reflexive(t, a, b) {
      for (let k = a; k <= b; k++) {
        if (t[k].l === 'sich') return true;
        const s = Object.prototype.hasOwnProperty.call(REFL, t[k].l) && REFL[t[k].l];
        if (!s || k > a && PREP.has(t[k - 1].l)) continue;                          // "nach mir"
        let other = false, same = false;
        for (let j = a; j <= b; j++) { if (t[j].l === s) same = true; else if (j !== k && (SUBJ.has(t[j].l) || isCap(t[j].w) && !t[j].start)) other = true; }
        if (same || !other) return true;
      }
      return false;
    }
    function aims(t, i, preps) {          // "sah auf seine Hände", "hört auf niemand": looked at, listens to
      const [a, b] = part(t, i); let to = false;
      for (let k = a; k <= b; k++) {
        const l = t[k].l, by = k > a && PREP.has(t[k - 1].l), acc = /^(den|einen|[mds]einen|ihren|unseren|unsern|euren)$/.test(l);
        if (!by && !isCap(t[k].w) && (OBJ.has(l) && preps !== HARK || acc && preps !== HARK || l === 'sie' && has(t, a, b, /^(er|ich|du|wir|man)$/))) return false;
        if (/^(ins|aufs|ans|durchs|übers|zum|zur)$/.test(l) && (preps !== HARK || l === 'aufs')) to = true;
        if (preps.has(l) && k < b && k !== i && !(l === 'zu' && k + 1 === i)) { const n = t[k + 1].l; if (/^(nach|aus|zu)$/.test(l) || /^(den|die|das|ein|eine|einen|mich|dich|ihn|sie|sich|uns|euch|es|niemand|jemand|niemanden|jemanden|[mds]eine?n?|ihren?|ihr|unseren?|alles|nichts)$/.test(n)) to = true; }
      }
      return to;
    }
    const prev = (t, i, re) => i > 0 && !t[i].brk && re.test(t[i - 1].l);
    const has = (t, a, b, re) => { for (let k = a; k <= b; k++) if (re.test(t[k].l)) return true; return false; };
    function seesSomething(t, i) {        // an object, or "sah, wie …"; without one it is "looked" or "seemed"
      const [a, b] = part(t, i); let nouns = 0, subj = 0;
      for (let k = a; k <= b; k++) {
        const l = t[k].l, by = k > a && PREP.has(t[k - 1].l);
        if (k === i || by) continue;
        if (OBJ.has(l) || /^(den|einen|[mds]einen|ihren|diesen|alles|wen|was)$/.test(l)) return true;
        if (/^(ich|er|wir|man|du|wer)$/.test(l)) subj++;
        if (/^(sie|es)$/.test(l)) nouns++;
        if (isCap(t[k].w) && !(t[k].start && t[k].l !== t[k].w && k === a && SUBJ.has(l))) { const d = determiner(t, k); if (!d || !d.prep && !(d.at > a && PREP.has(t[d.at - 1].l)) && !/^(am|im|zum|zur|vom|beim|ins|ans|aufs|der|dem|des|einem|einer|[mds]einem|[mds]einer|ihrem|ihrer)$/.test(d.d)) nouns++; }
      }
      const n = t[b + 1];
      if (i > 0 && t[i - 1].l === 'zu' && nouns) return true;                                          // "die Mutter zu sehen"
      return nouns + subj > 1 || !!n && n.brk && /^(wie|da(ss|ß)|ob|was|wer|wo)$/.test(n.l) || a > 0 && /^(den|die|das|was|wen)$/.test(t[a].l);
    }
    function noneAfter(t, i) {            // "er war müde" ends here; "er war furchtbar aufgeregt" does not
      const n = t[i + 1]; return !n || n.brk || CONJ.has(n.l) || PREP.has(n.l) || SEIN.has(n.l) || AFTER.has(n.l);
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
        if (/^andere[nrs]?$/.test(l) && k > 1 && /^\s+$/.test(p.gap) && (SG.has(t[k - 2].l) || DIE.has(t[k - 2].l) || DER.has(t[k - 2].l) || DEN.has(t[k - 2].l) || POSS.test(t[k - 2].l))) continue;   // "am anderen Ufer" is one shore
        if (SG.has(l) || PL.has(l) || DIE.has(l) || DER.has(l) || DEN.has(l) || POSS.test(l)) return { d: l, at: k - 1 };
        if (/.(zehn|zig|ßig|hundert|tausend)$/.test(l)) return { d: '#', at: k - 1 };
        if (isCap(p.w) || !(adjEnd(l) && l.length > 3)) return PREP.has(l) ? { d: l, at: k - 1, prep: true } : null;
      }
      return null;
    }

    const compiled = new Map();           // the lines of cues.js for one word, taken apart once
    function cuesFor(g) {
      let c = compiled.get(g);
      if (c) return c;
      const forms = q => q.split('/').flatMap(v => (own(CUES.stems, v) || v).split('/'));
      const one = q => {
        if (/^[§^<>]/.test(q)) return { at: q[0], q: q.slice(1) };
        const [p, v] = q.split('~');
        return v ? { at: '~', p, f: forms(v), all: forms(v).flatMap(h => [p + h, p + 'ge' + h, p + 'zu' + h]) } : { at: '', f: forms(q) };
      };
      const id = own(CUES.idioms, g) || own(CUES.phrases, g), me = own(CUES.meanings, g), need = own(CUES.needs, g);
      c = { id: id ? id.split(', ').map(p => p.split('+').map(one)) : [], me: me ? me.split(' ') : [], need: need ? need.split(' ') : null };
      compiled.set(g, c);
      return c;
    }
    const GEB = /^(geb(e|en|t|st|est|et)?|gegeben)$/, GEH = /^(geh(e|en|t|st|est|et)?|gegangen)$/;      // not "gebracht", "gehört"
    const starts = (l, q) => q === 'geb' ? GEB.test(l) : q === 'geh' ? GEH.test(l) : q.endsWith('.') ? l === q.slice(0, -1) : l.startsWith(q) || l.startsWith('ge' + q);
    function elsewhere(t, i, g, plural) { // idioms and second meanings, see cues.js
      const { id, me, need } = cuesFor(g);
      if (!id.length && !me.length && !need) return false;
      const [a, b] = own(CUES.phrases, g) && !/^(ge|ver|be|er|zer|ent).+(t|en)$/.test(t[i].l) ? part(t, i) : clause(t, i);
      let x = i, y = i;
      while (!t[x].stop) x--;
      while (y + 1 < t.length && !t[y + 1].stop) y++;
      const any = (from, to, f) => { for (let k = from; k <= to; k++) if (k !== i && f(t[k].l)) return true; return false; };
      if (need && !(plural && g === 'Land') && !any(x, y, l => need.some(n => n.endsWith('*') ? l.startsWith(n.slice(0, -1)) : l === n))) return true;
      const cue = c => {
        if (c.at === '§') return any(0, t.length - 1, l => l.includes(c.q));
        if (c.at === '^') return i > a && starts(t[i - 1].l, c.q);
        if (c.at === '>') return i < b && starts(t[i + 1].l, c.q);
        if (c.at === '<') { for (let k = i - 1; k >= a && k > i - 5 && adjEnd(t[k].l) && !isCap(t[k].w); k--) if (starts(t[k].l, c.q)) return true; return false; }
        if (c.at === '~') return any(a, b, l => c.all.some(h => l.startsWith(h))) || any(a, b, l => l === c.p) && any(a, b, l => c.f.some(h => l.startsWith(h)));
        return any(a, b, l => c.f.some(f => starts(l, f)));
      };
      return id.some(p => p.every(cue)) || me.some(m => m[0] === '§' ? any(0, t.length - 1, l => l.includes(m.slice(1))) : m[0] === '*' ? any(x, y, l => l.includes(m.slice(1))) : any(x, y, l => l.startsWith(m)));
    }
    function drifts(t, i) {               // is there a "where" in this clause that is no real place?
      const [a, b] = part(t, i);
      for (let k = a; k < b; k++) {
        if (!WHERE.has(t[k].l) || isCap(t[k].w) && !t[k].start) continue;
        let n = k + 1, det = /m$|^(ins|ans|aufs|zur|durchs)$/.test(t[k].l) && t[k].l !== 'um';
        while (n <= b && n < k + 6 && !isCap(t[n].w) && n !== i && !t[n].brk) { if (SG.has(t[n].l) || DIE.has(t[n].l) || DER.has(t[n].l) || DEN.has(t[n].l) || PL.has(t[n].l) || POSS.test(t[n].l)) det = true; else if (!adjEnd(t[n].l) || PREP.has(t[n].l) || isVerb(t, n) && !isAdjForm(t[n].w)) { n = 0; break; } n++; }
        if (!n || n > b || n === i || !isCap(t[n].w) || POLITE.has(t[n].w)) continue;
        const l = t[n].l;
        if (SOLID.test(l) || WHEN.test(l) || !det && /^(nach|aus|von|bei|zu)$/.test(t[k].l) && !look(t[n].w) && !/(ung|heit|keit|schaft|nis|tion|tät|ruhe|sicht|zug|tracht|stande)$/.test(l) || t[n].num) continue;
        return true;
      }
      return false;
    }
    function dative(t, i) {               // "sagte ihm", "steht dir gut", but not "stand hinter ihm"
      const [a, b] = part(t, i);
      for (let k = a; k <= b; k++) if (k !== i && DATIVE.test(t[k].l) && !(k > a && PREP.has(t[k - 1].l))) return true;
      return false;
    }
    function told(t, i) {                 // somebody is told something: "sag ihr", "meiner Mutter zu sagen"
      if (dative(t, i)) return true;
      const [a, b] = part(t, i);
      if (i < b && i > a + 1 && /^(der|den|dem)$/.test(t[a].l) && isCap(t[i - 1].w) && /^(er|sie|ich|wir|man)$/.test(t[i + 1].l) && !isCap(t[i + 1].w)) return true;   // "der Mutter sagte er"
      for (let k = a; k < b; k++) {
        const l = t[k].l, by = k > a && PREP.has(t[k - 1].l), n = t[k + 1];
        if (!by && k !== i && /^([mds]einem|[mds]einer|ihrem|dem)$/.test(l) && isCap(n.w) && !n.brk) return true;
        if (!by && k !== i && l === 'ihr' && !isCap(t[k].w) && !isCap(n.w) && !adjEnd(n.l) && has(t, a, b, /^(er|ich|du|wir|man)$/)) return true;
      }
      return false;
    }

    const nextIs = (t, i, re) => i + 1 < t.length && re.test(t[i + 1].w);
    function noun(t, i, e, c) {
      const [g, en, , x, , , flags] = W[e], tk = t[i], prev = t[i - 1], next = t[i + 1];
      const det = determiner(t, i);
      if (prev && tk.tight && isCap(prev.w) && !prev.start) return null;             // "Peter Wolf", "Frau Stein"
      if (prev && tk.tight && /^(Herr|Herrn|Frau|Fräulein|Doktor|Dr)$/.test(prev.w)) return null;
      if (flags.includes('!') && (tk.w === g || c.s || c.g || tk.w === 'Bergen') && (!det || (det.prep && !/^(am|im|zum|zur|vom|beim|ins|ans)$/.test(det.d)))) return null;
      if (tk.start && !det && (own(F, tk.l) || LOW.has(tk.l))) return null;
      if (!det && prev && tk.tight && PLACE.has(tk.w) && /^(aus|nach|in|bis|bei|von)$/.test(prev.l) || det && det.prep && PLACE.has(tk.w) && !SG.has(det.d)) return null;
      if (c.s && prev && tk.tight && prev.l === 'zu') return null;                                     // "zu Fuß", "zu Mute", "zu Felde"
      if (g === 'Morgen' && det && (det.d === '#' || PL.has(det.d))) return null;                      // "zwanzig Morgen Land"
      if (g === 'August' && det && det.d === 'der') return null;                                      // a first name
      if (g === 'Loch' && nextIs(t, i, /^(Ness|Lomond)$/)) return null;
      if (/^(Brille|Schere|Hose|Treppe|Neuigkeit|Kleidung)$/.test(tk.w) && det && /^(k?eine[rn]?|jede[rn]?)$/.test(det.d)) return null;   // no "a glasses"
      if (NEEDART.has(g) && c.s && (!det || det.prep)) return null;
      if (/^(Stück|Glas|Fuß|Mann|Blatt)$/.test(tk.w) && det && (det.d === '#' || PL.has(det.d))) return null;            // "sieben Stück", "zehn Fuß"
      if ((g === 'Frau' || g === 'Mann') && c.s && next && next.tight && /^(des|der|eines|einer|von|vom|[mds]eine[sr]|ihre[sr]|unsere[sr]|diese[sr]|jene[sr])$/.test(next.l)) return null;   // "die Frau des Lehrers" is his wife
      if (det && /^(zum|zur)$/.test(det.d) && det.at > 0 && INN.test(t[det.at - 1].l)) return null;       // "Gasthof zum Adler"
      if (det && tk.w === g && g !== 'Geschwister' && g !== 'Weihnachten' && !c.p && det.d !== '#' && !PREP.has(det.d) && !fits(det.d, x)) return null;
      if (det && (x === 'm' || x === 'f') && !c.p && /^(ein|kein|mein|dein|sein|ihr|unser|euer)$/.test(det.d) && det.at < i - 1 && /[^e]es$|ees$/.test(prev.l)) return null;   // "ein goldenes Bauer"
      if (c.p && NOPLURAL.has(c.p) && !c.s) return tk.w === g ? en : null;
      if (elsewhere(t, i, g, !!c.p && !c.s)) return null;
      const nextName = next && next.tight && isCap(next.w) && !POLITE.has(next.w);
      if ((g === 'Frau' || g === 'Mann') && nextName) return null;
      if (tk.w === 'Stück' && det && det.d === 'ein' && !(next && !next.brk && (isCap(next.w) || beforeNoun(t, i) || /^(vom|von|aus)$/.test(next.l)))) return null;                // "drehte sie ein Stück"
      if (tk.w === 'Stück' && next && !next.brk && !isCap(next.w) && !adjEnd(next.l) && next.l !== 'vom' || tk.w === 'Stück' && next && next.l === 'hinter') return null;   // "ein Stück hinter den Dünen"
      if (tk.start && !det && next && next.w === 'Sie' && next.tight && /n$/.test(tk.w)) return null;          // "Schrauben Sie das Brett an"
      if (/^(Anfang|Mitte|Ende)$/.test(tk.w) && next && next.tight && /(zig|ßig)$/.test(next.l)) return null;   // "Anfang sechzig"
      if (g === 'Ei' && tk.start && !det) return null;                                                 // "Ei, wer kommt da?"
      if (tk.w === 'Fluren') return null;                                                              // "die Flur", a field
      if (det && !det.prep && det.at === i - 1 && next && next.tight && !next.start && isCap(next.w) && !POLITE.has(next.w)
        && (c.g && /^(des|eines|[mds]eines|ihres|unseres|unsers)$/.test(det.d) || x === 'f' && c.s && /^(der|einer|[mds]einer|ihrer|unserer)$/.test(det.d))) return null;   // "des Vaters Haus", "der Mutter Antwort"
      if ((g === 'Frau' || g === 'Mann') && !c.s && !c.g && det && POSS.test(det.d)) return null;       // "ihre Männer" are husbands
      if (/^(Schwester|Bruder)$/.test(tk.w) && next && next.tight && !next.start && isCap(next.w) && !look(next.w)) return null;   // "Schwester Olga" is a nurse or a nun
      if (!det || det.prep && det.at === i - 1) { if (c.s && prev && tk.tight && /^(in|auf|unter|außer|zu)$/.test(prev.l) && !BARE.test(tk.l)) return null; }   // "in Fahrt", "außer Atem", "unter Zwang"
      if (g === 'Kleid' && !c.s && !c.g && !(det && (det.d === '#' || PL.has(det.d)))) return null;       // "die Kleider" are clothes
      if (g === 'Arbeit' && !c.s) return null;
      if (/^(dessen|deren)$/.test(prev && tk.tight ? prev.l : '') && c.p && tk.w === 'Namen') return 'name';
      if (/^(Strafe|Feier|Erinnerung|Unterstützung)$/.test(tk.w) && det && det.d === 'zur' || /^(Abschied|Trost|Zeichen)$/.test(tk.w) && det && det.d === 'zum') return null;   // "zur Strafe" is as a punishment
      if (tk.w === 'Namen' && prev && tk.tight && /^(mit|ohne|im)$/.test(prev.l)) return null;
      if (g === 'Treppe' && det && (det.d === '#' || PL.has(det.d))) return null;                        // "drei Treppen hoch"
      if (g === 'Zustand' && !c.s && !c.g) return 'conditions';
      if (/^(Werkzeug|Spielzeug)$/.test(g) && c.s && !(det && SG.has(det.d) && det.d !== 'kein')) return en + 's';             // "teures Werkzeug", "wie Spielzeug"
      if (tk.w === 'Weinen' || g === 'Mann' && c.g && det && POSS.test(det.d)) return null;              // crying; "der Tod ihres Mannes"
      if (g === 'Entfernung' && next && next.tight && /^(der|des|von|sämtlicher|aller)$/.test(next.l)) return null;   // removal
      if (c.s && next && next.l === 'zu' && t[i + 2] && t[i + 2].w === tk.w || i > 1 && t[i - 1].l === 'zu' && t[i - 2].w === tk.w) return null;   // "von Tag zu Tag"
      if (g === 'Zeit' && next && next.l === 'lang') return null;
      if ((!det || det.at === i - 1 && t[i - 1].brk && !t[i - 1].stop) && has(t, ...clause(t, i), /^(hieß|heißt|hieße|hießen|namens|genannt)$/)) return null;   // a name
      if ((!det || det.prep && tk.w !== g) && prev && tk.tight && /em$/.test(prev.l) && !PREP.has(prev.l) && !SG.has(prev.l) && !isCap(prev.w) && c.p && c.p !== c.s) return c.s || null;   // "mit klopfendem Herzen"
      if (g === 'Tag' && next && /^(aus|ein|für)$/.test(next.l)) return null;
      if (g === 'Ende' && prev && prev.l === 'zu') return null;
      if (det && det.d && POSS.test(det.d) && c.s) {
        if (g === 'Frau') return 'wife';
        if (g === 'Mann') return 'husband';
      }
      if (c.s && c.p) {
        const d = det && !det.prep ? det.d : null;
        if (!d) return tk.w !== g && !c.g ? c.p : null;
        if (NOPLURAL.has(c.p)) return SG.has(d) ? c.s : null;
        if (d === '#' || PL.has(d)) return c.p;
        if (SG.has(d)) return c.s;
        if (DIE.has(d)) return x === 'f' ? null : c.p;
        if (DER.has(d)) return x === 'm' ? (tk.w !== g ? null : det.at > 0 && !t[det.at].brk && isCap(t[det.at - 1].w) && !t[det.at - 1].start && look(t[det.at - 1].w) ? null : det.at > 0 && !t[det.at].brk && (/^(viele|einige|mehrere|wenige|einer|keiner|jeder|manche|beide|alle)$/.test(t[det.at - 1].l)) ? c.p : c.s) : c.p;   // "viele der Arbeiter"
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
      const g = W[e][0], flags = W[e][6], next = t[i + 1], tk = t[i];
      let j = i + 1; while (j < t.length && j < i + 4 && !isCap(t[j].w)) j++;
      const thing = j < t.length ? t[j].l : '', [a, b] = part(t, i), det = determiner(t, i), free = !det || det.prep;
      if (g === 'groß' && (!BIG.test(thing) && beforeNoun(t, i) || c['0'] && has(t, a, b, /^(er|sie|ich|du|wir|mann|frau|junge|mädchen|sohn|tochter|.+(ung|heit|keit|schaft|nis))$/))) return null;   // "er war groß" is tall
      if (g === 'dick' && (PERSON.test(thing) || c['0'])) return null;
      if (g === 'böse' && (c['0'] && !beforeNoun(t, i) || !EVIL.test(thing))) return null;                  // "böse sein" is to be angry
      const not = own(CUES.before, g); if (not && c.a && beforeNoun(t, i) && not.split(' ').some(q => q.endsWith('.') ? thing === q.slice(0, -1) : thing.startsWith(q))) return null;
      const only = own(CUES.only, g); if (only && c.a && beforeNoun(t, i) && !only.split(' ').some(q => q[0] === '*' ? thing.includes(q.slice(1)) : thing.startsWith(q))) return null;
      if (/^(krank|lebendig|wach|verliebt|nah)$/.test(g) && beforeNoun(t, i)) return null;                  // "an ill mother", "an alive child"
      if (g === 'gemeinsam' && !/^(arbeit|plan|erklärung|unternehm|projekt|konto|besitz)/.test(thing)) return null;
      if (g === 'recht' && !/^(hand|fuß|arm|auge|ohr|bein|weg|wort|ort|augenblick|knie|daumen|schuh|stiefel|handschuh|ufer|seite|schulter|wange|rand|flügel|hälfte|tür)/.test(thing)) return null;   // "ein rechter Dummkopf", "mir ist es recht"
      if (g === 'richtig' && det && /^k?ein/.test(det.d)) return null;                                   // "ein richtiges Zimmer" is a proper one
      if (g === 'roh' && !/^(fleisch|ei|fisch|gemüse|kartoffel|holz|zwiebel|teig)/.test(thing)) return null;
      if (g === 'laut' && tk.l === 'lauter' && free && !/^stimme$/.test(thing)) return null;             // "lauter Männer"
      if (g === 'voll' && tk.l === 'voller' && free) return null;                                       // "voller Angst"
      if (g === 'lang' && i > a && TIMES.test(t[i - 1].l)) return null;
      if (g === 'einfach' && tk.l === 'einfach' && next && !next.brk && !(i > 0 && t[i - 1].l === 'wie') && !/^(und|oder|genug|für)$/.test(next.l)) return null;   // "blieb einfach zu Hause"
      if (g === 'gleich' && c['0']) return null;                                                       // mostly "at once"
      const attr = beforeNoun(t, i), hasW = re => has(t, a, b, re), nl = next && !next.brk ? next.l : '';
      if (tk.l === 'kurz' && /^(vor|nach|bevor|ehe|nachdem|davor|danach|darauf|und)$/.test(nl)) return null;   // "kurz nach sechs"
      if (g === 'lang' && !det && /^zeit$/.test(thing)) return null;                                      // "lange Zeit glaubte man"
      if (g === 'lang' && PERSON.test(thing)) return null;                                               // tall
      if (g === 'nächst' && det && det.d === 'der' && det.at > 0 && /^eine[rnms]?$/.test(t[det.at - 1].l)) return null;   // "einer der nächsten" is nearest
      if (/^(zweit|dritt|viert|fünft)$/.test(g) && det && /^jede/.test(det.d)) return null;               // every other
      if (g === 'merkwürdig' && (prev(t, i, /(lich|isch)$/) || !attr && dative(t, i))) return null;       // remarkable
      if (g === 'schön' && attr && hasW(/wünsch/)) return null;                                          // "einen schönen Abend"
      if (g === 'verliebt' && hasW(/^(sich|mich|dich|uns|hat|hatte|habe|haben|hatten)$/)) return null;    // fell in love
      if (!attr) {
        if (/^(lustig|heftig|vergangen)$/.test(g)) return null;
        if (g === 'schlecht' && hasW(/^(bisschen|ganz|wieder|plötzlich|richtig)$/)) return null;            // sick
        if (g === 'schön') for (let k = a; k <= b; k++) if (/^(das|es|dies|was|wie)$/.test(t[k].l) && (k < b && SEIN.has(t[k + 1].l) || k > a && SEIN.has(t[k - 1].l) || t[k].l === 'wie' && k + 1 === i)) return null;   // "das ist schön"
        if (g === 'ruhig' && hasW(/^(es|sei|bist|seid|bleib|bleibt|war's|straße|haus|stadt|dorf|wald)$/)) return null;   // quiet
        if (g === 'zufrieden' && hasW(/^(es|das|\w+['’]s)$/)) return null;
        if (/^(schlecht|gut|bekannt|schuldig|recht|teuer|böse|nah|wohl|gleich)$/.test(g) && dative(t, i)) return null;   // "mir ist schlecht"
        if (g === 'bunt' && nl === 'durcheinander' || g === 'frei' && hasW(/^(hals|schultern?|arme?|stirn|rücken|platz|weg|bahn|straße)$/)) return null;
        if (g === 'hoch' && hasW(/^(er|sie|ich|du|wir|mama|papa|mutter|vater|frau|mann|mädchen|junge|bruder|schwester)$/)) return null;   // taller
        if (g === 'glatt' && hasW(/^(straßen?|wege?|boden|bürgersteig)$/)) return null;
        if (g === 'fertig' && hasW(/^(essen|frühstück|kaffee|suppe|mit)$/)) return null;
        if (g === 'groß') { let n = 0, big = 0; for (let k = a; k <= b; k++) if (isCap(t[k].w) && !t[k].start && !POLITE.has(t[k].w)) { n++; if (BIG.test(t[k].l) || PERSON.test(t[k].l)) big++; } if (n && !big) return null; }   // "die Entfernung ist größer"
      }
      let sein = false, verbs = false, [x, y] = [a, b];
      for (let k = a; k <= b; k++) if (k !== i && isVerb(t, k)) verbs = true;
      if (!verbs) [x, y] = clause(t, i);                                                               // "es wurde kalt und dunkel"
      for (let k = x; k <= y; k++) if (k !== i && SEIN.has(t[k].l) && !(t[k].l === 'sein' && k < y && (isCap(t[k + 1].w) || adjEnd(t[k + 1].l)))) {                                   // "er schalt heftig und war grob": the other half of the sentence
        let cut = false; for (let j = Math.min(i, k) + 1; j < Math.max(i, k); j++) if (CONJ.has(t[j].l)) cut = k > i ? j + 1 === k || isCap(t[j + 1].w) || SUBJ.has(t[j + 1].l) || SG.has(t[j + 1].l) || DIE.has(t[j + 1].l) || DER.has(t[j + 1].l) || isVerb(t, j + 1) : has(t, j, i - 1, /^(er|sie|es|ich|du|wir|ihr|man)$/);
        if (!cut) sein = true;
      }
      const nextJoins = next && !next.brk;
      const modifies = nextJoins && (isAdjForm(next.w) || /^ge.+(t|en)$/.test(next.l) && !/^ge(wesen|worden)$/.test(next.l));
      if (g === 'richtig' && c.a && attr) return ANSWER.test(thing) ? c.a : 'right';
      if (c.a && attr) return c.a;
      if (c['0'] && !modifies && !(nextJoins && isCap(next.w) && !POLITE.has(next.w)) && (flags.includes('~') || sein && noneAfter(t, i))) return c['0'];
      if (c.c && !(nextJoins && isCap(next.w)) && (!c.a || sein || (next && next.l === 'als'))) return c.c;
      return null;
    }

    function verb(t, i, e, c) {
      const [g, , , , , , flags] = W[e], prev = t[i - 1], next = t[i + 1];
      const near = s => (prev && !t[i].brk && s.has(prev.l)) || (next && !next.brk && s.has(next.l));
      const [a, b] = clause(t, i);
      const has = f => { for (let k = a; k <= b; k++) if (k !== i && f(t[k].l)) return true; return false; };
      if (g === 'danken' && t[i].l === 'danke' && !(prev && !t[i].brk && prev.l === 'ich')) return (t[i].start || t[i].brk) && (!next || next.brk || next.l === 'für') ? 'thanks' : null;
      if (elsewhere(t, i, g)) return null;
      if (t[i].l === 'geschickt' && !has(l => /^(ha(t|st|be|ben|tte|tten)|wurden?|worden|wird|werden)$/.test(l))) return null;   // skilful
      const said = c.p || c.i || c['3'] || c.n || c['1'], after = t[b + 1];
      if (g === 'sagen' && told(t, i)) return own(TELL, c['1'] && near(set('ich')) ? c['1'] : c['3'] && !c.p ? c['3'] : said);
      if (g === 'sprechen' && own(SAY, said) && (after && /[:,]\s*[»„“"›‚]/.test(after.gap) || t[i].quote && /[«“”"»‹‘]/.test(t[i].gap))) return SAY[said];   // "sprach er: »Komm!«"
      if (g === 'stehen' && (after && (after.quote || after.brk && /^da(ss|ß)$/.test(after.l)) || t[a].quote && /,/.test(t[a].gap) && i - a < 2)) return null;   // "»Kantine«, stand darauf": was written
      if (PLACED.has(g) && drifts(t, i)) return null;                                                  // "kam in Fahrt", "steht außer Frage"
      if (/^(stehen|liegen|bleiben)$/.test(g) && dative(t, i)) return null;                            // "steht dir gut", "blieb ihm nichts"
      if (g === 'lernen' || g === 'kennen') {                                                            // "lernte er, wie so oft, erst spät kennen"
        let x = i, y = i; while (!t[x].stop) x--; while (y + 1 < t.length && !t[y + 1].stop) y++;
        for (let k = x; k <= y; k++) if (k !== i && (g === 'lernen' ? /^kennen/ : /^(ge)?lern/).test(t[k].l)) return null;
      }
      if (g === 'erzählen' && has(l => l === 'man')) return null;                                      // "man erzählte, …"
      if (g === 'zeigen' && has(l => l === 'auf')) return null;                                        // pointed at
      if (g === 'gehen' && !has(l => /^(in|ins|nach|zu|zum|zur|durch|über|auf|aus|an|ans|von|vom|bis|hinter|neben|unter|vor|um|hause|heim|weg)$/.test(l))) return null;   // went somewhere; a clock or a shop "geht" too
      if (g === 'sehen' && !seesSomething(t, i)) return null;
      if (g === 'sehen' && aims(t, i, LOOK) || g === 'hören' && aims(t, i, HARK)) return null;
      if (g === 'suchen' && !has(l => l === 'nach')) return null;                                      // "suchte ihn" is not "searched him"
      if (g === 'gehen' && next && next.l === 'das' && !next.brk && !(t[i + 2] && isCap(t[i + 2].w))) return null;   // "so geht das nicht"
      if (g === 'bekommen') for (let k = a; k < b; k++) if (t[k].l === 'zu' && /^(hören|sehen|essen|trinken|spüren|fassen|kaufen|lesen)$/.test(t[k + 1].l)) return null;
      if (!c.n || c.p || c.i) {           // finite: "sah … aus" is not "saw"
        if (split(t, i, c, g)) return null;
      }
      if ((flags.includes('r') || RMORE.has(g)) && reflexive(t, ...part(t, i))) return null;
      if (flags.includes('e') && (near(set('es')) || prev && !t[i].brk && /^(das|dies|alles)$/.test(prev.l) && g !== 'finden' && g !== 'zeigen')) return null;
      if (ZU.has(g) && zuInf(t, i)) return null;
      if (g === 'bekommen' || g === 'erhalten') for (const k of [b, partEnd(t, i)]) if (k > i && !isCap(t[k].w) && (/^(ab|an|auf|aus|bei|dar|ein|her|hin|los|mit|nach|über|um|vor|weg|zu|zurück)?ge..+(t|en)$/.test(t[k].l) || (look(t[k].l) || []).some(x => x[1].n))) return null;   // "bekam einen Streich gespielt"
      if (g === 'sehen' && has(l => /^un?gern$/.test(l))) return null;                                 // "sah es gern" is liked it
      if (g === 'verstehen' && near(set('es'))) return null;                                          // "verstand es, zu …"
      if (g === 'gehen' && has(l => /^(verloren|kaputt|unter|zugrunde)$/.test(l))) return null;
      if (g === 'schließen' && has(l => /^(aus|daraus|hieraus|woraus)$/.test(l))) return null;        // "schloss daraus" is "concluded"
      if (g === 'kosten' && !has(l => PRICE.test(l))) return null;
      if (flags.includes('b') && has(l => /^(stehen|sitzen|liegen|übrig)$/.test(l))) return null;
      if (/^(stehen|sitzen|liegen)$/.test(g) && has(l => /^(bleib|blieb|geblieben)/.test(l))) return null;
      if (g === 'bleiben' && prev && !t[i].brk && /^(vor|er|ver|be|ge|unver|unbe|unge).+(en|t)$/.test(prev.l) && !NOTVERB.has(prev.l)) return null;   // "vorbehalten bleiben"
      if ((g === 'bemerken' || g === 'schließen') && (t[i].quote || t[i].start && prev && /[«“”"]/.test(t[i].gap))) return null;   // "…«, bemerkte er" is "remarked"
      if (/^(stehen|liegen|sehen)$/.test(g) && c.i && has(l => /^(lass|laß|läss|läß|ließ)/.test(l))) return null;   // "ließ ihn stehen"
      if (g === 'kennen' && has(l => /^(ge)?lern/.test(l))) return null;
      const start = isCap(t[i].w);
      if (c['1'] && c['3']) return near(set('ich')) ? c['1'] : near(PRON3) ? c['3'] : null;
      if (c['1']) return near(set('ich')) ? c['1'] : null;
      if (c['3'] && start && next && !next.brk && !isCap(next.w) && !/^(er|sie|es|man|der|die|das|jemand|niemand|denn|k?eine?|[mds]eine?|ihre?|unsere?|diese[rs]?|jede[rs]?)$/.test(next.l)) return null;   // "Kommt rein!"
      if (c['3']) return near(set('ihr du')) ? null : c['3'];
      if (c.i) return start && !(next && next.tight && /^(Sie|wir|sie)$/.test(next.w)) ? null : c.i;
      return c.p || c.n || null;
    }

    function other(t, i, e, c) {
      const g = W[e][0], next = t[i + 1];
      if (g === 'sehr') return next && !next.brk && !isCap(next.w) && (isAdjForm(next.w) || own(F, next.w) || /(ig|lich|isch|bar|sam|voll|los|end)(e|en|er|es|em)?$/.test(next.l)) ? c['0'] : null;
      const prev = t[i - 1], pl = prev && !t[i].brk ? prev.l : '', nl = next && !next.brk ? next.l : '';
      if (g === 'immer') { const f = next && own(F, next.w); if (nl === 'wieder' || nl === 'noch' || pl === 'noch' || nl === 'mehr' || (f && f.some(x => x[1].c))
        || /^(weiter|fort|zu)$/.test(nl) || /^(für|was|wer|wo|wie|wann|wen|wem|wohin|welche[rsnm]?)$/.test(pl) || nl && !isCap(next.w) && /...(er|ere|eren|erer|eres|erem)$/.test(nl) && !NOCOMP.has(nl)) return null; }   // "immer häufiger", "für immer"
      if (g === 'wieder') for (let k = i + 1; k <= partEnd(t, i); k++) if (UPDOWN.test(t[k].l) || t[k].l === 'nach' && k < t.length - 1 && /^(oben|unten|vorn|hinten|draußen)$/.test(t[k + 1].l)) return null;   // back up, back out
      if (g === 'wieder' && (nl === 'heim' || partEnd(t, i) === i && has(t, ...part(t, i), /^(komm|kam|käm)/))) return null;   // "kam wieder" is came back
      if (g === 'wieder' && (pl === 'immer' || pl === 'und' && i > 1 && t[i - 2].l === 'hin')) return null;
      if (g === 'bald' && t.some((x, k) => k !== i && x.l === 'bald' && Math.abs(k - i) < 14)) return null;   // "bald lachte sie, bald weinte sie"
      if (g === 'oft' && pl === 'so') return null;
      if (g === 'alles' && /^(in|andere)$/.test(nl)) return null;
      if (g === 'wo' && /^(jetzt|nun|tage?|zeit)$/.test(i > 0 ? t[i - 1].l : '')) return null;               // "jetzt, wo" is now that
      if (g === 'selten' && next && !next.brk && isAdjForm(next.w)) return null;                          // "selten schön"
      if (g === 'selten' && !nl && has(t, ...clause(t, i), /^(ist|sind|war|waren|sei|wird|werden|wurde)$/)) return null;
      if (g === 'heute' && pl === 'von' && nl === 'auf') return null;                                   // "von heute auf morgen"
      if (/^(wer|wo)$/.test(g) && (nl === 'immer' || i + 2 < t.length && !t[i + 1].brk && SUBJ.has(nl) && t[i + 2].l === 'immer')) return null;   // whoever, wherever
      if (g === 'immer' && (nl === 'wenn' || next && next.l === 'wenn' || i > 1 && /^(wo|was|wer|wie|wann)$/.test(t[i - 2].l) && SUBJ.has(pl))) return null;
      if (g === 'ohne' && nl === 'weiteres') return null;
      if (/^(links|rechts)$/.test(g) && has(t, ...clause(t, i), /^(lass|laß|läss|läß|ließ)/)) return null;
      if (g === 'heute' && /^(abend|nacht|morgen|früh|mittag|nachmittag|vormittag)$/.test(nl)) return null;   // tonight, this morning
      if (/^(halb|(drei|ein)?viertel)$/.test(pl)) return null;                                                                  // "halb sieben" is half past six
      if (g === 'alles' && next && next.tight && isCap(next.w)) return null;     // "alles Gute"
      if (g === 'alles' && /^(das|dies|dem|all)$/.test(pl)) return null;
      if (g === 'acht' && /^(geben|gab|gibt|haben|außer|nehmen)$/.test(nl || pl)) return null;
      if (g === 'zusammen' && partEnd(t, i) === i) return null;
      if (g === 'muss' || /^k(ann|onnte)/.test(g)) {
        const [a, b] = clause(t, i), z = partEnd(t, i);
        if (g === 'muss' && !(z > i && infinitive(t, z) || b > i && infinitive(t, b) || i > a && infinitive(t, i - 1) || b > i + 1 && infinitive(t, b - 1))) { let inf = false; for (let k = a; k <= b; k++) if (k !== i && infinitive(t, k)) inf = true; if (!inf) return null; }   // "ich muss weg"
        if (g === 'muss') { for (let k = a; k <= b; k++) if (/^(nicht|kein(e|em|en|er|es)?)$/.test(t[k].l)) return null; }                         // "muss nicht" is not "must not"
        else {
          if (!(z > i && infinitive(t, z) || b > i && infinitive(t, b) || i > a && infinitive(t, i - 1))) return null;                             // "er kann Französisch"
          if (g !== 'kann') for (let k = a + 1; k <= b; k++) if (/^(haben|sein)$/.test(t[k].l) && k !== i && (/^ge.+(t|en)$/.test(t[k - 1].l) || (look(t[k - 1].l) || []).some(x => x[1].n))) return null;   // "konnte gesehen haben"
        }
      }
      return c['0'];
    }

    function resolve(t, i) {              // -> [word number, English text] or null
      const tk = t[i];
      if (tk.w.length < 2 || tk.w === tk.w.toUpperCase()) return null;
      let list = look(tk.w), low = false;
      if (!list && tk.start && isCap(tk.w)) { list = look(tk.l); low = true; }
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
