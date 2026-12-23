#!/usr/bin/env python3
"""Nouns the dictionary extract gets wrong (gender, forms of another word). build.py applies them at the end.

python3 wordfile/fixes.py puts them into the finished words.de-en.json without a rebuild (no download needed).
After that run the tests; every English form used here must already have its recordings."""
import json, os, zlib
# noun: (gender, all its forms)
NOUNS = {
    'Trauer': ('f', {'Trauer': {'s': 'grief'}}),
    'Butter': ('f', {'Butter': {'s': 'butter'}}),
    'Neugier': ('f', {'Neugier': {'s': 'curiosity'}}),
    'Vertrauen': ('n', {'Vertrauen': {'s': 'trust'}, 'Vertrauens': {'g': 'trust'}}),
    'Teller': ('m', {'Teller': {'s': 'plate', 'p': 'plates'}, 'Tellers': {'g': 'plate'}, 'Tellern': {'p': 'plates'}}),
    'Gehalt': ('n', {'Gehalt': {'s': 'salary'}, 'Gehalts': {'g': 'salary'}, 'Gehaltes': {'g': 'salary'}, 'Gehälter': {'p': 'salaries'}, 'Gehältern': {'p': 'salaries'}}),
}
GENDER = {'Viertel': 'n', 'Zepter': 'n'}
DROP = {'Hund': ['Hünde', 'Hünden'], 'Schlaf': ['Schläfe', 'Schläfen'], 'Rauch': ['Rauchen'], 'Blut': ['Blute', 'Bluten'], 'Furcht': ['Fürchte', 'Fürchten'],
        'Burg': ['Bürge', 'Bürgen'], 'Schicksal': ['Schicksäler', 'Schicksälern'], 'Ehemann': ['Ehemannen'], 'Plan': ['Planen']}

def apply(words, forms):
    """words and forms as they stand in words.de-en.json, changed in place"""
    num = {w[0]: i for i, w in enumerate(words) if w[2] == 'n'}
    def out(i, f):
        left = [x for x in forms.get(f, []) if x[0] != i]
        if left: forms[f] = left
        else: forms.pop(f, None)
    for g, (x, F) in NOUNS.items():
        i = num[g]; words[i][3] = x
        for f in [f for f, l in forms.items() if any(y[0] == i for y in l)]: out(i, f)
        for f, c in F.items(): forms.setdefault(f, []).append([i, dict(c)])
    for g, x in GENDER.items(): words[num[g]][3] = x
    for g, l in DROP.items():
        for f in l: out(num[g], f)

if __name__ == '__main__':
    P = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'words.de-en.json')
    d = json.load(open(P, encoding='utf-8')); apply(d['words'], d['forms'])
    d['v'] = zlib.crc32(json.dumps([d['words'], d['forms']], ensure_ascii=False).encode())
    open(P, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, separators=(',', ':')))
    print(len(d['words']), 'words', len(d['forms']), 'forms, version', d['v'])
