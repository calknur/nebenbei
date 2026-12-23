#!/usr/bin/env python3
"""Records every English word form of Nebenbei with a Kokoro voice (Apache 2.0).
Each word is spoken after a short sentence, because Kokoro slurs words spoken alone, and then cut out.
Only words that are not in ../voice yet are recorded; add --all to record everything again (about 45 minutes a voice).
python3 record.py <model folder with kokoro-timestamped.onnx and voices-v1.0.bin> <bm_fable or bf_emma> <output folder> [--all]"""
import glob, json, os, re, sys, time, wave
import numpy as np, onnxruntime as ort
from kokoro_onnx.tokenizer import Tokenizer
ALL = '--all' in sys.argv; M, NAME, OUT = [a for a in sys.argv[1:] if a != '--all'][:3]; HERE = os.path.dirname(os.path.abspath(__file__)); SR = 24000
P = json.load(open(HERE + '/phonemes.json')); T = Tokenizer(); V = np.load(M + '/voices-v1.0.bin')[NAME]
o = ort.SessionOptions(); o.intra_op_num_threads = int(os.environ.get("THREADS", 4))
S = ort.InferenceSession(M + '/kokoro-timestamped.onnx', o, providers=['CPUExecutionProvider']); N = [i.name for i in S.get_inputs()]
PRE = 'plˈiːz lˈɪsᵊn, ənd ðˈɛn ɹəpˈiːt ðə wˈɜːd. '
def loud(a):
    r = np.sqrt((a[np.abs(a) > .02 * np.abs(a).max()] ** 2).mean()); a = a * (.11 / r); p = np.abs(a).max(); return a * (.95 / p) if p > .95 else a
def word(ph):
    ids = [0] + T.tokenize(PRE + ph + '.') + [0]; n0 = 1 + len(T.tokenize(PRE)); b = 120
    a, d = S.run(None, {N[0]: np.array([ids]), N[1]: V[len(ids) - 2].reshape(1, 256).astype('float32'), N[2]: np.array([.88], 'float32')})
    a = a.reshape(-1); d = d.reshape(-1); c = np.r_[0, np.cumsum(d)] * 600 - (d.sum() * 600 - len(a))
    s, f, g = int(c[n0]), int(c[len(ids) - 2]), int(c[n0 - 2])
    rms = lambda x: np.array([np.sqrt((x[i:i + b] ** 2).mean()) for i in range(0, max(b, len(x) - b), b)])
    e = rms(a[g:s + 240]); m = max(g + int(len(e) - 1 - np.argmin(e[::-1])) * b, s - int(.09 * SR))
    t = rms(a[f - int(.05 * SR):f + int(.22 * SR)]); q = np.where(t < .04 * rms(a[s:f]).max())[0]
    z = f + int(q[0]) * b if len(q) else f + int(.12 * SR)
    y = a[m:min(len(a), z)].copy(); y[:120] *= np.linspace(0, 1, 120); q = min(1000, len(y) // 4); y[-q:] *= np.linspace(1, 0, q); return loud(y)
fn = lambda w: re.sub(r'[^A-Za-z|]', '_', w).replace('|', '-')
os.makedirs(OUT, exist_ok=True); t = time.time(); n = 0
HAVE = set()
if not ALL:
    for f in glob.glob(f"{HERE}/../voice/{NAME.split('_')[-1]}/*.json"): HAVE |= set(json.load(open(f)))
for w, ph in P.items():
    if w.lower() in HAVE: continue
    f = f'{OUT}/{fn(w)}.wav'
    if os.path.exists(f): continue
    a = word(ph)
    with wave.open(f + '.tmp', 'wb') as h: h.setnchannels(1); h.setsampwidth(2); h.setframerate(SR); h.writeframes((a * 32767).astype('<i2').tobytes())
    os.rename(f + '.tmp', f); n += 1
    if n % 100 == 0: print(n, '%.2f s each' % ((time.time() - t) / n), flush=True)
print('done', n, flush=True)
