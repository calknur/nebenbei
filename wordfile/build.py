#!/usr/bin/env python3
"""Builds words.json (German -> English) from the hand-picked lists plus German word forms from Wiktionary."""
import gzip, json, re, sys, collections
from wordfreq import word_frequency, zipf_frequency
from lemminflect import getInflection
SRC=sys.argv[1]; HERE=__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/'
IRR={'person':'people','trousers':'trousers','people':'people','stairs':'stairs','fish':'fish','sheep':'sheep','vegetables':'vegetables','fruit':'fruit','clothes':'clothes','parents':'parents','siblings':'siblings','leaf':'leaves','mouse':'mice'}
BR={'learn':('learnt','learnt'),'dream':('dreamt','dreamt'),'burn':('burnt','burnt'),'wake':('woke','woken'),'get':('got','got'),'lie':('lay','lain'),'bathe':('bathed','bathed'),'fetch':('fetched','fetched')}
def plural(e):
    if e in IRR: return IRR[e]
    h,sp,t=e.rpartition(' ')
    r=getInflection(t,'NNS'); r=[x for x in r if x!=t] or list(r)
    if t.endswith('man') and t not in('human','woman'): r=[t[:-3]+'men']
    return h+sp+(r[0] if r else t+'s')
def verb(e,lie_untruth=False):
    if lie_untruth: return dict(b='lie',s='lies',p='lied',n='lied')
    p,n=BR.get(e,(None,None))
    return dict(b=e,s=getInflection(e,'VBZ')[0],p=p or getInflection(e,'VBD')[0],n=n or getInflection(e,'VBN')[0])
K=collections.defaultdict(list); owner=collections.defaultdict(set)
for l in gzip.open(SRC,'rt'):
    e=json.loads(l); K[(e['w'],e['p'])].append(e)
    owner[e['w']].add((e['w'],e['p']))
    for f,t in e['forms']:
        if 'auxiliary' in t or 'archaic' in t or 'obsolete' in t: continue
        owner[f].add((e['w'],e['p']))
def read(fn):
    for l in open(HERE+fn):
        if l.startswith('#'): continue
        for x in l.split():
            a,b=x.split('='); yield a,b
E=[]   # entries: g, e, p, forms{surface:{code:english}}, flags
def add(g,e,p,forms,flags='',gender=''):
    E.append(dict(g=g,e=e,p=p,x=gender,F=forms,k=flags))
miss=[]
seen=set()
for g,b in read('words_nouns.txt'):
    if g in seen: continue
    seen.add(g)
    fl='!' if b.startswith('!') else ''; b=b.lstrip('!').replace('_',' ')
    sg,_,pl=b.partition('/'); pl=pl or plural(sg)
    es=K.get((g,'noun'))
    if not es: miss.append(g); es=[]
    F=collections.defaultdict(dict); gen=''
    F[g]['s']=sg
    cand=[e for e in es if e['g'] and any('plural' in t for _,t in e['forms'])] or [e for e in es if e['g']] or es
    if cand:
        e=cand[0]; gen=(e['g'] or [''])[0][:1]
        for f,t in e['forms']:
            if not f[0].isupper() or 'diminutive' in t or 'feminine' in t and gen=='m' and 'genitive' not in t and 'plural' not in t: continue
            if 'masculine' in t and gen=='f': continue
            if 'plural' in t: F[f]['p']=pl
            elif 'genitive' in t: F[f]['g']=sg
            elif 'singular' in t or 'dative' in t or 'accusative' in t: F[f]['s']=sg
    # tidy up: rare old case forms, and "zwanzig Jahr"-type plurals
    if gen=='f':
        for f in list(F):
            if 'p' in F[f] and f!=g: F[f]={'p':pl}
            elif 's' in F[f] and f!=g and sg!=pl: F.pop(f)
            elif f==g: F[f]={'s':sg}
    elif gen and not re.search(r'(er|en|el|chen|lein|e)$',g): F[g].pop('p',None)
    if g.endswith(('chen','lein')): F.get(g+'s',{}).pop('p',None)
    if not es or not cand or len(F)==1:   # regular nouns the dictionary extract has no table for
        if g.endswith('in'): gen='f'; F[g+'nen']['p']=pl
        elif g.endswith('er'): gen='m'; F[g].update(s=sg,p=pl); F[g+'s']['g']=sg; F[g+'n']['p']=pl
        elif g=='Ei': gen='n'; F['Eies']['g']=sg; F['Eier']['p']=pl; F['Eiern']['p']=pl
    F.pop('Mannen',None)
    if gen in 'mn' and gen and not g.endswith(('e','n','s','r','l','er','el','en','a','o','i','y')) and g+'e' in F and 's' not in F[g+'e'] and gen: F[g+'e']['s']=sg
    if sg==pl or g in('Eltern','Leute','Geschwister','Weihnachten'):
        for f in F: F[f]={'s':sg}
    add(g,sg,'n',F,fl,gen)
STEM={'dunkel':'dunkl','teuer':'teur','sauer':'saur','hoch':'hoh','eitel':'eitl'}
CMP={'groß':('größer','größt'),'klein':('kleiner','kleinst'),'alt':('älter','ältest'),'jung':('jünger','jüngst'),'neu':('neuer','neuest'),'lang':('länger','längst'),'kurz':('kürzer','kürzest'),'hoch':('höher','höchst'),'tief':('tiefer','tiefst'),'schnell':('schneller','schnellst'),'langsam':('langsamer','langsamst'),'warm':('wärmer','wärmst'),'kalt':('kälter','kältest'),'stark':('stärker','stärkst'),'schwach':('schwächer','schwächst'),'schön':('schöner','schönst'),'gut':('besser','best'),'schlecht':('schlechter','schlechtest'),'klug':('klüger','klügst'),'dumm':('dümmer','dümmst'),'dick':('dicker','dickst'),'dünn':('dünner','dünnst'),'reich':('reicher','reichst'),'arm':('ärmer','ärmst'),'hell':('heller','hellst'),'dunkel':('dunkler','dunkelst'),'wichtig':('wichtiger','wichtigst'),'laut':('lauter','lautest'),'leise':('leiser','leisest'),'billig':('billiger','billigst')}
CE={'big':('bigger','biggest'),'good':('better','best'),'bad':('worse','worst'),'beautiful':('more beautiful','most beautiful'),'important':('more important','most important'),'ill':('worse','worst')}
def comp(e):
    if e in CE: return CE[e]
    a=getInflection(e,'JJR'); b=getInflection(e,'JJS')
    return (a[0],b[0]) if a and b else ('more '+e,'most '+e)
for g,b in read('words_adj.txt'):
    fl='~' if b.endswith('~') else ''; b=b.rstrip('~').replace('_',' ')
    st=STEM.get(g, g[:-1] if g.endswith('e') else g)
    F=collections.defaultdict(dict)
    onlyattr=g in('besonder','letzt','nächst','erst','zweit','dritt','viert','fünft','link','recht','ober','unter','inner','äußer')
    if not onlyattr: F[g]['0']=b
    if g not in('rosa','barfuß'):
        for s in ('e','en','er','es','em'): F[st+s]['a']=b
    if g in CMP:
        c,s=CMP[g]; ce,se=comp(b)
        F[c]['c']=ce
        for x in ('e','en','er','es','em'): F[c+x]['a']=ce; F[s+x]['a']=se
        if g=='dunkel': F.pop('dunkler'); F['dunkler']={'c':ce}
    add(g,b,'a',F,fl)
for g,b in read('words_verbs.txt'):
    b,_,fl=b.partition(':'); b=b.replace('_',' ')
    V=verb(b,g=='lügen'); F=collections.defaultdict(dict)
    es=K.get((g,'verb'))
    if not es: miss.append(g); continue
    for e in es[:1] if g not in() else es:
        F[g]['i']=V['b']
        for f,t in e['forms']:
            t=set(t)
            if not f.islower() or ' ' in f: continue
            if 'participle' in t and 'past' in t: F[f]['n']=V['n']
            elif 'subjunctive' in t or 'subjunctive-i' in t or 'subjunctive-ii' in t or 'imperative' in t: continue
            elif 'preterite' in t or 'past' in t:
                if 'second-person' in t: continue
                F[f]['p']=V['p']
            elif 'present' in t and 'participle' not in t:
                if 'third-person' in t and 'singular' in t: F[f]['3']=V['s']
                elif 'first-person' in t and 'singular' in t: F[f]['1']=V['b']
                elif 'plural' in t and ('first-person' in t or 'third-person' in t): F[f]['i']=V['b']
    add(g,b,'v',F,fl)
for g,b in read('words_other.txt'):
    add(g,b.replace('_',' '),'o',{g:{'0':b}},'')
if miss: print('no table in the dictionary, regular forms used:',miss)
# frequency rank, then levels
def fr(en): 
    return sum(word_frequency(f,'de') for f in en['F'])
fn=[]
for en in E: en['f']=fr(en)
# old spelling (pre-1996): ss -> ß at the end or before t
for en in E:
    for f,c in list(en['F'].items()):
        o=re.sub(r'ss(?=$|t)','ß',f)
        if o!=f and re.search(r'[aeiouäöü]ss(?=$|t)',f): en['F'].setdefault(o,c)

# word forms that would be read as a different word, checked by hand
DROP={'lieben':['lieben'],'lieben_v':[], 'Liebe':['Lieben'],'hören':['gehört'],'fallen':['gefallen'],'liegen':['gelegen'],'brauchen':['gebraucht'],
 'stehen':['gestanden'],'Reis':['Reise','Reisen'],'Eis':['Eisen','Eise'],'Hass':['Hasse'],'Buch':['Buche'],'Plan':['Plane'],'weiß':['weiß'],'erlauben':['erlaubt','erlaubte','erlaubten'],
 'Haus':['Hause'],'kosten':['koste'],'Rauch':['Rauche'],'Mehl':['Mehle'],'dichter':['Dichter'],'leben':['lebe'],'Arm':['Armen'],'beginnen':[], 'schließen':['geschlossen'],'fangen':['gefangen']}
SKIP={('gefangen','a')}
E=[en for en in E if (en['g'],en['p']) not in SKIP]
for en in E:
    for f in DROP.get(en['g'],[]): en['F'].pop(f,None)
    if en['g']=='verloren': pass
E.sort(key=lambda en:-en['f'])
def spell(w):
    n=len(w.replace(' ',''))
    s=(n>5)+(n>8)+bool(re.search(r'ough|augh|igh|kn|wr|ph|gh|mb$|sc|eau|ei|ie|ious|ght|wh|rh|ps|xc|qu|oe|ae',w))+bool(re.search(r'([a-z])\1',w))
    return 1 if s<=0 else 2 if s==1 else 3
out=[];forms={}
for i,en in enumerate(E):
    lv=2 if en['g'] in('Wolle','Glaube','Fest','Hammer') else 1 if i<350 else 2 if i<800 else 3
    en['l']=lv
    out.append([en['g'],en['e'],en['p'],en['x'],lv,spell(en['e']),en['k']])
    for f,c in en['F'].items():
        c={k:v for k,v in c.items()}
        if en['p']=='v':
            if len({v for k,v in c.items()})>1 and not set(c)<={'1','i'} and en['g']!='wissen': continue   # e.g. "vergessen": forget or forgotten
        forms.setdefault(f,[]).append([i,c])
import zlib, fixes
fixes.apply(out,forms)   # wrong genders and forms, see fixes.py
res=dict(v=zlib.crc32(json.dumps([out,forms],ensure_ascii=False).encode()),from_="de",to="en-GB",words=out,forms=forms); res['from']=res.pop('from_')
open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..','words.de-en.json'),'w').write(json.dumps(res,ensure_ascii=False,separators=(',',':')))
print(len(out),'words',len(forms),'forms')
