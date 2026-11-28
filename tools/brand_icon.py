#!/usr/bin/env python3
"""Ikona aplikacji z grafiki z generatora: podmienia tło na jednolity kolor marki i zapisuje ikony.

Użycie: python3 tools/brand_icon.py obrazek.png [#83C8FD]
- kolor tła obrazka odczytuje z lewego górnego obszaru (ok. 15% od krawędzi),
- tło (także z fakturą) zamienia na jednolity kolor, czarny kontur postaci zostaje ostry,
- wrysowane zaokrąglone rogi zamienia na kolor tła (telefon sam zaokrągla ikonę),
- zapisuje assets/brand/icon-1024.png, assets/icon-512.png, icon-192.png, apple-touch-icon.png.
"""
import sys, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = Image.open(sys.argv[1]).convert("RGB")
target = sys.argv[2] if len(sys.argv) > 2 else "#83C8FD"
BLUE = np.array([int(target[i:i + 2], 16) for i in (1, 3, 5)], float)
W = min(src.size); src = src.crop((0, 0, W, W))
a = np.array(src).astype(float)
s = int(W * 0.15)
BR = np.median(a[s:s + 40, s:s + 40].reshape(-1, 3), axis=0)          # kolor tła z obrazka
k = np.clip((a @ BR) / (BR @ BR), 0, 1.3)                               # piksel ≈ k·tło (mieszanka z czarnym konturem)
resid = np.linalg.norm(a - k[..., None] * BR, axis=-1)
lab, _ = ndimage.label((resid < 18) & (k > 0.05))
seeds = {lab[y, x] for y, x in [(s, s), (s, W - s), (W // 2, s // 2), (W // 2, W - s // 2)] if lab[y, x]}
bg = ndimage.binary_dilation(np.isin(lab, list(seeds)), iterations=2) & (resid < 40)
t = np.clip((k - 0.25) / 0.5, 0, 1)[..., None]
new = np.full(3, 12.0) * (1 - t) + BLUE * t
a[bg] = new[bg]
img = Image.fromarray(np.clip(a, 0, 255).astype("uint8"))
mask = Image.new("L", (W, W), 0); ImageDraw.Draw(mask).rounded_rectangle((int(W * .012),) * 2 + (W - int(W * .012) - 1,) * 2, radius=int(W * .185), fill=255)
out = Image.new("RGB", (W, W), tuple(int(x) for x in BLUE)); out.paste(img, (0, 0), mask)
out = out.resize((1024, 1024), Image.LANCZOS)
out.save(os.path.join(ROOT, "assets/brand/icon-1024.png"), optimize=True)
for name, size in [("icon-192.png", 192), ("icon-512.png", 512), ("apple-touch-icon.png", 180)]:
    out.resize((size, size), Image.LANCZOS).save(os.path.join(ROOT, "assets", name), optimize=True)
print("tło", BR.astype(int), "→", target, "| zapisano ikony w assets/")
