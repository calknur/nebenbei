#!/usr/bin/env python3
"""Reads the German part of Wiktionary (JSON lines from kaikki.org) on stdin and keeps the words build.py needs."""
import sys, json, gzip
from wordfreq import word_frequency, zipf_frequency
POS={'noun','verb','adj','adv','num'}
BAD={'obsolete','archaic','dated','dialectal','regional','rare','historical','slang','vulgar','form-of','alt-of','abbreviation','misspelling','nonstandard'}
import os
D=os.path.dirname(os.path.abspath(__file__))
WANT={x.split('=')[0] for n in ('nouns','adj','verbs','other') for l in open(f'{D}/words_{n}.txt') if l[0]!='#' for x in l.split()}
out=gzip.open('de_small.jsonl.gz','wt'); n=k=0
for line in sys.stdin:
    n+=1
    if '"pos"' not in line: continue
    e=json.loads(line)
    if e.get('pos') not in POS or e.get('lang_code')!='de': continue
    w=e['word']
    if ' ' in w or '-' in w or len(w)<3: continue
    senses=[]
    for s in e.get('senses',[]):
        t=set(s.get('tags',[]))
        if 'form-of' in t or 'alt-of' in t or 'form_of' in s or 'alt_of' in s: continue
        g=s.get('glosses') or []
        if g: senses.append([g[-1][:90], sorted(t&BAD), ])
    if not senses: continue
    z=zipf_frequency(w,'de')
    forms=[]
    for f in e.get('forms',[]):
        t=f.get('tags',[]); x=f.get('form','')
        if not x or ' ' in x or '-' in x or 'table-tags' in t or 'inflection-template' in t or 'class' in t: continue
        forms.append([x,t])
    fr=sum(word_frequency(x,'de') for x in {w}|{f[0] for f in forms})
    if fr<8e-6 and w not in WANT: continue
    k+=1
    tags=set()
    for s in e.get('senses',[]): tags|=set(s.get('tags',[]))
    out.write(json.dumps(dict(w=w,p=e['pos'],f=fr,s=senses,forms=forms,g=[t for t in ('masculine','feminine','neuter') if t in tags]),ensure_ascii=False)+'\n')
out.close(); print(n,k)
