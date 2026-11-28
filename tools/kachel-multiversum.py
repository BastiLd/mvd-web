"""Malt das Bild der Kachel „Eine Karte ohne Ende“ (Startseite, Community-Seite):
ein Stück Multiversum mit Spiralgalaxien, Sternen und dem Lichtfaden.

Aufruf (im Ordner „MVD Web“):  python tools/kachel-multiversum.py
Ergebnis: assets/images/kachel-multiversum.jpg
Der Zufall ist fest eingestellt (SEED) – gleiche Zahl, gleiches Bild.
"""
import numpy as np
from PIL import Image, ImageFilter

W, H, SEED = 1400, 800, 31081939
rng = np.random.default_rng(SEED)
img = np.zeros((H, W, 3), np.float32)


def splat(x, y, col, amp):
    """Punkte (x, y) mit Farbe col und Helligkeit amp aufaddieren."""
    xi, yi = np.round(x).astype(int), np.round(y).astype(int)
    ok = (xi >= 0) & (xi < W) & (yi >= 0) & (yi < H)
    for c in range(3):
        np.add.at(img[:, :, c], (yi[ok], xi[ok]), (amp[ok] if np.ndim(amp) else amp) * col[c])


def galaxy(cx, cy, R, col, core, arms=2, turns=1.6, tilt=0.55, rot=0.0, n=26000):
    t = rng.random(n) ** 0.75                       # 0 = Kern, 1 = Rand
    arm = rng.integers(0, arms, n)
    ang = t * turns * 2 * np.pi + arm * 2 * np.pi / arms + rng.normal(0, 0.16 + 0.1 * t, n)
    r = R * t + rng.normal(0, R * 0.025, n)
    x, y = np.cos(ang) * r, np.sin(ang) * r * tilt
    c, s = np.cos(rot), np.sin(rot)
    amp = (1.15 - t) * rng.random(n) ** 2 * 1.6
    splat(cx + x * c - y * s, cy + x * s + y * c, col, amp)
    # heller Kern
    k = 5000
    kr = np.abs(rng.normal(0, R * 0.09, k))
    ka = rng.random(k) * 2 * np.pi
    kx, ky = np.cos(ka) * kr, np.sin(ka) * kr * tilt
    splat(cx + kx * c - ky * s, cy + kx * s + ky * c, core, np.full(k, 1.3))
    # einzelne helle Sterne in den Armen
    pick = rng.random(n) < 0.012
    splat(cx + (x * c - y * s)[pick], cy + (x * s + y * c)[pick], (1.0, 0.75, 0.95), np.full(pick.sum(), 9.0))


# Galaxien: die Heimat groß und blau, daneben grün, pink, gold
galaxy(690, 330, 300, (0.25, 0.55, 1.0), (0.8, 0.9, 1.0), turns=1.7, tilt=0.62, rot=-0.25, n=42000)
galaxy(215, 250, 150, (0.25, 1.0, 0.45), (0.8, 1.0, 0.8), turns=1.5, tilt=0.7, rot=0.5)
galaxy(1180, 215, 165, (1.0, 0.3, 0.85), (1.0, 0.8, 0.95), turns=1.3, tilt=0.75, rot=2.2)
galaxy(1090, 640, 110, (1.0, 0.7, 0.2), (1.0, 0.95, 0.7), turns=1.4, tilt=0.5, rot=1.0, n=14000)
galaxy(330, 650, 90, (0.6, 0.4, 1.0), (0.9, 0.85, 1.0), turns=1.2, tilt=0.6, rot=-1.0, n=11000)

sharp = img.copy()

# Sterne im Hintergrund
n = 2600
splat(rng.random(n) * W, rng.random(n) * H, (0.85, 0.9, 1.0), rng.random(n) ** 4 * 5 + 0.25)
big = 46
bx, by = rng.random(big) * W, rng.random(big) * H
stars = img - sharp

# Lichtfaden der Geschichte: vom Kern der Heimatgalaxie nach rechts hinaus
t = np.linspace(0, 1, 5000)
fx = 690 + t * 760
fy = 330 + np.sin(t * 5.0) * 26 - t * 70 + t * t * 60
splat(fx, fy, (1.0, 0.86, 0.5), np.full(t.size, 0.9))
for k in np.linspace(0.12, 0.92, 7):                 # Splitter-Punkte auf dem Faden
    i = int(k * (t.size - 1))
    a = rng.random(260) * 2 * np.pi
    rr = np.abs(rng.normal(0, 3.0, 260))
    splat(fx[i] + np.cos(a) * rr, fy[i] + np.sin(a) * rr, (0.7, 0.9, 1.0), np.full(260, 1.6))


def blur(a, rad, gain):
    # vor dem Runden verrauschen, sonst gibt es bei schwachem Schein sichtbare Stufen
    u = Image.fromarray(np.clip(a * 60 + rng.random(a.shape), 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(rad))
    return np.asarray(u, np.float32) / 60 * gain


out = img * 0.9 + blur(img, 2.2, 2.6) + blur(img, 9, 5.0) + blur(img, 34, 9.0)

# große Sterne mit Strahlenkreuz
yy, xx = np.mgrid[0:H, 0:W]
for x0, y0 in zip(bx, by):
    d2 = (xx - x0) ** 2 + (yy - y0) ** 2
    cross = np.exp(-np.abs(xx - x0) / 7) * np.exp(-np.abs(yy - y0) * 1.6) + np.exp(-np.abs(yy - y0) / 7) * np.exp(-np.abs(xx - x0) * 1.6)
    s = np.exp(-d2 / 3.0) * 2.2 + cross * 0.8
    out += s[:, :, None] * np.array([0.9, 0.93, 1.0]) * (0.4 + rng.random() * 0.9)

# dunkler, leicht violetter Grund
gy = yy / H
bg = np.stack([0.018 + 0.03 * gy, 0.02 + 0.012 * gy, 0.05 + 0.03 * (1 - gy)], 2)
out = bg + out * 0.13
out = 1 - np.exp(-out * 2.3)                         # weich ausbrennen statt hart abschneiden
Image.fromarray((np.clip(out, 0, 1) ** 0.9 * 255).astype(np.uint8)).save(
    "assets/images/kachel-multiversum.jpg", quality=88)
print("assets/images/kachel-multiversum.jpg")
