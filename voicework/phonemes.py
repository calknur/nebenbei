#!/usr/bin/env python3
"""Adds a British pronunciation to phonemes.json for every English form of the word file that has none yet.
Looks words up in misaki, the dictionary Kokoro was trained with (Apache 2.0), and builds regular endings.
What it cannot find, or finds with several readings (read, live, close), it lists: write those in by hand.
  pip download --no-deps misaki -d m && unzip -q m/misaki*.whl -d m
  python3 phonemes.py m/misaki/data"""
import json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); F = HERE + '/phonemes.json'; P = json.load(open(F)); D = json.load(open(HERE + '/../words.de-en.json'))
G = [json.load(open(f'{sys.argv[1]}/gb_{n}.json')) for n in ('gold', 'silver')]
want = dict.fromkeys(w[1] for w in D['words']); [want.setdefault(v) for f in D['forms'].values() for _, c in f for v in c.values()]
have = {w.lower() for w in P}; several = {}
def look(w):
    for d in G:
        for x in (w, w.lower(), w.capitalize()):
            if x in d:
                if isinstance(d[x], dict): several[w] = d[x]; return d[x].get('DEFAULT')
                return d[x]
def ending(w):
    for e, cut in (('es', 2), ('s', 1), ('ed', 2), ('d', 1), ('est', 3), ('er', 2), ('st', 2), ('r', 1)):
        if not w.endswith(e): continue
        b = w[:-cut]
        for x in [b] + ([b[:-1] + 'y'] if b.endswith('i') else []) + ([b[:-1]] if len(b) > 2 and b[-1] == b[-2] else []):
            p = look(x)
            if not p: continue
            l = p[-1]
            if e in ('s', 'es'): return p + ('ɪz' if l in 'szʃʒʧʤ' else 's' if l in 'ptkfθ' else 'z')
            if e in ('ed', 'd'): return p + ('ɪd' if l in 'td' else 't' if l in 'pkfθsʃʧ' else 'd')
            if e in ('est', 'st'): return p + ('ɡɪst' if l == 'ŋ' else 'ɪst')
            return p + ('ɡə' if l == 'ŋ' else 'ɹə' if l in 'əɔɑɛɪ' and b[-1] == 'r' else 'ə')
added, missing = [], []
for w in want:
    if w.lower() in have: continue
    parts = [look(x) or ending(x) for x in re.split(r'[ -]', w)]
    if all(parts): P[w] = ' '.join(parts); added.append(f'{w} {P[w]}')
    else: missing.append(w)
json.dump(P, open(F, 'w'), ensure_ascii=False, indent=0)
print(len(added), 'added:', '; '.join(added) or 'none'); print('check, several readings:', {k: v for k, v in several.items()} or 'none'); print('write in by hand:', missing or 'none')
