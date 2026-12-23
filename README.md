# Nebenbei

**Read your own German book and pick up English on the side.** Nebenbei is a free e-book reader that runs in the browser. It swaps a few German words for English ones, adds new words as you read on, and keeps every word it has introduced in English from then on.

> Es war einmal ein *old king*, der *lived* mit seinen *three daughters* in einem *forest*.

*Deutsch weiter unten.*

## What it does

- Opens EPUB, PDF, TXT and HTML files without copy protection, and any text you paste. The book stays on your device; nothing is uploaded and there is no account.
- Turns PDF pages back into running text: it joins hyphenated words, drops page numbers and running headers, and finds the chapters.
- Shows the German word in small type above an English word the first time it appears. After that, tap the word to see its meaning or hear it.
- Says every word aloud with a recorded British voice, a man's or a woman's. The recordings are part of the project, so it sounds the same on every device and works offline once loaded.
- Asks questions only if you want it to: pick the answer or type it. Each chapter ends with an optional practice round using its own sentences.
- Leaves a word in German when the sentence does not make the meaning clear. "Sie *sah* glücklich *aus*" is not "saw".

## Run it

It is a static site with no build step. Put the folder on any web server, or on GitHub Pages (Settings, Pages, deploy from branch `main`, folder `/`). To try it locally:

    python3 -m http.server 8000

## The word file

`words.de-en.json` holds about 1,300 German words with one hand-picked English word each, all their inflected forms, a level from 1 to 3 (by frequency) and a spelling level. Change the lists in `wordfile/words_*.txt`, then rebuild:

    pip install wordfreq lemminflect
    curl -L https://kaikki.org/dictionary/German/kaikki.org-dictionary-German.jsonl | python3 wordfile/extract.py
    python3 wordfile/build.py de_small.jsonl.gz
    node tests/weave.test.js

`weave.js` decides from the sentence whether a word can be swapped. Every fixed mistake gets a line in `tests/weave.test.js`.

## The voices

`voice/` holds every English form recorded in two Kokoro voices (Fable and Emma). To record new words, add their British pronunciation to `voicework/phonemes.json`, then:

    pip install kokoro-onnx
    python3 voicework/record.py <model folder> bm_fable recordings/fable
    python3 voicework/record.py <model folder> bf_emma recordings/emma
    python3 voicework/pack.py recordings

The model folder needs `kokoro-timestamped.onnx` ([Kokoro-82M-v1.0-ONNX-timestamped](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX-timestamped)) and `voices-v1.0.bin` ([kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx/releases)). A word without a recording is read by the device's own voice.

## Found a wrong word?

Tap it and choose "Passt hier nicht". The home page then has a list you can copy into an issue.

## Known limits

- German books and English words only.
- It teaches words, not grammar or word order: "Er *could* nicht *sleep*" is still a German sentence.
- PDF works for books with real text. Scanned pages are refused, and tables or complicated layouts come out messy.
- No Kindle files.
- Words with several common meanings (Schloss, Bank, Zug) are left out for now.

---

## Deutsch

**Lies dein eigenes Buch und lern nebenbei Englisch.** Nebenbei ist ein kostenloser E-Book-Reader für den Browser. Er tauscht in deinem deutschen Buch einzelne Wörter gegen englische aus und bringt beim Lesen nach und nach neue dazu.

- Öffnet EPUB, PDF, TXT und HTML ohne Kopierschutz und jeden Text, den du einfügst. Dein Buch bleibt auf deinem Gerät, ein Konto brauchst du nicht.
- Beim ersten Mal steht das deutsche Wort klein über dem englischen. Danach tippst du das Wort an, wenn du die Bedeutung sehen oder es hören willst. Jedes Wort ist mit einer britischen Stimme aufgenommen, wahlweise Mann oder Frau.
- Fragen gibt es nur, wenn du sie einschaltest: auswählen oder eintippen. Am Ende jedes Kapitels kannst du die Wörter üben.
- Passt ein Wort nicht, tipp es an und wähle »Passt hier nicht«. Die Liste auf der Startseite kannst du kopieren und hier als Issue schicken.

## Licences and credits

- Code: MIT, see [LICENSE](LICENSE).
- Word file (`words.de-en.json` and `wordfile/words_*.txt`): [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Word forms come from [Wiktionary](https://en.wiktionary.org), extracted by [kaikki.org / wiktextract](https://kaikki.org). The frequency order comes from [wordfreq](https://github.com/rspeer/wordfreq) by Robyn Speer, whose data include SUBTLEX and other sources listed there.
- PDF reading: [pdf.js](https://github.com/mozilla/pdf.js) by Mozilla, Apache 2.0, in `vendor/pdfjs/`.
- Voices: made with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), Apache 2.0. Pronunciations mostly from its dictionary, [misaki](https://github.com/hexgrad/misaki), Apache 2.0.
- Fonts: [Literata](https://github.com/googlefonts/literata) and [Archivo Narrow](https://github.com/Omnibus-Type/ArchivoNarrow), SIL Open Font License 1.1, see `fonts/`.
- Sample book: Franz Kafka, *Die Verwandlung* (1915), public domain.
