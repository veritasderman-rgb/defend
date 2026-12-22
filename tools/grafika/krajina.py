"""Upeče texturu krajiny: zimní noc z výšky. Barva se zapečeným reliéfem a zvlášť světla sídel.

Obrysy bere ze src/ui/mapa/zeme.ts, sídla a řeky z tools/grafika/sidla.json, takže všechno sedí na mapu ve hře.
Spuštění: python3 tools/grafika/krajina.py   (potřebuje numpy, scipy, opencv)
Výstup: src/ui/svet/textury/krajina-*.webp a svetla-*.webp ve dvou velikostech.
"""
import json, re, sys
from pathlib import Path
import cv2
import numpy as np
from scipy.spatial import cKDTree

KOREN = Path(__file__).resolve().parents[2]
VEN = KOREN / 'src/ui/svet/textury'
W, H = 2560, 2150
VW, VH, LON0, LAT0, PX_LON, PX_LAT = 1000, 840, 21.3, 54.0, 49.5, 83
rng = np.random.default_rng(7)

zeme = (KOREN / 'src/ui/mapa/zeme.ts').read_text()
DATA = json.loads((KOREN / 'tools/grafika/sidla.json').read_text())


def pole(zdroj, jmeno):
    """Vytáhne číselnou konstantu z TypeScriptu."""
    i = zdroj.index('= [', zdroj.index(f'const {jmeno}')) + 2
    hl, j = 0, i
    while True:
        hl += {'[': 1, ']': -1}.get(zdroj[j], 0)
        j += 1
        if hl == 0:
            break
    text = re.sub(r'//.*', '', zdroj[i:j])
    return eval(text, {'__builtins__': {}})


def body(r, m=100.0):
    a = np.array(r, float).reshape(-1, 2) / m
    return np.stack([(a[:, 0] - LON0) * PX_LON / VW * W, (LAT0 - a[:, 1]) * PX_LAT / VH * H], 1)


SS = 8


def maska(mnoho):
    m = np.zeros((H, W), np.uint8)
    for r in mnoho:
        cv2.fillPoly(m, [np.round(body(r) * SS).astype(np.int32)], 255, cv2.LINE_AA, 3)
    return m.astype(np.float32) / 255


def cara(rr, sirka, m=100.0, zavrit=False):
    v = np.zeros((H, W), np.uint8)
    for r in rr:
        cv2.polylines(v, [np.round(body(r, m) * SS).astype(np.int32)], zavrit, 255, sirka, cv2.LINE_AA, 3)
    return v.astype(np.float32) / 255


def rozmaz(a, s):
    if s < 6:
        return cv2.GaussianBlur(a, (0, 0), s)
    q = max(1, int(s / 3))
    m = cv2.resize(a, (W // q, H // q), interpolation=cv2.INTER_AREA)
    return cv2.resize(cv2.GaussianBlur(m, (0, 0), s / q), (W, H), interpolation=cv2.INTER_CUBIC)


def sum2(bunka, seed):
    """Hladký šum s velikostí buňky v pixelech, 0 až 1."""
    r = np.random.default_rng(seed)
    gh, gw = int(H / bunka) + 4, int(W / bunka) + 4
    m = r.random((gh, gw)).astype(np.float32)
    v = cv2.resize(m, (int(gw * bunka), int(gh * bunka)), interpolation=cv2.INTER_CUBIC)
    return v[:H, :W]


def fraktal(bunka, seed, okt=5, pokles=0.5):
    v, a, s = np.zeros((H, W), np.float32), 1.0, 0.0
    for i in range(okt):
        v += a * sum2(max(2.0, bunka / 2**i), seed + i)
        s += a
        a *= pokles
    return v / s


ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
lon = LON0 + xs / W * VW / PX_LON
lat = LAT0 - ys / H * VH / PX_LAT


def krok(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


pev, ukr = maska(pole(zeme, 'PEVNINA')), maska(pole(zeme, 'UKRAJINA'))
pev = np.maximum(pev, ukr)

# ---------- reliéf ----------
t = np.clip(((lon - 22.3) * 2.9 + (49.2 - lat) * 1.5) / 10.7, 0, 1.6)
dk = np.hypot((lon - (22.3 + 2.9 * t)) * 0.7, lat - (49.2 - 1.5 * t))
dr = np.hypot((lon - 25.6) * 0.7, (lat - 46.4) * 0.8)
krym = np.hypot((lon - 34.3) * 0.5, (lat - 44.68) * 2.4)
hory = np.exp(-dk * dk * 3.2) + 0.8 * np.exp(-dr * dr * 1.6) + 0.6 * np.exp(-krym * krym * 3)
# hřebeny: absolutní hodnota šumu dělá ostré hrany a údolí
hreb = 1 - np.abs(fraktal(100, 40, 6, 0.5) * 2 - 1)
vlny = fraktal(210, 60, 7, 0.52)
# údolí přítoků: tenké rýhy v rovině
ryhy = np.abs(fraktal(150, 80, 5, 0.5) * 2 - 1)
ryhy = rozmaz(1 - krok(0.0, 0.10, ryhy), 2.6)
vys = vlny * 26 + hory * np.clip(hreb, 0, 1)**1.5 * 80 - ryhy * 2.6 * (1 - np.clip(hory * 1.4, 0, 1))
gx = cv2.Sobel(vys, cv2.CV_32F, 1, 0, ksize=3) / 8
gy = cv2.Sobel(vys, cv2.CV_32F, 0, 1, ksize=3) / 8
n = 1 / np.sqrt(gx * gx + gy * gy + 1)
S = np.array([-0.56, -0.5, 0.66])
svetlo = np.clip((-gx * S[0] - gy * S[1] + S[2]) * n, 0, 1.4) / S[2]
dolik = np.clip((rozmaz(vys, 14) - vys) / 14, -1, 1)          # zastínění v údolích
svetlo *= 1 - 0.45 * np.clip(dolik, 0, 1) + 0.12 * np.clip(-dolik, 0, 1)

# ---------- povrch ----------
# lány: nepravidelná mozaika, každý má svůj odstín a směr brázd
def lany(roztec, seed):
    r = np.random.default_rng(seed)
    gy_, gx_ = np.mgrid[-1:H / roztec + 1, -1:W / roztec + 1]
    p = np.stack([gx_.ravel(), gy_.ravel()], 1) * roztec + r.uniform(-0.42, 0.42, (gx_.size, 2)) * roztec
    ux, uy = xs + (sum2(40, seed + 1) - 0.5) * 5, ys + (sum2(40, seed + 2) - 0.5) * 5
    d, i = cKDTree(p).query(np.stack([ux.ravel(), uy.ravel()], 1), k=2, workers=-1)
    odst = r.random(len(p)).astype(np.float32)[i[:, 0]].reshape(H, W)
    druh = r.random(len(p)).astype(np.float32)[i[:, 0]].reshape(H, W)
    mez = (d[:, 1] - d[:, 0]).astype(np.float32).reshape(H, W)
    return odst, druh, mez


odst, druh, mez = lany(9, 11)
snih = krok(0.30, 0.78, fraktal(230, 5, 6, 0.58) * 0.74 + odst * 0.10 + krok(47.0, 52.5, lat) * 0.2 + np.clip(hory, 0, 1) * 0.3)
orna = np.stack([0.105 + 0.03 * odst, 0.098 + 0.02 * odst, 0.082 + 0.012 * odst], 2)      # černozem
ozim = np.stack([0.075 + 0.02 * odst, 0.112 + 0.03 * odst, 0.075 + 0.015 * odst], 2)       # ozimá pšenice
strn = np.stack([0.19 + 0.05 * odst, 0.165 + 0.04 * odst, 0.115 + 0.02 * odst], 2)         # strniště
barva = np.where(druh[..., None] < 0.45, orna, np.where(druh[..., None] < 0.75, ozim, strn))
barva = barva * 0.5 + barva.mean((0, 1)) * 0.5                                              # zblízka nemá být mozaika
sn = np.stack([0.35 + 0.035 * odst, 0.405 + 0.035 * odst, 0.485 + 0.035 * odst], 2)
barva = barva + (sn - barva) * (snih * (0.72 + 0.14 * odst))[..., None]
barva *= (1 - 0.22 * (1 - krok(0, 1.1, mez)))[..., None]                                   # meze a cesty

barva = barva * 0.45 + cv2.GaussianBlur(barva, (0, 0), 3.5) * 0.55
# lesy: Polesí na severu, Karpaty, lužní lesy a remízky
zal = krok(49.7, 51.6, lat) * 0.3 + np.clip(hory, 0, 1) * 0.42 - krok(48.6, 46.5, lat) * 0.16
les = krok(0.55, 0.63, fraktal(88, 21, 6, 0.6) * 0.86 + zal * 0.62)
kor = sum2(3.2, 33) * 0.6 + sum2(6, 34) * 0.4
lesb = np.stack([0.026 + 0.035 * kor, 0.052 + 0.05 * kor, 0.05 + 0.045 * kor], 2)
lesb = lesb + (np.array([0.30, 0.36, 0.44]) - lesb) * (np.clip(hory * hreb * 1.4 - 0.62, 0, 1) * 1.2).clip(0, 1)[..., None]
barva = barva + (lesb - barva) * les[..., None]
barva *= svetlo[..., None]
barva *= (0.86 + 0.28 * fraktal(420, 70, 3))[..., None]

# ---------- řeky ----------
dnipro, reky = DATA['dnipro'], DATA['reky']
def klikata(r, amp, seed):
    """Z hrubé lomené čáry udělá řeku s meandry."""
    a = np.array(r, float).reshape(-1, 2)
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(a, axis=0).T))]
    s = np.linspace(0, d[-1], int(d[-1] / 0.02))
    x, y = np.interp(s, d, a[:, 0]), np.interp(s, d, a[:, 1])
    q = np.random.default_rng(seed)
    v = sum(np.sin(s * f + q.uniform(0, 6)) / f**0.8 for f in (9, 17, 31, 53)) * amp
    o = np.clip(np.minimum(s, s[-1] - s) * 4, 0, 1)
    dx, dy = np.gradient(x), np.gradient(y)
    l = np.hypot(dx, dy) + 1e-9
    k = np.ones(25) / 25
    x, y = np.convolve(np.pad(x, 12, 'edge'), k, 'valid'), np.convolve(np.pad(y, 12, 'edge'), k, 'valid')
    return np.stack([x - dy / l * v * o, y + dx / l * v * o * 0.7], 1).ravel().tolist()

vel = klikata(dnipro, 0.05, 1)
voda = cara([vel], 9, 1)
# přehradní jezera na Dněpru; Kachovská nádrž je od června 2023 vypuštěná
cv = body(vel, 1)
for a, b, s in ((0.13, 0.2, 13), (0.3, 0.37, 12), (0.42, 0.55, 22), (0.64, 0.69, 13), (0.715, 0.75, 12)):
    u = cv[int(a * len(cv)):int(b * len(cv))]
    for i, (x, y) in enumerate(u[::3]):
        w = s * np.sin(np.pi * (i * 3 + 1) / len(u)) ** 0.7 * (0.8 + 0.3 * np.sin(i * 0.31))
        cv2.circle(voda, (int(x), int(y)), max(1, int(w * 0.62)), 1.0, -1, cv2.LINE_AA)
voda = cv2.GaussianBlur(voda, (0, 0), 0.9)
for i, r in enumerate(reky):
    voda = np.maximum(voda, cara([klikata(r, 0.06, 5 + i)], 3, 1) * 0.85)
luh = np.clip(rozmaz(voda, 7) * 1.5, 0, 1)
barva *= (1 - 0.35 * luh)[..., None]
barva = barva + (np.array([0.045, 0.085, 0.15]) - barva) * voda[..., None]
bre = np.clip(cv2.dilate(voda, np.ones((3, 3))) - voda, 0, 1)
barva += bre[..., None] * np.array([0.10, 0.13, 0.17])

# ---------- noc: modravé měsíční světlo, sousedé v šeru ----------
barva *= np.array([0.80, 0.97, 1.32])
sousede = barva.mean(2, keepdims=True) * np.array([0.80, 0.94, 1.2]) * 0.17
uk = cv2.GaussianBlur(ukr, (0, 0), 1.2)[..., None]
barva = sousede * (1 - uk) + barva * 0.62 * uk
# vnitřní záře u hranice, ať se země zvedá ze tmy
vnitr = np.clip(1 - rozmaz(ukr, 26), 0, 1) * ukr
barva += (vnitr**1.5)[..., None] * np.array([0.02, 0.07, 0.17]) * 0.9

# ---------- alfa: moře je zvlášť, okraj mapy mizí v oparu ----------
melko = np.clip(rozmaz(pev, 20) * 1.35, 0, 1) * (1 - pev)
more = np.array([0.012, 0.07, 0.11]) * (0.7 + 0.6 * sum2(16, 90))[..., None]
barva = barva * pev[..., None] + more * (1 - pev[..., None])
pena = np.clip(cv2.GaussianBlur(pev, (0, 0), 2.6) - pev, 0, 1) * 1.3
barva += pena[..., None] * np.array([0.05, 0.09, 0.12])
alfa = np.maximum(pev, melko * 0.62)
okr = np.minimum(np.minimum(xs, W - xs) / W, np.minimum(ys, H - ys) / H)
okr = krok(0.0, 0.12, okr + (fraktal(170, 95, 4) - 0.5) * 0.05)
alfa *= okr

# ---------- světla ----------
sv = np.zeros((H, W, 3), np.float32)
def bod(x, y, r, s, c):
    x0, x1, y0, y1 = int(x - r * 3), int(x + r * 3) + 2, int(y - r * 3), int(y + r * 3) + 2
    if x0 < 0 or y0 < 0 or x1 >= W or y1 >= H:
        return
    g = np.exp(-((xs[y0:y1, x0:x1] - x) ** 2 + (ys[y0:y1, x0:x1] - y) ** 2) / (r * r))
    sv[y0:y1, x0:x1] += g[..., None] * s * np.array(c)

TEP, BIL = (1.0, 0.62, 0.27), (1.0, 0.84, 0.62)
sidla = np.array(DATA['sidla'], float)
velka = [(30.52, 50.45, 13), (36.23, 49.99, 10), (34.95, 48.72, 9), (35.3, 47.5, 8), (30.73, 46.48, 9), (24.03, 49.84, 8)]
mista = [((lo - LON0) * PX_LON / VW * W, (LAT0 - la) * PX_LAT / VH * H, v) for lo, la, v in [*sidla, *velka]]
for i, (x, y, v) in enumerate(mista):
    herni = i >= len(sidla)
    bod(x, y, v * 2.1, 0.13, TEP)
    paprsku = rng.integers(4, 7)
    for _ in range(int(v * (26 if herni else 20))):
        if rng.random() < 0.5:                                       # výpadovky
            a = rng.integers(paprsku) / paprsku * 6.283 + i + rng.normal(0, 0.05)
            d = rng.random() * v * 3.3
        else:
            a, d = rng.random() * 6.283, abs(rng.normal(0, 1)) * v * 1.15
        bod(x + np.cos(a) * d, y + np.sin(a) * d * 0.85, rng.uniform(0.6, 1.25), rng.uniform(0.25, 0.9), BIL if rng.random() < 0.4 else TEP)
# silnice mezi sousedními městy: řídký řetízek světel
P = np.array([(x, y) for x, y, _ in mista])
strom = cKDTree(P)
for i in range(len(P)):
    for j in strom.query(P[i], 4)[1][1:]:
        if j < i:
            continue
        a, b = P[i], P[j]
        d = np.hypot(*(b - a))
        if d > 330:
            continue
        ohyb = rng.normal(0, 0.06) * d
        nrm = np.array([-(b - a)[1], (b - a)[0]]) / d
        for q in np.arange(0.04, 0.97, 3.4 / d):
            if rng.random() < 0.5:
                p = a + (b - a) * q + nrm * np.sin(q * np.pi) * ohyb
                bod(p[0], p[1], rng.uniform(0.6, 0.85), rng.uniform(0.16, 0.5), TEP)
# vesnice
for _ in range(5200):
    x, y = rng.random() * W, rng.random() * H
    if pev[int(y), int(x)] < 0.9 or les[int(y), int(x)] > 0.5 or voda[int(y), int(x)] > 0.2:
        continue
    for _ in range(rng.integers(1, 5)):
        bod(x + rng.normal(0, 2.4), y + rng.normal(0, 1.8), rng.uniform(0.55, 0.9), rng.uniform(0.15, 0.55), TEP if rng.random() < 0.7 else BIL)
sv *= (pev * okr * (0.55 + 0.45 * ukr))[..., None]

# hranice: tenká světlá linka s měkkou září
hr = cara(pole(zeme, 'UKRAJINA'), 2, zavrit=True)
sv += (hr * 0.62)[..., None] * np.array([0.52, 0.78, 1.0])
sv += (rozmaz(cara(pole(zeme, 'UKRAJINA'), 5, zavrit=True), 5) * 0.5)[..., None] * np.array([0.10, 0.36, 0.85])
sv += (cara(pole(zeme, 'HRANICE'), 1) * okr * 0.09)[..., None] * np.array([0.6, 0.75, 1.0])

def srgb(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)

barva8 = np.round(srgb(barva) * 255).astype(np.uint8)
svet8 = np.round(srgb(sv) * 255).astype(np.uint8)
a8 = np.round(alfa * 255).astype(np.uint8)
VEN.mkdir(parents=True, exist_ok=True)
for jm, w, q1, q2 in (('velka', 2560, 80, 78), ('mala', 1536, 78, 76)):
    vel_ = (w, round(w * H / W))
    k = cv2.resize(np.dstack([barva8[..., ::-1], a8]), vel_, interpolation=cv2.INTER_AREA)
    s = cv2.resize(svet8[..., ::-1], vel_, interpolation=cv2.INTER_AREA)
    cv2.imwrite(str(VEN / f'krajina-{jm}.webp'), k, [cv2.IMWRITE_WEBP_QUALITY, q1])
    cv2.imwrite(str(VEN / f'svetla-{jm}.webp'), s, [cv2.IMWRITE_WEBP_QUALITY, q2])
if len(sys.argv) > 1:                                               # náhled pro kontrolu
    m = barva * alfa[..., None] + np.array([0.01, 0.03, 0.07]) * (1 - alfa[..., None]) + sv
    cv2.imwrite(sys.argv[1], np.round(srgb(m)[..., ::-1] * 255).astype(np.uint8))
