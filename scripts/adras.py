"""Draws the adras (ikat) cloth of the sign-in page. In ikat the threads are dyed before weaving, so every edge is
feathered along the threads; here each two-pixel thread gets its own small shift. python3 scripts/adras.py out.png w h"""
import sys
import numpy as np
from PIL import Image
out, W, H = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
rng = np.random.default_rng(1448)
LAPIS, DEEP, TURQ, POME, APRI, PALE = [np.array(c, np.uint8) for c in [(36, 67, 168), (22, 38, 95), (11, 122, 117), (180, 35, 60), (245, 167, 66), (238, 241, 247)]]
S = 2; n = W // S; col = 208; rep = 372
white = rng.normal(0, 7.5, n); slow = np.interp(np.arange(n), np.arange(0, n + 9, 9), rng.normal(0, 9, n // 9 + 2)[: len(np.arange(0, n + 9, 9))])
img = np.zeros((H, n, 3), np.uint8); y = np.arange(H)[:, None]; x = np.arange(n)[None, :] * S + S / 2
c = np.floor(x / col); u = np.abs((x - (c + .5) * col) / (col / 2)); yy = y + (white + slow)[None, :] + (c % 2) * rep / 2
cy = (np.floor(yy / rep) + .5) * rep; v = np.abs(yy - cy) / (rep / 2)
d = v + .82 * u ** 1.5                                   # almond
img[:] = np.where((c % 2 == 0)[..., None], LAPIS, DEEP)
for lim, k in [(1.0, PALE), (.94, TURQ), (.70, PALE), (.655, POME), (.40, APRI), (.20, DEEP)]: img[np.broadcast_to(d < lim, img.shape[:2])] = k
hook = (np.abs(v - .985) < .05) & (u > .52) & (u < .9); img[np.broadcast_to(hook, img.shape[:2])] = APRI
seam = u > .955; img[np.broadcast_to(seam, img.shape[:2])] = PALE
shade = rng.normal(1, .035, n)[None, :, None]
img = np.clip(img * shade, 0, 255).astype(np.uint8)
Image.fromarray(np.repeat(img, S, 1)).convert('P', palette=Image.ADAPTIVE, colors=40).save(out)
