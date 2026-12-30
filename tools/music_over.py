# Do the strikes stay clearly above the music? python -I tools/music_over.py with-music.mp4 table-only.mp4
import sys, subprocess, numpy as np
SR = 24000
def load(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).astype(float)
def lev(x, w=.05): n = int(w * SR); k = len(x) // n; return 20 * np.log10(np.sqrt((x[:k * n].reshape(k, n) ** 2).mean(1)) + 1e-6)
def phone(x): X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X[f < 250] = 0; return np.fft.irfft(X, len(x))
A, B = load(sys.argv[1]), load(sys.argv[2]); n = min(len(A), len(B)); A, B = A[:n], B[:n]
for name, g in (('all speakers', lambda x: x), ('phone, nothing under 250 Hz', phone)):
    a, b = lev(g(A)), lev(g(B)); t = np.arange(len(a)) * .05; print(name)
    for part, s, e in (('ad and first strike', 3.2, 14), ('hunt', 14, 23.1), ('chase', 25.4, 49.6)):
        w = (t >= s) & (t < e); i = np.where(w)[0]; on = [k for k in i[1:-1] if b[k] == b[max(0, k - 6):k + 7].max() and b[k] - np.median(b[max(0, k - 10):k]) > 12]; bed = np.median(a[w]); print(f'  {part:20} strikes {len(on):2}  middle loudness {bed:6.1f} dB  strikes in the mix over it: ' + ' '.join(f'{a[k] - bed:+.0f}' for k in on))
