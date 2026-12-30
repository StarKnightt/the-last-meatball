# The music of the film, written and played by code: plucked strings (a delay line that eats its own tail), reeds, bows, a tambourine, stamping feet. No samples, no model song.
#   python -I tools/music_code.py <out folder> [times.json]      (any Python with numpy, scipy and soundfile will do; processor only, a few seconds)
# One arc, everything in D. The advertisement: a slow serenade, and the fork stabs exactly where its last note should come. The hunt: a tarantella in D minor that gets faster and
# faster. The fall: nothing. The garden: the serenade again, alone and slow, and this time the last note comes.
import sys, os, json
os.environ['OMP_NUM_THREADS'] = '2'
import numpy as np, soundfile as sf
from scipy.signal import lfilter, butter, sosfilt, fftconvolve
SR = 48000; rng = np.random.default_rng(7); N_ = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}; N_['Bb'] = 10; N_['Eb'] = 3
hz = lambda n: 440 * 2 ** ((N_[n[:-1]] + 12 * (int(n[-1]) + 1) - 69) / 12)
band = lambda x, lo=None, hi=None, o=2: sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos') if lo and hi else butter(o, lo or hi, 'high' if lo else 'low', fs=SR, output='sos'), x)

def string(f, sec, bright=.5, live=.9965, pick=.13, soft=0.):
    # the delay is one turn of the wave: whole samples, the rest of a sample, and the little that the damping itself takes. So it is in tune
    n = int(sec * SR); T = SR / f; s = .50 - .30 * bright; N = int(T - s); fr = T - s - N; m = N + 2; burst = np.zeros(n); k = min(n, m); p = .90 - .42 * bright; e = lfilter([1 - p], [1, -p], rng.uniform(-1, 1, k)); e -= e.mean(); e /= np.abs(e).max() + 1e-9
    burst[:k] = e * np.hanning(2 * k)[k // 2:k // 2 + k] if soft else e * np.minimum(1, np.arange(k) / 6); d = max(1, int(m * pick)); burst[d:] -= .85 * burst[:-d].copy(); g = live ** min(1, 220 / f) if f < 220 else live; a = np.zeros(N + 3); a[0] = 1; a[N] = -g * (1 - fr) * (1 - s); a[N + 1] = -g * (fr * (1 - s) + (1 - fr) * s); a[N + 2] = -g * fr * s; return lfilter([1], a, burst)

def mandolin(f, sec, v=1., bright=.75):
    x = sum(string(f * 2 ** (c / 1200), sec, bright, .9958, .10 + .02 * i) for i, c in enumerate((-3.5, 3.))); x = band(x, None, 5200, 1); x = x + .8 * band(x, 380, 700) + .25 * band(x, 1400, 2400); n = len(x); x *= np.exp(-np.arange(n) / SR * 3.2); x[-min(n, 900):] *= np.linspace(1, 0, min(n, 900)); return x * v * .42
def tremolo(f, sec, v=1., rate=13.5):
    n = int(sec * SR); out = np.zeros(n + SR // 3); t = 0.; i = 0
    while t < sec - .03: q = mandolin(f, .34, v * (.62 + .38 * min(1, t / .25)) * (1 if i % 2 == 0 else .80) * rng.uniform(.88, 1.06), .55 + .2 * rng.random()); a = int(t * SR); out[a:a + len(q)] += q[:len(out) - a]; t += 1 / rate * rng.uniform(.94, 1.06); i += 1
    return out * .82
guitar = lambda f, sec, v=1.: (lambda x: (x + .35 * band(x, 90, 240)) * np.exp(-np.arange(len(x)) / SR * 1.5) * v * .34)(string(f, sec, .30, .9976, .22, 1))
def bass(f, sec, v=1.):
    x = string(f, sec, .16, .9982, .30, 1); t = np.arange(len(x)) / SR; x = x * .8 + (.55 * np.sin(2 * np.pi * f * t) + .34 * np.sin(4 * np.pi * f * t) + .16 * np.sin(6 * np.pi * f * t)) * np.exp(-t * 4.5); x *= np.minimum(1, t / .004); x[-600:] *= np.linspace(1, 0, 600); return x * v * .40
def reeds(fs, sec, v=1., at=.05, shake=0.):
    n = int(sec * SR); t = np.arange(n) / SR; x = np.zeros(n); bel = 1 + shake * np.sin(2 * np.pi * 5.2 * t)
    for f in fs:
        for c in (-7, 0, 8):
            p = 2 * np.pi * f * 2 ** (c / 1200) * t + rng.uniform(0, 6)
            for h in range(1, 15):
                if f * h < 9000: x += np.sin(h * p) * h ** -1.15 * (1.25 if h % 2 else .8) * (.55 if c else 1)
    x = band(x, 160, 4200, 1) * bel * np.minimum(1, t / at) * np.minimum(1, (sec - t) / .05).clip(0); return x * v * .030 / max(1, len(fs) ** .5)
def bows(f, sec, v=1., short=True):
    n = int(sec * SR); t = np.arange(n) / SR; x = np.zeros(n)
    for i in range(5): vib = .0035 * np.sin(2 * np.pi * (5.4 + .3 * i) * t + i); p = np.cumsum(f * 2 ** ((i - 2) * 5 / 1200) * (1 + vib)) / SR; x += 2 * (p % 1) - 1
    env = np.minimum(1, t / .018) * (np.exp(-t * 6) * .8 + .2 if short else 1) * np.minimum(1, (sec - t) / .03).clip(0); x = band(x, 220, 5200, 1) + .7 * band(x, 900, 2600); return x * env * v * .055
def jingle(v=1., long=.09):
    n = int(.32 * SR); t = np.arange(n) / SR; x = .7 * band(rng.uniform(-1, 1, n), 5200, 11000) * np.exp(-t / long * 1.4) + sum(np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * np.exp(-t / long) for f in (4310, 5230, 6170, 7440, 8650, 9800)) * .16; return x * np.minimum(1, t / .002) * v * .115
def skin(v=1.): n = int(.16 * SR); t = np.arange(n) / SR; return (np.sin(2 * np.pi * (210 * t + 6 * (1 - np.exp(-t * 60)))) * np.exp(-t * 34) + .5 * band(rng.uniform(-1, 1, n), 300, 1800) * np.exp(-t * 60)) * v * .34
def stamp(v=1.): n = int(.26 * SR); t = np.arange(n) / SR; return (np.sin(2 * np.pi * (62 * t + 1.6 * (1 - np.exp(-t * 40)))) * np.exp(-t * 17) + .75 * np.sin(2 * np.pi * 236 * t) * np.exp(-t * 42) + .55 * band(rng.uniform(-1, 1, n), 180, 900) * np.exp(-t * 48)) * v * .55
def clap(v=1.): n = int(.14 * SR); t = np.arange(n) / SR; e = sum(np.where(t > d, np.exp(-(t - d) * (150 if d < .02 else 42)), 0) for d in (0, .008, .017, .026)); return band(rng.uniform(-1, 1, n), 700, 3400) * e * v * .42
def piano(f, sec, v=1.):
    n = int(sec * SR); t = np.arange(n) / SR; x = sum(np.sin(2 * np.pi * f * h * np.sqrt(1 + .00035 * h * h) * 2 ** (c / 1200) * t) * h ** -1.7 * np.exp(-t * (.9 + .55 * h)) for h in range(1, 10) for c in (-1.2, 1.4)); x += .05 * band(rng.uniform(-1, 1, n), 200, 1400) * np.exp(-t * 70); return x * np.minimum(1, t / .006) * np.minimum(1, (sec - t) / .2).clip(0) * v * .20

class Track:
    def __init__(self, sec): self.x = np.zeros((int((sec + 3) * SR), 2)); self.wet = np.zeros(len(self.x))
    def put(self, t, y, pan=0., wet=.2, loose=.004):
        a = int(max(0, t + rng.uniform(-loose, loose)) * SR); b = min(len(self.x), a + len(y)); y = y[:b - a]; th = (pan + 1) * np.pi / 4; self.x[a:b, 0] += y * np.cos(th); self.x[a:b, 1] += y * np.sin(th); self.wet[a:b] += y * wet
    def out(self, room=1.0):
        n = int(room * SR); t = np.arange(n) / SR; ir = [band(rng.standard_normal(n), 220, 5200, 1) * np.exp(-t * 6.2 / room) * np.minimum(1, t / .012) for _ in 'lr']; w = np.stack([fftconvolve(self.wet, i)[:len(self.x)] for i in ir], 1); return self.x + w * .055

# ---- the serenade, three beats in a bar: its last note is written, but the fork comes first
SONG = [('D3', 'F#3 A3 D4', [('F#5', 0, 1.5), ('E5', 1.5, .5), ('D5', 2, 1)]), ('B2', 'F#3 B3 D4', [('F#5', 0, 1), ('A5', 1, 2)]), ('G2', 'G3 B3 D4', [('B5', 0, 1.5), ('A5', 1.5, .5), ('G5', 2, 1)]), ('A2', 'E3 G3 C#4', [('F#5', 0, 1), ('E5', 1, 1), ('C#5', 2, 1)])]
LASTNOTE = ('D3', 'F#3 A3 D4', [('D5', 0, 3)])
def serenade(T, t0, bar, lead, alone=False, end=False):
    b = bar / 3; bars = SONG + ([LASTNOTE] if end else [])
    for i, (lo, ch, mel) in enumerate(bars):
        t = t0 + i * bar; last = end and i == len(bars) - 1; ch = ch.split()
        if not alone: T.put(t, bass(hz(lo), bar * .9, .75), 0, .08); [T.put(t + b * k, guitar(hz(c), b * 1.6, .34), .25, .2, .010) for k in (1, 2) for c in ch]; T.put(t, reeds([hz(c) for c in ch], bar * 1.02, .75, .25, .10), -.3, .3)
        else:
            for k, c in enumerate([lo] + ch if not last else [lo] + ch): T.put(t + b * (k * .75 if not last else k * .16), guitar(hz(c), bar * (1.3 if last else .95), .34), .22, .35, .012)
        for n, at, d in mel:
            if lead == 'mandolin': T.put(t + at * b, tremolo(hz(n), d * b * (1.0 if not last else .9), .95 if not alone else .72, 13.5 if not alone else 11) if d * b > .5 else mandolin(hz(n), d * b * 1.8, 1.05), -.12, .30 if not alone else .55)
            elif lead == 'piano': T.put(t + at * b, piano(hz(n), max(1.6, d * b * 2.2), .9), -.05, .6)
            else: T.put(t + at * b, reeds([hz(n)], d * b * .98, 2.6, .05, .14), -.12, .35); T.put(t + at * b, mandolin(hz(n) / 2, d * b * 1.6, .45), .3, .3)
    return t0 + len(bars) * bar

# ---- the tarantella, six quick notes in a bar. '.' is a rest
A = [('D', 'D5 E5 F5 A5 F5 E5'), ('D', 'D5 F5 A5 D6 . A5'), ('g', 'Bb5 A5 G5 D5 G5 Bb5'), ('D', 'A5 . F5 D5 . A4'), ('A', 'C#5 E5 G5 Bb5 G5 E5'), ('D', 'F5 . D5 A4 D5 F5'), ('A', 'E5 G5 Bb5 A5 G5 E5'), ('D', 'D5 . A4 D5 . .')]
B = [('F', 'C6 A5 F5 C5 F5 A5'), ('C', 'Bb5 G5 E5 C5 E5 G5'), ('D', 'A5 D6 F6 E6 D6 A5'), ('A', 'C#6 . A5 E5 A5 C#6'), ('g', 'D6 Bb5 G5 D5 G5 Bb5'), ('D', 'F6 D6 A5 F5 A5 D6'), ('A', 'E6 C#6 A5 G5 E5 C#5'), ('D', 'D5 . A5 D6 . .')]
CH = {'D': ('D3', 'A2', 'F3 A3 D4'), 'g': ('G2', 'D3', 'G3 Bb3 D4'), 'A': ('A2', 'E3', 'G3 C#4 E4'), 'F': ('F2', 'C3', 'F3 A3 C4'), 'C': ('C3', 'G2', 'E3 G3 Bb3')}
def dance(T, bars, times, how):
    """times: where every bar begins, one more than there are bars. how(i): how wild, 0 to 1."""
    for i, (c, notes) in enumerate(bars):
        t, L = times[i], times[i + 1] - times[i]; e = L / 6; w = how(i); lo, lo2, ch = CH[c]; ch = [hz(x) for x in ch.split()]; sneak = w < .2
        T.put(t, bass(hz(lo), L * .42, .75 + .25 * w), 0, .06); T.put(t + 3 * e, bass(hz(lo2), L * .40, .6 + .25 * w), 0, .06)
        for k in (2, 5) if sneak else (1, 2, 4, 5): T.put(t + k * e, reeds(ch, e * .72, (.55 if sneak else .75) + .5 * w, .012), -.35, .15); T.put(t + k * e, guitar(ch[k % 3], e * 1.4, .30 + .2 * w), .35, .1)
        for k, n in enumerate(notes.split()):
            if n == '.' or sneak and k in (1, 4) and i % 2: continue
            f = hz(n) / (2 if sneak else 1); acc = 1.15 if k in (0, 3) else .82; T.put(t + k * e, mandolin(f, e * 2.0, acc * (.80 + .35 * w), .6 + .3 * w), -.15, .14)
            if sneak: T.put(t + k * e, bows(f, e * .5, .42 * acc), .3, .22)
            if w > .45: T.put(t + k * e, bows(f, e * .92, .62 * acc * w), .30, .22); 
            if w > .8 and k in (0, 3): T.put(t + k * e, bows(f / 2, e * 1.8, .8 * w), .1, .2)
        for k in range(6):
            if sneak and k not in (0, 3): continue
            T.put(t + k * e, jingle((.85 if k in (0, 3) else .38) * (.35 + .65 * w)), .18, .12)
        if not sneak: T.put(t, skin(.6 + .4 * w), .18, .1); T.put(t + 3 * e, skin(.45 + .4 * w), .18, .1)
        if w > .35: T.put(t, stamp(.55 + .45 * w), 0, .12); T.put(t + 3 * e, clap(.45 + .5 * w), -.25, .22)
        if w > .7: T.put(t + 3 * e, stamp(.42), 0, .1)

def main():
    out = os.path.abspath(sys.argv[1]); os.makedirs(out, exist_ok=True); F = dict(ad=3.20, stab=10.30, hunt=12.9, friend=22.0, chase=24.9, fall=48.9, garden=60.7, end=72.7)
    if len(sys.argv) > 2: F.update(json.load(open(sys.argv[2])))
    for name, lead, solo in (('code-A', 'mandolin', 'mandolin'), ('code-B', 'reeds', 'piano')):
        T = Track(F['end']); bar = (F['stab'] - F['ad']) / 4; serenade(T, F['ad'], bar, lead)
        # the hunt before the friend: as many bars as fit at about 116, they stop on the note before the end
        n = max(4, round((F['friend'] - F['hunt']) / 1.02)); s = np.linspace(F['hunt'], F['friend'], n + 1); dance(T, (A + A)[:n], s, lambda i: .12 if i < n - 3 else .30)
        # the chase: every bar a little shorter than the one before
        D = F['fall'] - F['chase']; k = 32; r = .9890; lens = r ** np.arange(k); lens *= D / lens.sum(); c = F['chase'] + np.concatenate([[0], np.cumsum(lens)]); dance(T, A + B + A + B, c, lambda i: .42 + .58 * min(1, i / 22))
        dry = Track(F['end']); dry.x, dry.wet = T.x, T.wet; y = dry.out(.9); cutat = lambda t, f=.012: (int(t * SR), int(f * SR))
        for t, q in ((F['stab'], F['hunt']), (F['friend'], F['chase']), (F['fall'], F['garden'])): a, f = cutat(t, .014 if t != F['fall'] else .05); y[a:a + f] *= np.linspace(1, 0, f)[:, None]; y[a + f:int(q * SR) - 480] = 0
        G = Track(F['end']); gbar = 2.45; g0 = F['garden']; done = serenade(G, g0, gbar, solo, True, True); y += G.out(2.2)[:len(y)]; y = y[:int((max(F['end'], done) + 1.) * SR)]
        # loudness of the parts to each other, then a little glue
        def lev(a, b, db): i, j = int(a * SR), int(b * SR); z = y[i:j]; now = 20 * np.log10(np.sqrt((z ** 2).mean()) + 1e-9); y[i:j] = z * 10 ** ((db - now) / 20)
        lev(F['ad'], F['stab'], -21.); lev(F['hunt'], F['friend'], -20.); lev(F['chase'], F['fall'], -15.5); lev(F['garden'] - .01, len(y) / SR, -23.); i = int(F['chase'] * SR); j = int(F['fall'] * SR); y[i:j] *= np.linspace(.80, 1.12, j - i)[:, None]; y = np.tanh(y * 1.25) / 1.25; y *= .84 / max(.84, np.abs(y).max()); f = int(1.2 * SR); y[-f:] *= np.linspace(1, 0, f)[:, None]
        sf.write(os.path.join(out, name + '.wav'), y, SR, subtype='PCM_16'); json.dump(dict(F, bar_ad=round(bar, 4), hunt_bars=[round(float(t), 3) for t in s], chase_bars=[round(float(t), 3) for t in c], garden_bars=[round(g0 + i * gbar, 3) for i in range(6)], faster=[round(60 / (c[1] - c[0]) * 2, 1), round(60 / (c[-1] - c[-2]) * 2, 1)]), open(os.path.join(out, name + '.json'), 'w'), indent=1); print(name, round(len(y) / SR, 1), 's, chase from', round(120 / (c[1] - c[0]), 0), 'to', round(120 / (c[-1] - c[-2]), 0), 'beats a minute, peak', round(float(np.abs(y).max()), 2), flush=True)

def phone():
    """The short upright film: a wild dance, nothing for the dog, and the end of the serenade."""
    out = os.path.abspath(sys.argv[1]); a, b, c, end = 2.6, 7.2, 9.7, 13.3; T = Track(end); t = np.linspace(a, b, 7); dance(T, B[:4] + B[6:8], t, lambda i: .85 + .15 * i / 5); y = T.out(.9); f = int(.05 * SR); i = int(b * SR); y[i:i + f] *= np.linspace(1, 0, f)[:, None]; y[i + f:] = 0
    G = Track(end); g = 1.28
    for k, (lo, ch, mel) in enumerate([SONG[3], LASTNOTE]):
        t0 = c + k * g; q = g / 3; last = k == 1
        for j, n in enumerate([lo] + ch.split()): G.put(t0 + q * (j * .75 if not last else j * .16), guitar(hz(n), g * (1.6 if last else .95), .34), .22, .35, .012)
        for n, at, d in mel: G.put(t0 + at * q, tremolo(hz(n), min(d * q, 1.9), .72, 11) if d * q > .5 else mandolin(hz(n), d * q * 1.8, 1.05), -.12, .55)
    y = y[:int(end * SR)]; y = y + G.out(2.2)[:len(y)]
    for p, q, db in ((a, b, -15.5), (c, end, -21.)): i, j = int(p * SR), int(q * SR); z = y[i:j]; y[i:j] = z * 10 ** ((db - 20 * np.log10(np.sqrt((z ** 2).mean()) + 1e-9)) / 20)
    y = np.tanh(y * 1.25) / 1.25; y *= .84 / max(.84, np.abs(y).max()); f = int(.8 * SR); y[-f:] *= np.linspace(1, 0, f)[:, None]; sf.write(os.path.join(out, 'phone.wav'), y, SR, subtype='PCM_16'); print('phone', round(len(y) / SR, 1), 's, peak', round(float(np.abs(y).max()), 2))

main(); phone()
