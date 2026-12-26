# Working on Nebenbei

How the app is built, and how to add things without breaking it. The README is for readers, this file is for whoever changes the code.

## The idea in five rules

1. The reader opens **their own** book. Reading comes first, learning happens on the side, so nothing may interrupt the story. Questions are off until switched on.
2. When a sentence does not make a word's meaning clear, **the German word stays**. A missing swap costs nothing, a wrong one teaches a mistake.
3. A word that has turned English **stays English**, also in the next book and after an update.
4. Everything happens on the device: no server, no account, no tracking, no upload.
5. No build step and no framework. Plain HTML, CSS and JavaScript that a browser runs as it is.

The app speaks German and says "du", because its readers are German speakers learning English. English is British. Code and docs are in English.

## Which file does what

| File | Job |
|---|---|
| `index.html`, `app.css` | The two screens: home (yellow, like a school edition) and reading page (German black, English blue) |
| `app.js` | Shelf, reading page, word card, practice, settings, sound, storage |
| `weave.js` | Decides which German words can be English in a sentence, and in what form. Also `plan()`: when each new word arrives. Runs in Node too, for the tests |
| `cues.js` | Idioms and second meanings: next to which words a noun, verb or adjective stays German ("die Nase voll", "Laden" as a shutter, "Atem holen", "falscher Bart") |
| `book.js` | Opens EPUB, TXT, HTML and pasted text. Copies only harmless elements out of a book, never scripts or attributes |
| `pdfbook.js` | Turns PDF pages back into running text |
| `words.de-en.json` | The word file, made by `wordfile/build.py`. Never edit it by hand |
| `wordfile/` | The hand-picked word lists and the script that builds the word file |
| `voice/` | Every English form in two voices, 40 words a file |
| `voicework/` | Pronunciations and the scripts that record and pack the voices |
| `vendor/pdfjs/` | Mozilla's pdf.js 6.5.438, legacy build, renamed from `.mjs` to `.js`. Loaded only when a PDF is opened |
| `samples/verwandlung.json` | Kafka, the sample book |
| `sw.js`, `manifest.webmanifest` | Offline use and installing on the home screen |
| `tests/` | See "Tests" |

## What happens when a book is opened

1. `NB.openBook(file)` returns `{title, author, lang, chapters: [{title, html}], images: {name: Blob}}`. Every format ends in this shape.
2. `add()` in `app.js` gives it an id and calls `plan()`: every paragraph goes through `Weaver.scan()`, which lists the words that could be English there.
3. `NB.plan()` walks through the book and introduces new words at the chosen pace, frequent words and words that come back in this book first. The result, `intro`, says for each word: from which chapter and paragraph on.
4. `show(chapter, paragraph)` draws a chapter and swaps the words that are due. The first time, the German word stands above it in small type.
5. "Weiter" counts the chapter's words as met.

## Data

**Word file.** `words[n] = [German, English, kind, gender, level 1–3, spelling 1–3, flags]`. Kind: `n` noun, `a` adjective, `v` verb, `o` other. `forms["Häuser"] = [[n, {"p": "houses"}]]`: which word, and the English for each reading of the form.

| Kind | Codes |
|---|---|
| noun | `s` singular, `p` plural, `g` genitive |
| adjective | `0` bare form, `a` before a noun, `c` comparative |
| verb | `i` infinitive or plural, `1` ich, `3` er/sie/es, `p` past, `n` participle |
| other | `0` |

Flags: `!` also a surname, needs an article. `~` the bare adjective is safe anywhere. Verbs: `r` skip with sich, `e` skip next to es, `b` skip with stehen, sitzen, liegen.

**On the device.** `localStorage["nebenbei"]`: settings, `words` (`"Haus|n": {m: met, g: right, b: wrong}`), `off` (words left in German), `notes` (words marked "Passt hier nicht"). IndexedDB `nebenbei`, store `books`: one record per book with its chapters, `pos` (chapter, paragraph, how far into it from 0 to 1; the third is missing in books from before 24 Dec 2026), `intro`, `base` (words known when it was added), `no` (places where a swap was rejected). Words are stored by name, because their numbers change with every new word file. **Keep these names and shapes, or convert old data on load:** people have books in there.

## Adding things

**A word.** Add `German=english` to the right list in `wordfile/` (rules in its first line, `_` for a space). Leave out words with two common meanings. Then:

    pip install wordfreq lemminflect
    curl -L https://kaikki.org/dictionary/German/kaikki.org-dictionary-German.jsonl | python3 wordfile/extract.py   # about 1 minute, always needed for a new word
    python3 wordfile/build.py de_small.jsonl.gz
    # then its recordings, below

**Its recordings.** Only new forms are recorded, a second or two each. Needs `pip install kokoro-onnx`, ffmpeg, and the model folder from the README.

    pip download --no-deps misaki -d m && unzip -q m/misaki*.whl -d m
    python3 voicework/phonemes.py m/misaki/data          # adds pronunciations, lists what needs a look
    python3 voicework/record.py <model folder> bm_fable recordings/fable
    python3 voicework/record.py <model folder> bf_emma recordings/emma
    python3 voicework/pack.py recordings

Each word is spoken after a short sentence and cut out, because Kokoro slurs single words. Words that sound different by meaning have their own key: `read|p` (past), `lives|n` (noun). `soundKey()` in `app.js` picks them.

**A fix for a wrong swap.** Add the sentence to `tests/traps.json` as `["sentence", "word", "keep"]` (or the right English form instead of `keep`), see it fail, then fix it in the right place:

- an idiom or a second meaning of a noun, a phrase with a verb, an adjective before certain nouns: a line in `cues.js`, how to write one stands at the top of the file
- grammar (particles, sich, zu + infinitive, articles): `noun`, `verb`, `adj` or `other` in `weave.js`
- a wrong gender or a form that belongs to another word: `wordfile/fixes.py`, then run it. `noun` trusts the gender: "das Bauer" is not the farmer

If nothing can tell the meanings apart, take the word out of the list. Then look at what the change does to the sample book: a rule that also takes away many right swaps is too broad.

Claude's calls, 23 Dec 2026, easy to change: "Rock" turns into "skirt" only next to a woman, because in older books it is a man's coat. "Tasche" stays German near clothes and hands, where it is a pocket. "muss nicht" stays German, because "must not" means something else. Old spellings (Thür, Muth, roth, häßlich) are read like the new ones.

Claude's calls, 26 Dec 2026: a few common words are only swapped where the sentence proves the meaning. "groß" is "big" only before things and animals (`BIG` in `weave.js`), because "große Freude" is great. "sah" needs something that is seen, otherwise it is "looked" or "seemed". "ging" needs a place, because clocks and shops "gehen" too. "suchte" needs "nach". "Prüfung" is an exam only near a school.

Claude's calls, second round of 26 Dec 2026, aimed at the causes behind groups of wrong swaps:

- Verbs of moving and being somewhere (`PLACED`) are only swapped when every "where" in their clause is a real place, thing or person (`SOLID`) or a time (`WHEN`): "kam ins Haus", not "kam in Fahrt". A place missing from `SOLID` costs a swap, never a mistake, so add it when you miss it.
- A noun right after "in", "auf", "unter", "außer" or "zu" without an article stays German ("in Fahrt", "außer Atem"), unless it is in `BARE`.
- `only` in `cues.js`: adjectives with many meanings ("schön", "hoch", "stark", "hell") turn English only before the nouns listed there.
- Some words have a second English form, always one that is already recorded: "sagen" with a person is "tell", "sprach er: »…«" is "said", "richtig" is "right" except for answers, "Werkzeug" without an article is "tools".
- A verb's particle, "kennen" for "lernen", and what a phrase in `cues.js` asks for are looked for behind a clause in between.

On text nobody had tuned on, wrong and awkward swaps are still well above the goal of 2 per 10 pages. What is left is mostly one of a kind: a word in a sense no line covers yet.

Also Claude's call, 24 Dec 2026: with "Erst fragen" on, a word that is new in this spot is explained and not asked, because its German meaning already stands above it.

**Something on the reading page.** Most readers hold a phone, so look at it at 320 and 360 pixels, turned sideways, dark, and in "Sehr groß". What to keep:

- Anything that changes the length of the text takes `place()` before and calls `goTo()` after, or the reader loses the page. One paragraph can fill several screens.
- Sheets sit on `--kb`, the height of the keyboard, and are never higher than `--vh`, what is left above it. `keyboard()` sets both where the browser doesn't shrink the page by itself (Safari). It is tested with a stand-in, not yet on a real iPhone.
- `toast(text, undo)` with a function as second argument shows "Rückgängig". Whatever takes a word away from the reader gets one.
- `dlg()` makes the page behind it `inert`, so Tab stays in the dialog. A card opened from the keyboard gets the focus and gives it back to its word.
- Colours are the variables at the top of `app.css`, one line each for sepia and dark. `tests/app_test.py` measures the contrast on every screen, at least 4.5 to 1.
- A new sheet calls `watch()` when it opens and `unwatch()` when it closes, so that Android's back key closes it and not the book.

**A file format.** Write a function that returns the book shape above and call it from `open()` in `book.js`. Add the ending to `accept` in `index.html` and to the note under the buttons. Errors the reader should see: `err('…')` says in German what is wrong and what works instead. Anything big is loaded only when needed, as pdf.js is.

**A setting.** Give it a default in `S` at the top of `app.js` and a `seg(…)` line in the settings dialog. If it changes which words appear, add it to `sig()` and call `replan()`.

**Donations.** Off until there is a donation page, and then set in three places, which the app test compares:

1. `app.js`, second line: `const GIVE = 'https://ko-fi.com/NAME';`
2. `.github/FUNDING.yml`: `ko_fi: NAME`. GitHub then shows its own "Sponsor" button.
3. `README.md`: the link, in the English and the German part.

Never enter a name before the account exists: somebody else could register it and get the money. The app shows a small link at the bottom of the start page, and a button under the books once a chapter has been read. Never on the reading page, and no script, picture or counter from the donation site. If you publish your own version, put in your own link or empty it.

**Another language.** The word file is one pair, the grammar rules in `weave.js` are for German text. Another target language needs a new word list and new recordings. Another book language needs its own rules.

## Tests

    node tests/weave.test.js                 # over 850 sentences with traps, 1 second
    python3 tests/app_test.py [folder]       # clicks through the app in Chrome, then what only a phone does, then every screen from 320 to 1400 pixels in every colour and offline, 2 minutes, saves screenshots
    python3 tests/pdf_test.py                # the sample book as PDF in 5 layouts, word for word
    python3 tests/pdf_test.py my.pdf         # what the import makes of a file of yours

Needs Chrome and `pip install playwright reportlab pyphen pillow`. `CHROME=/path` if Chrome is somewhere else. All three must end in "fine" before a release.

## Release

1. Tests.
2. Raise the number in `V` in `sw.js`, otherwise installed apps keep the old files. A new file the app needs at the start goes into `FILES` there.
3. README, if readers will notice the change. This file, if the way it works changed.
4. Commit, push. GitHub Pages serves the folder as it is.
