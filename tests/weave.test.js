/* node tests/weave.test.js – German sentences with traps, and what should come out */
const { Weaver, plan } = require('../weave.js'), W = Weaver(require('../words.de-en.json')), assert = require('assert');
const T = `Seine Frau war müde, aber sie wollte noch das Buch lesen. => Seine [wife] war [tired], aber sie wollte noch das [book] [read].
Frau Berger sah sehr glücklich aus, als ihr Mann nach Hause kam. => Frau Berger sah [very] glücklich aus, als ihr [husband] nach Hause [came].
Die Mädchen lachten, und das Mädchen am Fenster weinte leise. => Die [girls] [laughed], und das [girl] am [window] [cried] [quietly].
Er kaufte drei Fenster und eine alte Lampe für die Wohnung. => Er [bought] [three] [windows] und eine [old] [lamp] für die [flat].
Herr Wolf und Peter Stein warteten vor dem Bahnhof auf den Zug. => Herr Wolf und Peter Stein [waited] vor dem [station] auf den Zug.
Im Wald sah er einen Wolf, der langsam über die Wiese lief. => Im [forest] [saw] er einen [wolf], der [slowly] über die [meadow] [ran].
Ich weiß nicht, wo der Schlüssel liegt. Er weiß es auch nicht. => Ich [know] nicht, [where] der [key] [lies]. Er [knows] es auch nicht.
Das weiße Haus war weiß, und der Schnee war kalt. => Das [white] [house] war weiß, und der [snow] war [cold].
Ein schöner Tag! Dieser Tag ist schöner als gestern. => Ein [beautiful] [day]! Dieser [day] ist [more beautiful] als [yesterday].
Es ging um viel Geld, und es kam ganz anders. => Es ging um viel [money], und es kam ganz anders.
Sie lernte ihn in Paris kennen und verliebte sich sofort. => Sie lernte ihn in Paris kennen und verliebte sich [immediately].
Vor zwanzig Jahren lebte hier ein alter König mit seinen drei Söhnen. => Vor [twenty] [years] [lived] [here] ein [old] [king] mit seinen [three] [sons].
Den Lehrern war kalt, und den Lehrer kannte niemand. => Den [teachers] war [cold], und den [teacher] [knew] [nobody].
Sie hat den Brief vergessen, weil sie ihn vergessen wollte. => Sie hat den [letter] vergessen, [because] sie ihn vergessen wollte.
Immer wieder dachte er an das Meer, und es wurde immer dunkler. => Immer wieder [thought] er an das [sea], und es wurde immer [darker].
Die Liebe ist stark. Ich liebe dich. Meine liebe Mutter! => Die [love] ist [strong]. Ich [love] dich. Meine liebe [mother]!
Der Junge gab dem Jungen einen Apfel, die Jungen aßen ihn. => Der [boy] gab dem [boy] einen [apple], die [boys] [ate] ihn.
Alles war still. Niemand sprach. Plötzlich schrie jemand. => [Everything] war [quiet]. [Nobody] [spoke]. [Suddenly] [screamed] [someone].
Das Eis war aus Eisen, der Reis war für die Reise. => Das [ice] war aus Eisen, der [rice] war für die [journey].
Er blieb stehen und blieb dann im Dorf. => Er blieb stehen und blieb dann im [village].
Die Tauben flogen über das Dach, der taube Mann hörte nichts. => Die [pigeons] [flew] über das [roof], der [deaf] [man] [heard] [nothing].
Der Mensch ist frei, und die Menschen auf der Straße wissen das. => Der [person] ist [free], und die [people] auf der [street] [know] das.
Die Hochzeit fand im Mai statt. => Die [wedding] fand im [May] statt.
Das Reisen ist schön, die Reisen sind lang. => Das Reisen ist [beautiful], die [journeys] sind [long].
Ihr Haar war nass vom Regen. => Ihr [hair] war [wet] vom [rain].`.split('\n');
let bad = 0;
for (const l of T) { const [a, b] = l.split(' => '), r = W.weave(a); if (r !== b) { bad++; console.log('expected ' + b + '\n     got ' + r + '\n'); } }
// One word per sentence: it must stay German ("keep") or turn into exactly this English form.
const traps = require('./traps.json');
for (const [de, word, want] of traps) { const h = W.scan(de).filter(k => k.de === word), got = h.length ? h.map(k => k.en).join('|') : 'keep'; if (got.toLowerCase() !== want.toLowerCase()) { bad++; console.log(`${word}: expected ${want}, got ${got}\n     ${de}\n`); } }
// Every line in cues.js must belong to a noun of the word file.
const cues = require('../cues.js'), nouns = new Set(W.words.filter(w => w[2] === 'n').map(w => w[0]));
for (const k of ['idioms', 'meanings', 'needs']) for (const g in cues[k]) if (!nouns.has(g)) { bad++; console.log('cues.js: no such noun: ' + g); }
const s = [[W.scan('Der Hund sah die Katze. Die Katze sah den Hund.')], [W.scan('Der Hund schlief im Haus.')]], id = g => W.words.findIndex(w => w[0] === g);
const p = plan(s, { known: new Set([id('Hund')]), off: new Set([id('Katze')]), level: 1, pace: 14, words: W.words });
assert.deepStrictEqual(p[id('Hund')], [0, 0, 0]); assert(!(id('Katze') in p)); assert(p[id('sehen')][2] === 1);
console.log(bad ? bad + ' wrong' : T.length + traps.length + ' sentences fine'); process.exit(bad ? 1 : 0);
