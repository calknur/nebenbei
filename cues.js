/* Nebenbei – when a noun means something else than its English word in the word file.
   weave.js leaves the noun in German when a line here fits. Drafted with Gemini, picked by hand.

   idioms    noun: phrase, phrase …   every cue of a phrase (joined by +) must stand in the same clause.
   meanings  noun: cue cue …          one word in the sentence that begins like a cue is enough.
                                      "§cue" may stand inside any word of the whole paragraph.
                                      "*cue" may also stand inside a word: "*fenster" finds "Küchenfenster".
   phrases   verb: phrase, phrase …   the same for verbs.
   before    adjective: noun …        before a noun that begins like this the adjective stays German.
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
    Bahnhof: 'nur.+versteh', Bein: '^den.+auf., auf.+die.+komm, auf.+die.+stell, ^ein.+stell, eigen+steh, mach, mark, hand+nehm', Besen: 'fress', Bett: 'hüt', Brief: 'siegel', Brust: 'sich.+in.+werf', Bär: 'auf~bind',
    Dach: 'fach., aufs.+steig', Daumen: 'drück, halt/hielt', Eisen: 'zum.+alten.', Elefant: 'mück', Fahrt: 'in.+komm', Faust: 'auf.+eigen', Fell: 'ohr+über.', Finger: 'saug, lang+mach',
    Flucht: 'ergreif, schlag', Frage: 'in.+komm, in.+stell, außer.', Fuß: 'fass, freiem., großem.+leb, gutem.+steh, gespannt', Gedanke: '^in., mach', Gefahr: 'lauf', Glocke: 'groß+häng', Gras: 'ins.+beiß',
    Haar: 'zu.+berge, in.+den.+lieg, herbei~zieh/zog, kein+gut', Hals: 'über.+kopf, voll', Hand: '^linker., ^rechter., ^zur., auf.+der.+lieg, ins.+feuer', Hase: 'pfeffer, gute.+nacht', Haut: 'aus.+fahr, heil, steck',
    Herz: 'klopf, ^schwerem.+mit., ^übers., ^von., sich.+fass, stein+vom., ans.+leg, ans.+wachs', Hose: 'voll., in.+die.+geh', Hund: 'auf.+den.+komm, begrab', Hut: '^der.+auf., unter.+einen.', Kapitel: 'für.+sich.', Katze: 'sack',
    Kirsche: 'gut.+ess', Knie: 'übers.', Kopf: 'eigen, zerbrech, hals+über., wachs, wasch, zu~sag, kragen, vor.+stoß', Korb: 'geb, hol, bekomm/bekam', Kragen: 'platz, an.+geh, kopf', Kreuz: 'zu.+kriech', Kuh: 'vom.+eis.',
    Laden: 'schmeiß', Land: 'flach, eben., ^stück., ^übers., ^an., ^ans., ^aufs., ^dem.+auf.', Licht: 'hinters.', Linie: 'in.+erster., auf.+ganz', Loch: 'pfeif', Löffel: 'ab~geb', Lüge: 'straf', Meinung: 'geig', Mittag: '^zu.',
    Mund: 'auf.+gefallen., über.+fahr, voll.+nehm, stopf, verbrenn/verbrann, nach.+dem.+red', Nacht: '^heute.', Nagel: 'häng', Nase: 'voll., vorn., hoch.+trag, tanz, bind, herum~führ, an.+führ',
    Ohr: 'spitz, steif, beid+über., übers., hinter.+schreib, faustdick', Pfeife: 'tanz', Pfeffer: 'wachs', Rand: 'band.', Rauch: 'schall', Rechnung: 'trag, strich', Regen: 'trauf', Reihe: '^der.+an., ^der.+nach., tanz', Rücken: 'in.+den.+fall, stärk',
    Sand: 'verlauf/verlief', Satz: '^einem.+mit.', Schatten: '^im., in.+stell, eigen+spring/sprang/sprung', Schatz: '^mein.', Schuh: 'schieb, drück', Schule: 'mach', Schulter: 'auf.+leichte.', Schwein: 'gehabt., ^kein.',
    Seele: 'aus.+sprech/sprich/sprach', Sorge: 'trag', Spiel: 'auf.+dem.+steh, ^aufs., ^im.', Spitze: '^der.+an., auf.+treib', Sprache: '^zur.', Staat: 'mach', Staub: 'aus.+dem.+mach', Suppe: 'versalz', Stein: 'roll, brett, schwör/schwor',
    Stirn: 'biet', Stuhl: 'zwischen.+zwei.', Tag: 'an.+den.+leg, in.+den.+hinein.', Teil: 'zum., nehm', Teufel: 'küche', Theater: 'mach', Tisch: '^nach., ^bei., reinen., unter.+fall', Tinte: 'in.+sitz/saß/säß', Topf: 'einen.+werf',
    Tür: 'zwischen.+angel, ein~renn', Vogel: 'ab~schieß, ^einen.+hab/hat', Waffe: 'streck', Wasser: '^ins.+fall', Weg: '^am., ^seines., mach+auf., ^steil, ^schmal, leit, über.+trau, aus.+räum', Wein: '^reinen.', Welt: '^zur., schaff', Wind: 'in.+schlag', Wolke: 'aus.+fall',
    Wort: 'ins.+fall, ergreif, führ, ab~schneid/schnitt', Wurm: 'drin.', Wurst: 'um.+geh, mir./dir./ihm./ihr./uns./euch./ihnen.', Zahn: 'auf.+fühl, zu~leg, haar', Zaun: 'streit+brech', Zeit: '^letzt, ^erst, ^zur.', Ärmel: 'schüttel+aus.', Gewalt: '^mit., ^der.+in., ^aller.', Stadt: '^klein', Feuer: 'zigar, pfeife, bat., bitte', Besuch: 'hab/hat, bekomm/bekam', Wunder: '^kein.', Höhe: '^der.+von., ^der.+in., ^die.+in.', Ordnung: '^in.', Frau: '^zur., ^eine.+hab/hat, kinder., ^gnädig', Nachricht: '^gut, ^schlecht, ^neu, ^letzt, ^den.+in., fernseh, radio', Stück: 'weit',
    Fleisch: '^im.',
    Leben: '^am., ^ums.',
    Mann: '^zum.',
    Haus: '^von.',
    Kraft: '^in.',
    Mitte: '^ihrer., ^unserer., ^eurer.',
    Ort: '^im.',
    Ehre: '^in.'
  };
  // Verbs in phrases where their English word would be wrong: "Atem holen", "Platz nehmen".
  const phrases = {
    nehmen: 'schwer., leicht., krumm., platz., ende., anspruch., schaden., anstoß., übel., stellung., acht., kauf.', holen: 'atem, luft.', zählen: 'jahre, zu.+den., zum., zur.', fallen: 'schuss, schuß, wort, name, schwer., leicht., es., ohnmacht',
    kommen: 'zuschulden., darauf., drauf., dahinter., dazu., davon., zustande., abhanden., zur.+welt/ruhe/sprache, ums.+leben., zu.+sich., in.+frage., auf.+gedanke/idee',
    gewinnen: 'zeit., eindruck, vertrauen, fassung, abstand, höhe., bedeutung, oberhand, überzeugung, herz, boden., kraft, einfluss, einfluß, übersicht, einsicht, gestalt',
    liegen: 'daran., nahe., fern., sinn.', bleiben: 'nichts., zeit., wahl.', brauchen: 'stunde, minute, tage., woche, monat, jahre., lange.',
    bringen: 'ums.+leben., zur.+welt., fertig., übers., über.+sich., zum.+lachen/schweigen/weinen/stehen, in.+ordnung/gefahr/verlegenheit/bewegung, zustande., es.+zu.',
    stehen: 'auf.+seite., es., zeitung, brief, buch, zettel, schild, liste, geschrieben, text, bibel, akte, papier, artikel, verfügung, sinn., fest., frage., rede., verdacht',
    schließen: 'auf.+lass/laß/läss/läß/ließ, freundschaft, frieden, vertrag, arm, herz, ehe., bund, bündnis, bekanntschaft', helfen: 'nichts., alles., wenig.', erscheinen: 'ihm., mir., dir., uns., ihnen., buch, zeitung, heft',
    laufen: 'fuß., fuss., film, gefahr, radio, fernseh, geschäft, nase, gut., schlecht., schief., band., motor, maschine, wasser, tränen, schauer, uhr., prozess, alles.',
    gehen: 'atem, puls, geschäft, laden., uhr., wind., fenster.+auf., es., erfüllung, gut., schlecht., besser., schief., vor.+sich., zu.+ende., zur.+neige, nahe.', erkennen: 'zu.+geb',
    erhalten: 'gleichgewicht, leben., frieden',
    bekommen: 'gesicht.+zu.'
  };
  // An adjective before one of these nouns: "schönen Dank", "helles Haar", "falscher Bart".
  const before = {
    schön: 'mann männer herr knabe kerl bursche dank gruß grüße bescherung', hoch: 'feiertag aufregung maß grad alter gestalt mann frau herr fest tier stiefel schuhe baum bäume', hell: 'haar haut freude stimme bier', falsch: 'zahn zähne bart name pass haar geld freund wimper',
    vergangen: 'weihnacht nacht woche jahr monat sommer winter sonntag', stark: 'hunger durst regen schnee verkehr rauch dampf husten frost nebel schmerz erkältung fieber', leise: 'hoffnung ahnung zweifel verdacht',
    tief: 'verbeugung nacht winter wolke', lustig: 'gesellschaft feuer witwe', glücklich: 'zufall umstand umständ reise',
    letzt: 'grund ende',
    spannend: 'narbe haut stirn'
  };
  const meanings = {
    Aufzug: 'theater bühne szene drama lustspiel seltsam lächerlich festlich feierlich komisch', Ball: 'tanz tänz walzer orchester *ballkleid masken eingeladen', Bauer: 'schach *käfig kanarien',
    Bild: 'schlagzeile kiosk', Brunnen: 'plätscher statue marmor springbrunn', Brust: 'säugling busen stillte', Eis: 'vanill schoko waffel eisdiele', Fleisch: 'sünd leib wunde', Flucht: 'zimmern gemächer',
    Flügel: '*klavier tasten *konzert akkord sonat salon pianist *musik melod', Fliege: 'anzug hemd frack seiden', Drache: 'papier steigen bunt', Flur: 'feld wiese acker saat', Fuchs: 'hase sattel zügel ritt reiter hengst stute trab galopp', Gehalt: 'alkohol prozent',
    Geschichte: 'mittelalter altertum weltgesch lehrbuch', Gesicht: 'vision prophet', Gewalt: 'vollmacht elterlich väterlich göttlich höhere', Hals: 'halsschmerz heiser kratzt kloß', Heft: '*schwert dolch kling degen säbel',
    Hof: 'bauer knecht vieh magd erbe könig kaiser fürst herzog majestät residenz hofdame audienz pacht', Kamin: 'schlot ruß schornstein', Kreis: 'landrat bezirk', Kreuz: 'trumpf karo skat rückenschmerz',
    Krone: '*baum eiche buche linde wipfel laub gulden heller taler bezahl kostet', Kunde: 'botschaft froh verbreit überbrach', Laden: '*fenster klapper verriegel', Mannschaft: '*schiff *boot kapitän matros anker',
    Maschine: 'pilot flughafen landebahn cockpit propeller absturz passagier getippt tippte farbband', Mutter: 'schraub bolzen gewinde', Partei: 'mieter hausflur', Pfeife: 'schrill schaffner lokomotiv triller polizist',
    Prüfung: 'schicksal gottes', Reis: 'besen *zweig pfropf', Rezept: 'arzt ärzt doktor apothek verschr medizin', Rock: '*musik *konzert gitarre', Satz: 'sprang springt sprung symphon sinfon sonat',
    Schatz: 'küss kuss geliebt verliebt', Schiff: 'altar kanzel orgel gewölb', Schuss: 'kaffee cognac kognak', Spiegel: 'ausgabe blätter redakt journalist artikel zeitschrift', Spitze: 'bluse saum schleier haube seide klöppel kleid taschentuch',
    Stern: 'redakt zeitschrift', Stimme: 'abstimm mehrheit parlament stimmzettel wähler kandidat', Stück: 'theater bühne aufführ aufgeführt schauspiel premiere publikum', Stunde: 'unterricht latein *klavier schwänz',
    Tasche: 'mantel jacke hose weste kittel schürze uniform steck zog griff hand hände rock', Witz: 'geistreich fein scharf', Turm: 'schach', Umschlag: 'fieber wunde krank arzt feucht schwoll geschwollen', Versuch: 'labor physik chemi experiment mikroskop',
    Welt: '*zeitung redakt kiosk', Zeit: 'redakt kiosk', Ziel: 'reise fahrt fahren fuhr wander kilometer bahnhof',
    Kleid: 'uniform livree goldknöpf mönch orden',
    Spiel: '§violin §geige §klavier §musik §orgel §flöte',
    Nagel: 'finger kau',
    Ufer: '§fluss §fluß §strom §bach §kanal',
    Stall: 'huhn hühner schwein kaninchen',
    Kissen: 'sofa sessel stuhl kanapee'
  };
  // A skirt only next to a woman: in older books "der Rock" is a man's coat.
  const needs = { Prüfung: 'schüler schülerin schule lehrer lehrerin student studentin universität professor studium lernen lernte gelernt bestanden bestehen bestand durchgefallen note noten klasse abitur prüfungen', Rock: 'ihr ihre ihrem ihren ihres frau mädchen mutter tochter schwester fräulein magd dame witwe großmutter tante königin prinzessin' };
  const api = { stems, idioms, phrases, before, meanings, needs };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NB = Object.assign(root.NB || {}, { cues: api });
})(typeof self !== 'undefined' ? self : this);
