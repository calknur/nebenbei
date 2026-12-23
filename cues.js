/* Nebenbei – when a noun means something else than its English word in the word file.
   weave.js leaves the noun in German when a line here fits. Drafted with Gemini, picked by hand.

   idioms    noun: phrase, phrase …   every cue of a phrase (joined by +) must stand in the same clause.
   meanings  noun: cue cue …          one word in the sentence that begins like a cue is enough.
                                      "*cue" may also stand inside a word: "*fenster" finds "Küchenfenster".
   needs     noun: word word …        without one of these words in the sentence the noun stays German.

   A cue in idioms: the beginning of a word ("drück", also "gedrückt"). "voll." is exactly that word.
   "^zur." is the word directly before the noun. "a/b" is one or the other. "auf~bind" is a separable verb, together or apart: "aufgebunden", "bindet … auf".
   Verb stems listed in "stems" bring their other vowels along: "komm" also finds "kam". */
(function (root) {
  'use strict';
  const stems = {
    beiß: 'beiß/biss/biß', biet: 'biet/bot', bind: 'bind/band/bund', brech: 'brech/brich/brach/broch', ergreif: 'ergreif/ergriff', ess: 'ess/iss/iß/aß', fahr: 'fahr/fähr/fuhr',
    fall: 'fall/fäll/fiel', fass: 'fass/faß', fress: 'fress/friss/fraß', geb: 'geb/gib/gab', geh: 'geh/ging/gang', greif: 'greif/griff', hau: 'hau/hieb', häng: 'häng/hing',
    komm: 'komm/kam/käm', kriech: 'kriech/kroch', lauf: 'lauf/läuf/lief', lieg: 'lieg/lag/leg', nehm: 'nehm/nimm/nahm/nomm', pfeif: 'pfeif/pfiff', renn: 'renn/rann', saug: 'saug/sog',
    schaff: 'schaff/schuf', schieb: 'schieb/schob', schieß: 'schieß/schoss/schoß', schlag: 'schlag/schläg/schlug', schreib: 'schreib/schrieb', steh: 'steh/stand/ständ', steig: 'steig/stieg',
    stoß: 'stoß/stöß/stieß', trag: 'trag/träg/trug', treib: 'treib/trieb', versteh: 'versteh/verstand', wachs: 'wachs/wächs/wuchs', wasch: 'wasch/wäsch/wusch', werf: 'werf/wirf/warf/worf',
    zerbrech: 'zerbrech/zerbrich/zerbrach/zerbroch'
  };
  const idioms = {
    Abend: '^heute., ^zu.', Affe: 'zum.+mach', Anzug: 'gewitter+im., sturm+im.', Arm: 'unter.+greif, auf.+nehm', Auge: 'ins.+fall, ins.+fass, vor.+führ, unter.+vier., ein.+werf, zu~drück, groß+mach, blau+davon~komm',
    Bahnhof: 'nur.+versteh', Bein: 'auf.+die.+komm, auf.+die.+stell, ^ein.+stell, eigen+steh, mach, mark, hand+nehm', Besen: 'fress', Bett: 'hüt', Brief: 'siegel', Brust: 'sich.+in.+werf', Bär: 'auf~bind',
    Dach: 'fach., aufs.+steig', Daumen: 'drück, halt/hielt', Eisen: 'zum.+alten.', Elefant: 'mück', Fahrt: 'in.+komm', Faust: 'auf.+eigen', Fell: 'ohr+über.', Finger: 'saug, lang+mach',
    Flucht: 'ergreif, schlag', Frage: 'in.+komm, in.+stell, außer.', Fuß: 'fass, freiem., großem.+leb, gutem.+steh, gespannt', Gedanke: 'mach', Gefahr: 'lauf', Glocke: 'groß+häng', Gras: 'ins.+beiß',
    Haar: 'zu.+berge, in.+den.+lieg, herbei~zieh/zog, kein+gut', Hals: 'über.+kopf, voll', Hand: 'auf.+der.+lieg, ins.+feuer', Hase: 'pfeffer, gute.+nacht', Haut: 'aus.+fahr, heil, steck',
    Herz: 'sich.+fass, stein+vom., ans.+leg, ans.+wachs', Hose: 'voll., in.+die.+geh', Hund: 'auf.+den.+komm, begrab', Hut: '^der.+auf., unter.+einen.', Kapitel: 'für.+sich.', Katze: 'sack',
    Kirsche: 'gut.+ess', Knie: 'übers.', Kopf: 'zerbrech, hals+über., wachs, wasch, zu~sag, kragen, vor.+stoß', Korb: 'geb, hol, bekomm/bekam', Kragen: 'platz, an.+geh, kopf', Kreuz: 'zu.+kriech', Kuh: 'vom.+eis.',
    Laden: 'schmeiß', Land: '^an., ^ans., ^aufs., ^dem.+auf.', Licht: 'hinters.', Linie: 'in.+erster., auf.+ganz', Loch: 'pfeif', Löffel: 'ab~geb', Lüge: 'straf', Meinung: 'geig', Mittag: '^zu.',
    Mund: 'auf.+gefallen., über.+fahr, voll.+nehm, stopf, verbrenn/verbrann, nach.+dem.+red', Nacht: '^heute.', Nagel: 'häng', Nase: 'voll., vorn., hoch.+trag, tanz, bind, herum~führ, an.+führ',
    Ohr: 'spitz, steif, beid+über., übers., hinter.+schreib, faustdick', Pfeife: 'tanz', Pfeffer: 'wachs', Rand: 'band.', Rauch: 'schall', Rechnung: 'trag, strich', Regen: 'trauf', Reihe: 'tanz', Rücken: 'in.+den.+fall, stärk',
    Sand: 'verlauf/verlief', Satz: '^einem.+mit.', Schatten: 'in.+stell, eigen+spring/sprang/sprung', Schatz: '^mein.', Schuh: 'schieb, drück', Schule: 'mach', Schulter: 'auf.+leichte.', Schwein: 'gehabt., ^kein.',
    Seele: 'aus.+sprech/sprich/sprach', Sorge: 'trag', Spiel: 'auf.+dem.+steh, ^aufs., ^im.', Spitze: 'auf.+treib', Sprache: '^zur.', Staat: 'mach', Staub: 'aus.+dem.+mach', Suppe: 'versalz', Stein: 'roll, brett, schwör/schwor',
    Stirn: 'biet', Stuhl: 'zwischen.+zwei.', Tag: 'an.+den.+leg, in.+den.+hinein.', Teil: 'zum., nehm', Teufel: 'küche', Theater: 'mach', Tisch: 'reinen., unter.+fall', Tinte: 'in.+sitz/saß/säß', Topf: 'einen.+werf',
    Tür: 'zwischen.+angel, ein~renn', Vogel: 'ab~schieß, ^einen.+hab/hat', Waffe: 'streck', Wasser: '^ins.+fall', Weg: 'leit, über.+trau, aus.+räum', Wein: '^reinen.', Welt: '^zur., schaff', Wind: 'in.+schlag', Wolke: 'aus.+fall',
    Wort: 'ins.+fall, ergreif, führ, ab~schneid/schnitt', Wurm: 'drin.', Wurst: 'um.+geh, mir./dir./ihm./ihr./uns./euch./ihnen.', Zahn: 'auf.+fühl, zu~leg, haar', Zaun: 'streit+brech', Zeit: '^zur.', Ärmel: 'schüttel+aus.'
  };
  const meanings = {
    Aufzug: 'theater bühne szene drama lustspiel seltsam lächerlich festlich feierlich komisch', Ball: 'tanz tänz walzer orchester *ballkleid masken eingeladen', Bauer: 'schach *käfig kanarien',
    Bild: 'schlagzeile kiosk', Brunnen: 'plätscher statue marmor springbrunn', Brust: 'säugling busen stillte', Eis: 'vanill schoko waffel eisdiele', Fleisch: 'sünd leib wunde', Flucht: 'zimmern gemächer',
    Flügel: '*klavier tasten *konzert akkord sonat salon pianist *musik melod', Fliege: 'anzug hemd frack seiden', Drache: 'papier steigen bunt', Flur: 'feld wiese acker saat', Fuchs: 'hase sattel zügel ritt reiter hengst stute trab galopp', Gehalt: 'alkohol prozent',
    Geschichte: 'mittelalter altertum weltgesch lehrbuch', Gesicht: 'vision prophet', Gewalt: 'vollmacht elterlich väterlich göttlich höhere', Hals: 'halsschmerz heiser kratzt kloß', Heft: '*schwert dolch kling degen säbel',
    Hof: 'könig kaiser fürst herzog majestät residenz hofdame audienz pacht', Kamin: 'schlot ruß schornstein', Kreis: 'landrat bezirk', Kreuz: 'trumpf karo skat rückenschmerz',
    Krone: '*baum eiche buche linde wipfel laub gulden heller taler bezahl kostet', Kunde: 'botschaft froh verbreit überbrach', Laden: '*fenster klapper verriegel', Mannschaft: '*schiff *boot kapitän matros anker',
    Maschine: 'pilot flughafen landebahn cockpit propeller absturz passagier getippt tippte farbband', Mutter: 'schraub bolzen gewinde', Partei: 'mieter hausflur', Pfeife: 'schrill schaffner lokomotiv triller polizist',
    Prüfung: 'schicksal gottes', Reis: 'besen *zweig pfropf', Rezept: 'arzt ärzt doktor apothek verschr medizin', Rock: '*musik *konzert gitarre', Satz: 'sprang springt sprung symphon sinfon sonat',
    Schatz: 'küss kuss geliebt verliebt', Schiff: 'altar kanzel orgel gewölb', Schuss: 'kaffee cognac kognak', Spiegel: 'ausgabe blätter redakt journalist artikel zeitschrift', Spitze: 'bluse saum schleier haube seide klöppel kleid taschentuch',
    Stern: 'redakt zeitschrift', Stimme: 'abstimm mehrheit parlament stimmzettel wähler kandidat', Stück: 'theater bühne aufführ aufgeführt schauspiel premiere publikum', Stunde: 'unterricht latein *klavier schwänz',
    Tasche: 'mantel jacke hose weste kittel schürze uniform steck zog griff hand hände rock', Witz: 'geistreich fein scharf', Turm: 'schach', Umschlag: 'fieber wunde krank arzt feucht schwoll geschwollen', Versuch: 'labor physik chemi experiment mikroskop',
    Welt: '*zeitung redakt kiosk', Zeit: 'redakt kiosk', Ziel: 'reise fahrt fahren fuhr wander kilometer bahnhof'
  };
  // A skirt only next to a woman: in older books "der Rock" is a man's coat.
  const needs = { Rock: 'ihr ihre ihrem ihren ihres frau mädchen mutter tochter schwester fräulein magd dame witwe großmutter tante königin prinzessin' };
  const api = { stems, idioms, meanings, needs };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NB = Object.assign(root.NB || {}, { cues: api });
})(typeof self !== 'undefined' ? self : this);
