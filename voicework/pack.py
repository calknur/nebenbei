#!/usr/bin/env python3
"""Puts the WAV files of record.py into the small packs the app loads: python3 pack.py <folder with fable/ and emma/>
A word without a new WAV keeps the recording it already has in the packs. Needs ffmpeg.
voice/index.json says which pack holds a word; voice/<name>/<n>.json holds 40 words as MP3 (base64)."""
import base64, glob, json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
N = 40; SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + '/../voice'
P = list(json.load(open(HERE + '/phonemes.json'))); fn = lambda w: re.sub(r'[^A-Za-z|]', '_', w).replace('|', '-')
mp3 = lambda f: base64.b64encode(subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-ac', '1', '-b:a', '48k', '-f', 'mp3', '-write_xing', '0', '-'], capture_output=True, check=True).stdout).decode()
new = {}
for v in ('fable', 'emma'):
    old = {}; wav = lambda w: f'{SRC}/{v}/{fn(w)}.wav'
    for f in glob.glob(f'{OUT}/{v}/*.json'): old.update(json.load(open(f)))
    miss = [w for w in P if w.lower() not in old and not os.path.exists(wav(w))]
    if miss: sys.exit(f'Nothing changed. {v}: {len(miss)} recordings missing, first {miss[:5]}')
    with ThreadPoolExecutor(2) as ex: new[v] = list(ex.map(lambda w: mp3(wav(w)) if os.path.exists(wav(w)) else old[w.lower()], P))
    print(v, len(P), 'words,', sum(os.path.exists(wav(w)) for w in P), 'of them new')
for v, clips in new.items():
    os.makedirs(f'{OUT}/{v}', exist_ok=True)
    for f in glob.glob(f'{OUT}/{v}/*.json'): os.remove(f)
    for n in range(0, len(P), N): json.dump({w.lower(): c for w, c in zip(P[n:n + N], clips[n:n + N])}, open(f'{OUT}/{v}/{n // N}.json', 'w'), separators=(',', ':'))
json.dump(dict(words={w.lower(): i // N for i, w in enumerate(P)}), open(OUT + '/index.json', 'w'), ensure_ascii=False, separators=(',', ':'))
