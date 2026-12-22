#!/usr/bin/env python3
"""Turns the WAV files of record.py into small packs for the app: python3 pack.py <folder with fable/ and emma/> [one voice only]
voice/index.json says which pack holds a word, voice/<name>/<n>.json holds 40 words as MP3 (base64)."""
import base64, json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
N = 40; SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + '/../voice'
P = list(json.load(open(HERE + '/phonemes.json'))); fn = lambda w: re.sub(r'[^A-Za-z|]', '_', w).replace('|', '-')
mp3 = lambda f: subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-ac', '1', '-b:a', '48k', '-f', 'mp3', '-write_xing', '0', '-'], capture_output=True, check=True).stdout
for v in sys.argv[2:] or ('fable', 'emma'):
    miss = [w for w in P if not os.path.exists(f'{SRC}/{v}/{fn(w)}.wav')]
    if miss: sys.exit(f'{v}: {len(miss)} recordings missing, first {miss[:5]}')
    os.makedirs(f'{OUT}/{v}', exist_ok=True)
    with ThreadPoolExecutor(2) as ex: clips = list(ex.map(lambda w: mp3(f'{SRC}/{v}/{fn(w)}.wav'), P))
    for n in range(0, len(P), N):
        json.dump({w.lower(): base64.b64encode(c).decode() for w, c in zip(P[n:n + N], clips[n:n + N])}, open(f'{OUT}/{v}/{n // N}.json', 'w'), separators=(',', ':'))
    print(v, len(P), 'words', round(sum(map(len, clips)) / 1e6, 1), 'MB')
json.dump(dict(words={w.lower(): i // N for i, w in enumerate(P)}), open(OUT + '/index.json', 'w'), ensure_ascii=False, separators=(',', ':'))
