# Checks a finished music file by numbers and draws it: python -I tools/music_look.py file.wav [file2.wav]
import sys, os, json
os.environ['OMP_NUM_THREADS'] = '2'
import numpy as np, soundfile as sf
from scipy.signal import stft
NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']; MAJ = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]); MIN = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
for f in sys.argv[1:]:
    x, SR = sf.read(f, always_2d=True); m = x.mean(1); J = json.load(open(f[:-4] + '.json')); parts = [('ad', J['ad'], J['stab']), ('hunt', J['hunt'], J['friend']), ('chase', J['chase'], J['fall']), ('garden', J['garden'], len(m) / SR)]; print(os.path.basename(f), 'peak', round(float(np.abs(x).max()), 3), 'faster:', J['faster'])
    for n, a, b in parts:
        z = m[int(a * SR):int(b * SR)]; F, T, Z = stft(z, SR, nperseg=16384, noverlap=12288); P = np.abs(Z) ** 2; ok = (F > 100) & (F < 2500); mid = 12 * np.log2(F[ok] / 440) + 69; e = P[ok].sum(1); c = np.zeros(12); np.add.at(c, np.round(mid).astype(int) % 12, np.sqrt(e)); fit = sorted(((np.corrcoef(np.roll(p, k), c)[0, 1], NAMES[k] + s) for k in range(12) for p, s in ((MAJ, ' major'), (MIN, ' minor'))), reverse=True)[:2]
        pk = [i for i in range(2, len(e) - 2) if e[i] == e[i - 2:i + 3].max() and e[i] > e.max() * .003]; off = [abs(mid[i] - round(mid[i])) * 100 for i in pk if F[ok][i] > 250]; jump = np.abs(np.diff(z)).max(); rms = 20 * np.log10(np.sqrt((z ** 2).mean())); print(f"  {n:7} {a:5.1f} to {b:5.1f} s  key {fit[0][1]} ({fit[0][0]:.2f}, then {fit[1][1]} {fit[1][0]:.2f})  out of tune {np.median(off):.0f} cent (middle of {len(off)} peaks)  loud {rms:.1f} dB  under 200 Hz {P[F < 200].sum() / P.sum():.2f}  200 to 2000 {P[(F >= 200) & (F < 2000)].sum() / P.sum():.2f}  biggest step {jump:.2f}")
    for a, b in ((J['stab'] + .1, J['hunt'] - .05), (J['friend'] + .1, J['chase'] - .05), (J['fall'] + .15, J['garden'] - .05)): print('  silence', round(a, 1), 'to', round(b, 1), 'loudest', round(float(np.abs(m[int(a * SR):int(b * SR)]).max()), 5))
    from subprocess import run; run(['ffmpeg', '-v', 'error', '-y', '-i', f, '-lavfi', 'showspectrumpic=s=1800x460:legend=0:scale=log:fscale=log:start=60:stop=12000:color=fire', f[:-4] + '.png'])
