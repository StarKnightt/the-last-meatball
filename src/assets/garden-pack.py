# Packs the raw CC0 scans of the garden for the web (run by hand: python src/assets/garden-pack.py <assets-src>). Needs numpy, opencv, pillow.
#   garden-sky.webp     the HDRI, one logarithmic curve per channel: x = (pow(1 + 30 * 8, c) - 1) / 30, x in the units of the file
#   garden-blades.webp  eight real blades of grass, cut out and straightened: one column each, tip at the top
#   garden-daisy.webp   six real daisy heads, 3 x 2, with alpha
#   garden-ground.webp, garden-plaster.webp, garden-plaster-n.webp
import sys, cv2, numpy as np
from PIL import Image
S = sys.argv[1] if len(sys.argv) > 1 else 'assets-src'; O = sys.argv[2] if len(sys.argv) > 2 else 'src/assets'
def save(name, rgb, q=80): Image.fromarray(rgb).save(f'{O}/{name}.webp', quality=q, method=6)
# sky
a = cv2.imread(S + '/garden/hdri/je_gray_02_4k.hdr', cv2.IMREAD_UNCHANGED)[:, :, ::-1]
a = cv2.resize(a, (2048, 1024), interpolation=cv2.INTER_AREA); K, X = 30., 8.
# below the horizon only its colour counts (our own lawn covers it): softer there, which packs smaller
low = cv2.GaussianBlur(a, (0, 0), 5); y = np.linspace(0, 1, 1024)[:, None, None]; m = np.clip((y - .56) / .06, 0, 1); a = a * (1 - m) + low * m
save('garden-sky', (np.log(1 + np.clip(a, 0, X) * K) / np.log(1 + X * K) * 255 + .5).astype(np.uint8), 80)
# blades
c = cv2.imread(S + '/garden/Foliage001/Foliage001_2K-JPG_Color.jpg')[:, :, ::-1]; o = cv2.imread(S + '/garden/Foliage001/Foliage001_2K-JPG_Opacity.jpg', 0)
n, l, s, _ = cv2.connectedComponentsWithStats((o > 128).astype(np.uint8)); ids = sorted([i for i in range(1, n) if s[i][4] > 30000 and s[i][2] < 200], key=lambda i: s[i][0]); out = np.zeros((1024, 1024, 3), np.uint8)
for k, i in enumerate(ids[:8]):
    x0, y0, w, h, _ = s[i]; mask = l == i; L = np.zeros(h); R = np.zeros(h)
    for r in range(h):
        q = np.where(mask[y0 + r])[0]; L[r], R[r] = (q[0], q[-1]) if len(q) else (L[r - 1], R[r - 1])
    L = cv2.GaussianBlur(L[:, None].astype(np.float32), (1, 0) if 0 else (1, 31), 6)[:, 0]; R = cv2.GaussianBlur(R[:, None].astype(np.float32), (1, 31), 6)[:, 0]; rows = np.linspace(4, h - 30, 1024).astype(int); u = np.linspace(.14, .86, 128)
    mx = (L[rows][:, None] + (R - L)[rows][:, None] * u[None]).astype(np.float32); my = np.repeat((y0 + rows)[:, None], 128, 1).astype(np.float32); t = cv2.remap(c, mx, my, cv2.INTER_LINEAR); t = cv2.addWeighted(cv2.GaussianBlur(t, (1, 121), 26), .8, t, .2, 0); out[:, k * 128:(k + 1) * 128] = t  # smoother along the blade: the veins stay, the spots go
save('garden-blades', out, 82)
# daisies
c = cv2.imread(S + '/garden/FlowerSet001/FlowerSet001_2K-JPG_Color.jpg')[:, :, ::-1]; o = cv2.imread(S + '/garden/FlowerSet001/FlowerSet001_2K-JPG_Opacity.jpg', 0); d = cv2.imread(S + '/garden/FlowerSet001/FlowerSet001_2K-JPG_Displacement.jpg', 0)
n, l, s, cc = cv2.connectedComponentsWithStats((o > 128).astype(np.uint8)); ids = sorted([i for i in range(1, n) if s[i][4] > 100000], key=lambda i: (cc[i][1] > 1000, cc[i][0])); out = np.zeros((682, 1023, 4), np.uint8)
for k, i in enumerate(ids[:6]):
    x0, y0, w, h, _ = s[i]; mask = (l == i).astype(np.uint8) * 255; yel = (c[:, :, 2] < 110) & (c[:, :, 0] > 140) & (l == i); yy, xx = np.where(yel); X0, Y0 = np.median(xx), np.median(yy); H = max(X0 - x0, x0 + w - X0, Y0 - y0, y0 + h - Y0) + 4
    M = np.float32([[341 / (2 * H), 0, 170.5 - X0 * 341 / (2 * H)], [0, 341 / (2 * H), 170.5 - Y0 * 341 / (2 * H)]]); big = c.copy(); er = cv2.erode(mask, np.ones((5, 5), np.uint8)); fill = c.astype(np.float32) * (er[:, :, None] > 0); wt = (er > 0).astype(np.float32)
    f = cv2.GaussianBlur(fill, (0, 0), 9) / np.maximum(cv2.GaussianBlur(wt, (0, 0), 9), 1e-3)[:, :, None]; big = np.where(er[:, :, None] > 0, c, np.clip(f, 0, 255)).astype(np.uint8)
    t = cv2.warpAffine(big, M, (341, 341), flags=cv2.INTER_AREA); al = cv2.warpAffine(cv2.GaussianBlur(mask, (0, 0), 1.5), M, (341, 341), flags=cv2.INTER_AREA); q, r = k % 3, k // 3; out[r * 341:(r + 1) * 341, q * 341:(q + 1) * 341] = np.dstack([t, al])
Image.fromarray(out).resize((1024, 683), Image.LANCZOS).save(f'{O}/garden-daisy.webp', quality=84, method=6, exact=True)
def small(p, name, w, q, gain=None):
    t = cv2.resize(cv2.imread(S + p)[:, :, ::-1], (w, w), interpolation=cv2.INTER_AREA); save(name, t, q)
small('/garden/leafy_grass/leafy_grass_diff_2k.jpg', 'garden-ground', 1024, 62)
small('/kitchen/painted_plaster_wall/painted_plaster_wall_diff_2k.jpg', 'garden-plaster', 1024, 78)
small('/kitchen/painted_plaster_wall/painted_plaster_wall_nor_gl_2k.jpg', 'garden-plaster-n', 1024, 72)
