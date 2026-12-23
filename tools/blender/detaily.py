"""Krok 2: z dílů strojů udělá v Blenderu detailní modely do karet a pro střelce.

Zkosí hrany, přidá drobné díly (kola, spáry, nýty, hadice, zrcátka), kamufláž, opotřebení
a zapeče stíny do barev vrcholů. Výstup: src/ui/svet/blender/<stroj>.json.
Spuštění: python tools/blender/detaily.py dily.json src/ui/svet/blender [stroj …]
Potřebuje balíček bpy 5.3 (Blender bez okna).
"""
import base64, json, math, os, random, sys
import bpy, bmesh
from mathutils import Matrix, Vector, noise

vstup, vystup, *vyber = sys.argv[1:]
data = json.load(open(vstup))
os.makedirs(vystup, exist_ok=True)

TMAVA, GUMA, KOV, ZEL_T = 0x23272E, 0x17191C, 0x8C939C, 0x434D39
MAT, LESK, SKLO = (0.78, 0.08, 0), (0.38, 0.75, 0), (0.08, 0.6, 0)
ZELENE = {0x59654A, 0x434D39, 0x77805F, 0x6B7350, 0x8B8F7A, 0x9AA38F}

def b2(p): return Vector((p[0], -p[2], p[1]))          # hra (Y nahoru) -> Blender (Z nahoru)
def lin(h):
    c = [((h >> s) & 255) / 255 for s in (16, 8, 0)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]


class Stroj:
    def __init__(s): s.dily = []                        # (bmesh, barva, (drsnost, kov, svit), zkosit)
    def dej(s, bm, barva, m=MAT, zkos=None): s.dily.append((bm, barva, m, zkos))

    def kvadr(s, a, b, c, barva, p, rot=(0, 0, 0), m=MAT, zkos=None):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=(a, c, b), verts=bm.verts)
        s._umisti(bm, p, rot); s.dej(bm, barva, m, zkos)

    def _umisti(s, bm, p, rot):
        # otočení ve smyslu three.js (XYZ v souřadnicích hry)
        rx, ry, rz = rot
        r = Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(-ry, 4, (0, 0, -1)) @ Matrix.Rotation(-rz, 4, 'Y')
        bmesh.ops.transform(bm, matrix=Matrix.Translation(b2(p)) @ r, verts=bm.verts)

    def tyc(s, a, b, r, barva, m=LESK, n=12, r2=None):
        a, b = b2(a), b2(b); d = b - a
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=d.length)
        q = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ q, verts=bm.verts)
        s.dej(bm, barva, m, 0)

    def hadice(s, body, r, barva=0x15171B, n=7):
        """Kabel nebo hadice protažená hladce danými body."""
        P = [Vector(p) for p in body]; P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]
        cesta = []
        for i in range(1, len(P) - 2):
            for k in range(7):
                t = k / 7; a, b, c, d = P[i - 1:i + 3]
                cesta.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        cesta.append(P[-2])
        for a, b in zip(cesta, cesta[1:]):
            if (b - a).length > 1e-4: s.tyc(a, b, r, barva, MAT, n)

    def nyt(s, p, smer, r, barva=KOV):
        d = Vector(smer).normalized() * r * .7
        s.tyc(Vector(p) - d, Vector(p) + d, r, barva, LESK, 6)

    def nyty(s, a, b, smer, r, krok, barva=KOV):
        a, b = Vector(a), Vector(b); n = max(1, int((b - a).length / krok))
        for i in range(n + 1): s.nyt(a.lerp(b, i / n), smer, r, barva)

    def kolo(s, x, z, r, sirka, dvoj=False):
        strana = 1 if x > 0 else -1
        n = 26
        for i in range(n):                              # dezén
            a = 2 * math.pi * i / n
            for k in (-1, 1):
                s.kvadr(sirka * .46, .035, r * .17, GUMA, (x + k * sirka * .26, r + math.cos(a + k * .06) * r * 1.005, z + math.sin(a + k * .06) * r * 1.005), (a + k * .06, 0, 0), MAT, 0)
        v = x + strana * sirka * .5
        for rr, h, b in ((.62, .04, 0x3D4536), (.5, .07, 0x4A5340), (.2, .13, 0x353C2F)):
            s.tyc((v - strana * .05, r, z), (v + strana * h, r, z), r * rr, b, MAT, 24)
        for i in range(8):
            a = 2 * math.pi * i / 8
            s.nyt((v + strana * .08, r + math.cos(a) * r * .36, z + math.sin(a) * r * .36), (1, 0, 0), r * .05, 0x9AA1A8)

    def prstenec_nytu(s, z, r, n, velikost, barva=0x3B3F46, cy=0):
        for i in range(n):
            a = 2 * math.pi * i / n; d = (math.cos(a), math.sin(a), 0)
            s.nyt((d[0] * r, cy + d[1] * r, z), d, velikost, barva)


# ---------- doplňky jednotlivých strojů ----------

def auto(s):
    for z in (1.55, -1.45):
        for x in (-.82, .82):
            s.kolo(x, z, .42, .28)
            for i in range(9):                           # lem blatníku
                a = math.pi * (i + .5) / 9
                s.kvadr(.1, .035, .2, ZEL_T, (math.copysign(.93, x), .46 + math.sin(a) * .54, z + math.cos(a) * .54), (math.pi / 2 - a, 0, 0), MAT, 0)
    for i in range(7): s.kvadr(.07, .24, .03, 0x14171A, (-.45 + i * .15, .82, 2.53))           # maska
    s.kvadr(1.3, .3, .02, ZEL_T, (0, .82, 2.51)); s.kvadr(1.86, .14, .2, 0x2B3036, (0, .52, 2.62))
    s.tyc((-.28, .66, 2.68), (.28, .66, 2.68), .075, 0x3A4047, LESK, 16)                        # naviják
    for x in (-.55, .55):
        s.tyc((x, .48, 2.7), (x, .86, 2.74), .03, TMAVA); s.tyc((x, .5, 2.7), (x, .5, 2.8), .035, 0x8A2A22, MAT)
    s.tyc((-.7, .87, 2.74), (.7, .87, 2.74), .03, TMAVA)
    for x in (-1, 1):
        s.kvadr(.012, .62, .016, 0x20251C, (x * .905, 1.1, .74)); s.kvadr(.012, .62, .016, 0x20251C, (x * .905, 1.1, -.55))
        s.kvadr(.012, .016, 1.3, 0x20251C, (x * .905, .8, .1)); s.kvadr(.03, .035, .16, 0x15181B, (x * .915, 1.13, -.36))
        s.kvadr(.12, .05, 1.5, 0x2B3036, (x * .98, .5, .05))                                     # stupačka
        s.tyc((x * .9, 1.3, .86), (x * 1.1, 1.42, .92), .015, TMAVA); s.kvadr(.06, .24, .17, 0x23282E, (x * 1.13, 1.45, .93))
        s.kvadr(.05, .06, .12, 0xC46A2A, (x * .9, .9, 2.38), m=(.3, 0, .6))
        s.kvadr(.05, .14, .06, 0xB02A20, (x * .84, .9, -2.46), m=(.3, 0, .8))
        s.nyty((x * .9, 1.0, -.75), (x * .9, 1.0, -2.35), (x, 0, 0), .012, .2)
        s.tyc((x * .78, 1.8, .55), (x * .78, 1.8, -.5), .02, TMAVA)
    for z in (.5, .15, -.2, -.48): s.tyc((-.78, 1.83, z), (.78, 1.83, z), .015, TMAVA)
    s.tyc((.82, 1.1, .9), (.82, 1.98, .84), .05, 0x3A4047); s.kvadr(.12, .12, .16, 0x3A4047, (.82, 1.15, .9))  # sání
    for x, z in ((-.7, -.72), (-.52, -.72)): s.kvadr(.15, .42, .32, 0x4D5A3C, (x, 1.3, z)); 
    for x in (-.7, -.52): s.tyc((x, 1.5, -.66), (x, 1.56, -.66), .03, TMAVA)
    s.tyc((-.86, 1.2, -.7), (-.95, 3.1, -.95), .008, 0x14171A, MAT, 6)                          # anténa
    s.tyc((.4, .42, -2.3), (.4, .42, -2.62), .035, 0x54565A)
    s.kvadr(1.3, .02, .5, 0x4F5A42, (0, 1.115, 1.9), (.1, 0, 0))
    for x in (-.3, .3):
        for i in range(4): s.kvadr(.22, .015, .025, 0x20251C, (x, 1.13 - i * .004, 1.98 - i * .06), (.1, 0, 0), MAT, 0)

def mobilni(s):
    auto(s)
    for x in (-1, 1):
        a = -.42; c, si = math.cos(a), math.sin(a)
        def na(y, z): return (x * .13, 2.05 + y * c - z * si, -1.35 + y * si + z * c)
        for i in range(6): s.tyc(na(-.11, .75 + i * .1), na(-.11, .79 + i * .1), .052, 0x2A2F35, LESK, 12)
        s.tyc(na(-.11, 1.98), na(-.11, 2.2), .055, 0x15181C, LESK, 14)
        for i in range(3): s.kvadr(.12, .03, .03, 0x0C0E10, na(-.11, 2.03 + i * .06), (a, 0, 0), MAT, 0)
        s.kvadr(.06, .1, .5, 0x2A2F35, na(-.02, .35), (a, 0, 0))
        s.hadice([(x * .4, 1.95, -1.35), (x * .33, 2.12, -1.2), (x * .22, 2.16, -1.1), (x * .15, 2.14, -1.05)], .03, 0xB08D3A)
        s.tyc((x * .12, 1.95, -1.7), (x * .2, 1.9, -2.02), .022, TMAVA); s.tyc((x * .2, 1.82, -2.04), (x * .2, 2.0, -2.0), .03, 0x15181C, MAT)
        s.kvadr(.5, .55, .02, ZEL_T, (x * .42, 2.22, -.86), (-.3, x * .25, 0))
        for i in range(2): s.kvadr(.26, .2, .42, 0x4D5A3C, (x * .62, 1.2, -1.15 - i * .5))
    for a in range(0, 360, 30): s.nyt((math.cos(math.radians(a)) * .2, 1.12, -1.35 + math.sin(math.radians(a)) * .2), (0, 1, 0), .018)
    s.tyc((0, 1.06, -1.35), (0, 1.12, -1.35), .26, TMAVA, LESK, 28)
    for i in range(3): s.tyc((.5, 1.95, .2), (.5 + math.cos(2.1 * i) * .19, 1.95 + math.sin(2.1 * i) * .19, .22), .01, TMAVA)
    s.kvadr(.12, .1, .2, 0x15181C, (0, 2.42, -1.32), (-.42, 0, 0)); s.tyc((0, 2.47, -1.22), (0, 2.5, -1.14), .04, 0x274A66, SKLO, 14)

def kulomet(s):
    """Dvojkulomet v pohledu střelce: nejbližší předmět v celé hře, proto nejvíc drobností."""
    for x in (-.17, .17):
        for i in range(16):                             # chladicí plášť s otvory
            for k in range(6):
                q = k * math.pi / 3 + (i % 2) * .52; s.tyc((x + math.cos(q) * .036, math.sin(q) * .036, .72 + i * .032), (x + math.cos(q) * .0435, math.sin(q) * .0435, .72 + i * .032), .0075, 0x0B0D10, MAT, 8)
        for z in (.69, .96, 1.22): s.tyc((x, 0, z), (x, 0, z + .025), .049, 0x3A424C, LESK, 28)
        for z in (1.5, 1.78): s.tyc((x, 0, z), (x, 0, z + .03), .031, 0x3A424C, LESK, 24)
        s.tyc((x, 0, 2.08), (x, 0, 2.27), .036, 0x1B1F25, LESK, 28, .03)
        for i in range(4):
            for q in (0, math.pi / 2, math.pi, 1.5 * math.pi): s.kvadr(.022, .012, .016, 0x050607, (x + math.cos(q) * .031, math.sin(q) * .031, 2.115 + i * .037), (0, 0, q), MAT, 0)
        s.kvadr(.09, .018, .46, 0x59636F, (x, .055, .5)); s.kvadr(.016, .02, .4, 0x2A2F36, (x, .072, .5))
        for i in range(9): s.kvadr(.03, .012, .014, 0x15181C, (x, .084, .33 + i * .042), zkos=0)
        o = math.copysign(1, x)
        s.kvadr(.012, .05, .2, 0x15181C, (x + o * .052, .01, .5)); s.tyc((x + o * .05, .015, .42), (x + o * .1, .015, .42), .009, KOV); s.tyc((x + o * .1, .015, .42), (x + o * .115, .015, .42), .016, 0x15181C, MAT, 14)
        for z in (.3, .4, .6, .7):
            for y in (-.05, .02): s.nyt((x + o * .051, y, z), (o, 0, 0), .0055)
        for i in range(11):                             # nábojový pás
            q = i / 10; p = (x + o * (.055 + .16 * q), .0 - .2 * q ** 1.7, .56); s.tyc((p[0], p[1], .47), (p[0], p[1], .6), .0105, 0xB08D3A, LESK, 12); s.tyc((p[0], p[1], .6), (p[0], p[1], .655), .0085, 0x9A5B34, LESK, 12, .001); s.kvadr(.02, .006, .05, 0x3A424C, (p[0], p[1] + .01, .52), zkos=0)
        s.kvadr(.15, .2, .24, 0x59654A, (x + o * .24, -.27, .56)); s.kvadr(.155, .012, .245, 0x434D39, (x + o * .24, -.165, .56)); s.kvadr(.02, .05, .03, KOV, (x + o * .24, -.19, .44), m=LESK)
        s.tyc((x, -.02, .25), (x, -.02, .12), .028, 0x2A2F36); s.tyc((x, -.02, .14), (x, -.11, .1), .017, 0x15181C, MAT)
        s.hadice([(x, -.07, .32), (x * .7, -.12, .4), (0, -.11, .5)], .007)
    s.tyc((-.2, -.055, .9), (.2, -.055, .9), .016, 0x3A424C); s.kvadr(.08, .1, .3, 0x434D39, (0, -.13, .6)); s.tyc((0, -.18, .6), (0, -.4, .6), .045, 0x3A424C, LESK, 24)
    s.kvadr(.09, .05, .16, 0x2A2F36, (0, -.02, .62)); s.tyc((0, .035, 1.15), (0, -.08, .9), .009, 0x3A424C)
    for i in range(20):                                 # kruhové hledí
        a, b = 2 * math.pi * i / 20, 2 * math.pi * (i + 1) / 20; s.tyc((math.cos(a) * .055, .075 + math.sin(a) * .055, 1.15), (math.cos(b) * .055, .075 + math.sin(b) * .055, 1.15), .0035, 0xFFD046, MAT, 6)
    s.tyc((-.05, .075, 1.15), (.05, .075, 1.15), .0022, 0xFFD046, MAT, 6); s.tyc((0, .02, 1.15), (0, .13, 1.15), .0022, 0xFFD046, MAT, 6)

def zachytne(s):
    auto(s)
    for x, z in ((-.42, -1.05), (.42, -1.05), (-.42, -1.95), (.42, -1.95)):
        s.tyc((x, 1.32, z), (x, 1.36, z), .3, 0x2A2F35, MAT, 24)
        for i in range(4):
            a = i * math.pi / 2; s.tyc((x + math.cos(a) * .26, 1.34, z + math.sin(a) * .26), (x + math.cos(a) * .16, 1.5, z + math.sin(a) * .16), .012, 0xFFC928, MAT)
        s.hadice([(x, 1.34, z), (x * .5, 1.35, z + .1), (0, 1.36, -1.5)], .014)
    s.kvadr(.4, .3, .5, 0x2F363F, (0, 1.48, -1.5)); s.kvadr(.3, .2, .02, 0x3FB6C8, (0, 1.5, -1.24), m=(.2, 0, .8))
    for i in range(5): s.kvadr(.36, .02, .02, 0x15181B, (0, 1.4 + i * .05, -1.76), zkos=0)

def protidronove(s):
    auto(s)
    for x in (-.42, .42):
        c, si = math.cos(.5), math.sin(.5)
        def na(r, a, z): return (x + math.cos(a) * r, 2.0 + math.sin(a) * r * c + z * si, -1.25 - math.sin(a) * r * si + z * c)
        for z in (-.7, -.2, .3, .68):
            for i in range(20):
                a = 2 * math.pi * i / 20; b = 2 * math.pi * (i + 1) / 20; s.tyc(na(.31, a, z), na(.31, b, z), .014, 0x353C2F, MAT, 6)
        for i in range(7):
            a = i / 6 * 2 * math.pi; r = 0 if i == 6 else .18; s.tyc(na(r, a, .74), na(r, a, .86), .05, 0x3E4650, MAT, 14, .008)
        s.hadice([na(0, 0, -.76), (x, 1.5, -2.1), (x * .4, 1.2, -1.9), (0, 1.15, -1.6)], .022)
    s.tyc((0, 2.33, -1.12), (0, 2.38, -1.02), .07, 0x274A66, SKLO, 18); s.tyc((-.62, 1.98, -1.3), (.62, 1.98, -1.3), .05, 0x3A4047)

def kamion(s, delka):
    p = delka / 2; zad = -p
    osy = [zad + .9, zad + 2.1, p - 2.5, p - 1.2] if delka > 8 else [zad + 1, p - 1.2]
    for z in osy:
        for x in (-1, 1):
            s.kolo(x, z, .55, .38); s.kvadr(.5, .04, 1.15, 0x2B3036, (x, 1.17, z)); s.kvadr(.45, .35, .02, 0x15181B, (x, .85, z - .62))
    for x in (-1, 1):
        s.tyc((x * 1.18, 2.35, p - .2), (x * 1.42, 2.45, p + .02), .018, TMAVA); s.kvadr(.07, .42, .22, 0x23282E, (x * 1.44, 2.25, p + .02))
        for y in (.62, .88, 1.14): s.kvadr(.14, .03, .42, 0x2B3036, (x * 1.12, y, p - .75))
        for z in (p - 1.35, p - .38): s.kvadr(.012, 1.25, .016, 0x20251C, (x * 1.157, 1.95, z))
        s.kvadr(.012, .016, .97, 0x20251C, (x * 1.157, 1.32, p - .86)); s.kvadr(.03, .035, .15, 0x15181B, (x * 1.165, 1.75, p - 1.2))
        s.kvadr(.3, .42, 1.0, 0x3D4536, (x * .86, .78, .55)); s.nyty((x * 1.02, .95, .1), (x * 1.02, .95, 1.0), (x, 0, 0), .014, .18)
        s.kvadr(.08, .06, .05, 0xE08A2A, (x * 1.0, 2.74, p - .5), m=(.3, 0, .8))
        s.tyc((x * .5, 1.6, p + .16), (x * .15, 2.5, p + .0), .012, 0x101215, MAT, 6)
        s.tyc((x * .8, .85, p + .24), (x * .8, .85, p + .36), .045, 0x8A2A22, MAT)
    for i in range(7): s.kvadr(1.5, .03, .03, 0x20251C, (0, 1.2 + i * .07, p + .1 - i * .002), zkos=0)
    s.tyc((-.5, 2.75, p - 1.3), (-.5, 2.82, p - 1.3), .34, ZEL_T, MAT, 28)
    s.tyc((1.05, 1.1, p - 2.28), (1.05, 3.05, p - 2.28), .07, 0x54565A); s.tyc((1.05, 1.5, p - 2.28), (1.05, 2.5, p - 2.28), .11, 0x3A4047)
    s.tyc((-1.0, 2.7, p - 1.9), (-1.12, 4.4, p - 2.2), .01, 0x14171A, MAT, 6)

def reb(s):
    kamion(s, 6.4)
    for x in (-1, 1):
        for z in (-3.05, -2.0, -.8, .4): s.kvadr(.02, 1.42, .05, ZEL_T, (x * 1.11, 1.95, z))
        s.nyty((x * 1.11, 2.64, -3.0), (x * 1.11, 2.64, .4), (x, 0, 0), .014, .2); s.nyty((x * 1.11, 1.27, -3.0), (x * 1.11, 1.27, .4), (x, 0, 0), .014, .2)
    s.kvadr(.8, 1.2, .03, 0x4D5A3C, (0, 1.9, -3.11)); s.kvadr(.04, .16, .06, TMAVA, (.3, 1.9, -3.15))
    for y in range(6): s.tyc((.75, 1.35 + y * .22, -3.16), (1.0, 1.35 + y * .22, -3.16), .014, KOV)
    for i in range(4):
        a = i * math.pi / 2 + .4; c = (math.sin(a) * .56, 5.7, -1.6 + math.cos(a) * .56); t = (math.cos(a), 0, -math.sin(a))
        for u in (-.24, 0, .24):
            for v in (-.4, -.13, .13, .4): s.kvadr(.15, .2, .02, 0x8F9988, (c[0] + t[0] * u, 5.7 + v, c[2] + t[2] * u), (0, a, 0))
        s.hadice([(c[0] * .8, 5.15, -1.6 + math.cos(a) * .4), (math.sin(a) * .2, 4.7, -1.6 + math.cos(a) * .2), (math.sin(a) * .1, 4.0, -1.6 + math.cos(a) * .1)], .018)
    for y in (2.9, 3.7, 4.5, 5.1): s.tyc((0, y, -1.6), (0, y + .08, -1.6), .13, 0x3A4047)
    s.kvadr(.9, .4, .7, 0x525E44, (.3, 2.9, -.2)); s.tyc((.3, 3.1, -.2), (.3, 3.14, -.2), .26, 0x23282E, MAT, 24)
    for x, z in ((-.9, .2), (.9, .2), (-.9, -2.8), (.9, -2.8)): s.tyc((x, 2.68, z), (x, 2.86, z), .06, TMAVA, MAT)

def stredni(s):
    kamion(s, 8.6); a = .52; c, si = math.cos(a), math.sin(a)
    def na(x, y, z): return (x, 2.35 + y * c + z * si, -2.0 - y * si + z * c)
    for x in (-.72, 0, .72):
        for y in (0, .7):
            for z in (-1.8, -1.1, -.4, .3, 1.0, 1.75): s.kvadr(.68, .66, .06, 0x5D6748, na(x, y, z), (-a, 0, 0))
            s.tyc(na(x, y, 1.97), na(x, y, 2.0), .2, 0xA59D78, MAT, 24)
            for u in (-.27, .27):
                for v in (-.26, .26): s.nyt(na(x + u, y + v, 1.96), (0, si, c), .018)
            s.hadice([na(x, y, -1.95), na(x * .8, y - .1, -2.2), (x * .5, 1.55, -3.3), (0, 1.4, -2.6)], .022)
    for x in (-1, 1):
        s.tyc((x * .8, 1.4, -.55), (x * .8, 2.35, -1.0), .1, 0x3A4047, LESK, 16)
        s.kvadr(.5, .16, .2, ZEL_T, (x * 1.2, 1.1, -3.4)); s.tyc((x * 1.45, .1, -3.4), (x * 1.45, 1.1, -3.4), .06, KOV); s.tyc((x * 1.45, .04, -3.4), (x * 1.45, .1, -3.4), .22, ZEL_T, MAT, 20)
    for i in range(20):
        q = 2 * math.pi * i / 20; s.nyt((math.cos(q) * .8, 1.46, -1.8 + math.sin(q) * .8), (0, 1, 0), .022)

def patriot(s):
    for z in (5.6, 4.15, 1.75, .35, -5.1, -6.35):
        for x in (-1.04, 1.04): s.kolo(x, z, .6, .42)
    a = .66; c, si = math.cos(a), math.sin(a); u = (-a, 0, 0)
    def na(x, y, z): return (x, 2.05 + y * c + z * si, -4.9 - y * si + z * c)
    for x, y in ((-.56, .72), (.56, .72), (-.56, 1.82), (.56, 1.82)):
        s.tyc(na(x, y, 5.76), na(x, y, 5.79), .33, 0xA59D78, MAT, 32); s.tyc(na(x, y, 5.79), na(x, y, 5.81), .08, 0x5D6748, MAT, 16)
        for q in (-.44, .44):
            for v in (-.43, .43):
                s.nyt(na(x + q, y + v, 5.76), (0, si, c), .024); s.kvadr(.1, .1, 5.7, 0x5D6748, na(x + q * 1.13, y + v * 1.13, 2.75), u)
        s.hadice([na(x, y, -.2), na(x * .9, y - .2, -.55), (x * .6, 1.95, -5.4), (0, 1.85, -4.4)], .035)
        s.kvadr(.4, .26, .06, 0xC9C2A0, na(x, y, 5.77), u) if False else None
    for z in (1.0, 2.2, 3.4, 4.6): s.kvadr(2.3, .1, .14, ZEL_T, na(0, 2.38, z), u)
    for x in (-1, 1):
        s.tyc((x * .7, 1.8, -2.4), (x * .7, 2.9, -2.68), .15, 0x4A5340, LESK, 18)
        s.kvadr(.012, 1.4, .02, 0x20251C, (x * 1.215, 2.15, 6.0)); s.kvadr(.012, 1.4, .02, 0x20251C, (x * 1.215, 2.15, 5.15)); s.kvadr(.03, .04, .18, 0x15181B, (x * 1.225, 1.95, 5.3))
        s.tyc((x * 1.2, 2.7, 6.35), (x * 1.5, 2.75, 6.6), .02, TMAVA); s.kvadr(.08, .5, .26, 0x23282E, (x * 1.52, 2.5, 6.6))
        for y in (.75, 1.0): s.kvadr(.16, .035, .5, 0x2B3036, (x * 1.2, y, 5.0))
        s.kvadr(.36, .55, 1.0, 0x3D4536, (x * .95, 1.0, 2.95)); s.tyc((x * .95, .95, -1.6), (x * .95, .95, -.4), .24, 0x4A5340, MAT, 22)
        for z in (-1.3, -.7): s.tyc((x * .95, .95, z), (x * .95, .95, z + .05), .25, 0x23282E, MAT, 22)
        s.nyty((x * .76, 1.55, 1.6), (x * .76, 1.55, -6.9), (x, 0, 0), .022, .35)
        for z in (-.7, -3.9): s.kvadr(.3, .3, .36, ZEL_T, (x * 1.9, 1.42, z)); s.nyt((x * 2.07, 1.42, z), (x, 0, 0), .05)
        s.kvadr(.16, .09, .06, 0xB02A20, (x * .62, 1.45, -7.1), m=(.3, 0, .8))
        s.kvadr(.02, .7, 1.05, 0x6B7556, (x * .96, 2.3, .75))
        for i in range(8): s.kvadr(.04, .03, .95, 0x20251C, (x * .97, 2.02 + i * .08, .75), zkos=0)
        s.tyc((x * .5, 1.82, 6.82), (x * .15, 2.8, 6.6), .014, 0x101215, MAT, 6)
    for i in range(6): s.kvadr(1.6, .04, .04, 0x20251C, (0, 1.38 + i * .08, 6.66), zkos=0)
    s.tyc((.5, 3.0, 5.1), (.5, 3.08, 5.1), .36, ZEL_T, MAT, 28)
    s.tyc((-1.0, 2.5, 3.4), (-1.0, 3.7, 3.4), .1, 0x54565A); s.tyc((-1.0, 2.7, 3.4), (-1.0, 3.3, 3.4), .15, 0x3A4047)
    s.tyc((-.8, 2.85, .4), (-.8, 6.2, .4), .035, KOV); s.kvadr(.1, .7, .3, 0xB7C0B0, (-.8, 6.0, .4)); s.kvadr(.1, .7, .3, 0xB7C0B0, (-.8, 5.2, .4))
    for i in range(28):
        q = 2 * math.pi * i / 28; s.nyt((math.cos(q) * 1.02, 2.08, -3.3 + math.sin(q) * 1.02), (0, 1, 0), .026)
    for y in range(5): s.tyc((.5, .75 + y * .22, -7.12), (.95, .75 + y * .22, -7.12), .018, KOV)

def vrtulovy(s, jet=False):
    tr = 0x33383F
    v = 0 if jet else .045                                # vrtulový má tlustší trup
    for z in (1.12, .5, -.45, -1.05): s.prstenec_nytu(z + .03, (.2 if z > 1 else .206) if jet else (.246 if z > 1 else .226 if z < -1 else .2515), 26, .0045)
    for x in (-1, 1):
        s.nyty((x * .32, .043, .72), (x * 1.16, .043, -.95), (0, 1, 0), .005, .075, 0x3B3F46)
        s.nyty((x * .42, .043, -1.12), (x * 1.16, .043, -1.22), (0, 1, 0), .005, .07, 0x3B3F46)
        s.kvadr(.006, .004, .72, tr, (x * .62, .046, -.6)); s.kvadr(.55, .004, .006, tr, (x * .7, .046, -.45)); s.kvadr(.3, .004, .22, 0x646B75, (x * .55, .046, -.72))
        s.tyc((x * .62, .06, -.9), (x * .62, .085, -1.02), .008, KOV); s.kvadr(.03, .045, .05, TMAVA, (x * .62, .06, -.9))
        s.kvadr(.016, .5, .008, tr, (x * 1.215, .04, -1.27)); s.nyty((x * 1.24, .28, -1.1), (x * 1.24, -.22, -1.18), (x, 0, 0), .005, .08)
    if jet: s.tyc((0, 0, 1.74), (0, 0, 1.9), .008, KOV)
    s.tyc((0, .2 + v, .7), (0, .235 + v, .7), .05, 0xD8DCE0, MAT, 20)
    s.tyc((0, .2 + v, -.15), (0, .212 + v, -.15), .035, 0x15181B, MAT, 16); s.kvadr(.17, .012, .3, 0x565D66, (0, .203 + v, .15))
    for x in (-.07, .07):
        for z in (.03, .27): s.nyt((x, .211 + v, z), (0, 1, 0), .006)
    if not jet:
        for x in (-1, 1):
            s.tyc((x * .28, .03, -1.53), (x * .34, .03, -1.53), .016, 0xE8E8E8, MAT); s.hadice([(x * .34, .03, -1.53), (x * .3, .12, -1.5), (x * .12, .13, -1.45)], .006, 0x8A2A22)
            s.hadice([(x * .2, -.05, -1.53), (x * .2, -.14, -1.5), (x * .14, -.17, -1.36), (x * .1, -.17, -1.2)], .02, 0x6B5A4A)
        s.kvadr(.11, .08, .1, 0x3A4047, (0, .14, -1.5), m=LESK); s.tyc((0, 0, -1.62), (0, 0, -1.66), .075, KOV, LESK, 20)
        for i in range(5): s.nyt((math.cos(i * 1.257) * .05, math.sin(i * 1.257) * .05, -1.665), (0, 0, 1), .008)
    else:
        for z in (-.7, -1.0, -1.35):
            s.prstenec_nytu(z, .128, 18, .005, cy=.29)
        for i in range(10):
            q = i * math.pi / 5; s.kvadr(.008, .085, .02, 0x30363F, (math.cos(q) * .05, .29 + math.sin(q) * .05, -.565), (0, 0, q - math.pi / 2), LESK, 0)
        s.tyc((0, .29, -.6), (0, .29, -.5), .03, KOV, LESK, 14, .002); s.hadice([(.1, .22, -.8), (.14, .18, -.6), (.12, .16, -.3)], .009)

def plocha(s):
    for z in (2.6, 1.3, -1.2, -2.5): s.prstenec_nytu(z + .06, .372, 30, .009); s.prstenec_nytu(z - .06, .372, 30, .009)
    for x in (-1, 1):
        s.nyty((x * .5, .05, .33), (x * 2.2, .05, -.03), (0, 1, 0), .008, .11); s.kvadr(1.7, .006, .012, 0x3B4048, (x * 1.35, .05, -.14), (0, x * .14, 0))
        s.tyc((x * .33, 0, .12), (x * .33, .09, .12), .1, 0x4B525D, LESK, 20)
        s.kvadr(.06, .08, 4.6, 0x69727E, (x * .355, -.1, -.1)); s.tyc((x * .1, -.36, -2.2), (x * .1, -.45, -2.2), .03, 0x4B525D)
    s.tyc((0, -.52, -1.84), (0, -.52, -1.9), .16, 0x15181C, MAT, 24); s.kvadr(.12, .16, .7, 0x4B525D, (0, -.4, -2.4))
    s.prstenec_nytu(-2.3, .165, 16, .008, cy=-.52); s.kvadr(.26, .02, .5, 0x5D6672, (0, .365, 1.9)); s.kvadr(.2, .02, .34, 0x5D6672, (0, .37, -.6))
    for z in (.9, -1.1): s.kvadr(.07, .07, .14, TMAVA, (0, .39, z), m=LESK)

def balisticka(s):
    for z in (1.5, .4, -1.4, -3.1): s.prstenec_nytu(z + .05, .386 if z > 1 else .464, 34, .011)
    for q in (0, math.pi):
        s.kvadr(.12, .07, 3.4, 0x6F735F, (math.cos(q) * .47, math.sin(q) * .47, -1.4), (0, 0, q + math.pi / 2))
    for i in range(4):
        q = math.pi / 4 + i * math.pi / 2; c, si = math.cos(q), math.sin(q)
        s.tyc((c * .42, si * .42, -3.45), (c * .56, si * .56, -3.45), .06, 0x3A3D33, LESK, 16)
        for r in (.55, .7, .85): s.nyt((c * r - si * .04, si * r + c * .04, -3.4), (-si, c, 0), .014)
        k = i * math.pi / 2; s.kvadr(.1, .16, .02, 0x3A3D33, (math.cos(k) * .2, math.sin(k) * .2, -3.72), (0, 0, k + math.pi / 2), LESK)
    s.tyc((0, 0, -3.6), (0, 0, -3.72), .3, 0x2A2C26, LESK, 32, .34); s.tyc((0, 0, 3.6), (0, 0, 3.78), .02, KOV, LESK, 12, .004)
    s.kvadr(.24, .02, .4, 0x7B7F6B, (0, .455, -.4)); s.kvadr(.24, .02, .4, 0x7B7F6B, (0, .455, -2.3))

def zachytnyDron(s):
    s.tyc((0, 0, .272), (0, 0, .286), .04, 0x2A2F35, LESK, 32); s.tyc((0, 0, .286), (0, 0, .295), .026, 0x1E3F5C, SKLO, 24)
    for z in (.16, .02, -.06, -.12): s.prstenec_nytu(z, .0765, 12, .0022)
    for i in range(4):
        q = math.pi / 4 + i * math.pi / 2; c, si = math.cos(q), math.sin(q); p = (c * .205, si * .205)
        for k in range(12):
            w = k * math.pi / 6; s.tyc((p[0] + math.cos(w) * .017, p[1] + math.sin(w) * .017, -.104), (p[0] + math.cos(w) * .017, p[1] + math.sin(w) * .017, -.116), .0038, 0xB4713A, LESK, 6)
        s.tyc((*p, -.124), (*p, -.142), .008, KOV, LESK, 12); s.nyt((*p, -.145), (0, 0, 1), .006)
        s.hadice([(c * .185, si * .185, -.1), (c * .14, si * .14, -.085), (c * .075, si * .075, -.07)], .0028, 0x8A2A22)
        for r in (.09, .13, .17): s.nyt((c * r - si * .008, si * r + c * .008, -.04 - r * .1), (-si, c, 0), .003)
        k = i * math.pi / 2; s.kvadr(.022, .006, .05, 0xB9C0C8, (math.cos(k) * .076, math.sin(k) * .076, .06), (0, 0, k + math.pi / 2))
    s.tyc((0, .07, -.15), (0, .16, -.21), .0022, 0x14171A, MAT, 6); s.kvadr(.03, .004, .07, 0x2A2F35, (0, .0775, -.01)); s.tyc((0, 0, -.235), (0, 0, -.25), .03, 0x2A2F35, MAT, 20)

def stihacka(s):
    tr = 0x5E6775
    for z in (6.2, 5.2, 1.9, .4, -1.4, -3.4, -5.2):
        pass
    for x in (-1, 1):
        s.kvadr(.02, .012, 3.4, tr, (x * 1.9, .075, -1.6), (0, x * .2, 0)); s.kvadr(3.1, .012, .025, tr, (x * 2.7, .075, -2.35)); s.kvadr(.025, .012, .7, tr, (x * 1.2, .075, -2.75)); s.kvadr(.025, .012, .7, tr, (x * 4.2, .075, -2.6))
        s.nyty((x * 1.1, .08, 1.0), (x * 4.4, .08, -1.9), (0, 1, 0), .014, .2, tr); s.nyty((x * .9, .06, -5.0), (x * 2.5, .06, -6.4), (0, 1, 0), .012, .18, tr)
        s.kvadr(.12, .12, 2.9, 0x6D7684, (x * 4.72, 0, -1.9)); s.kvadr(.1, .3, 1.7, 0x6D7684, (x * 3, -.2, -1.8))
        for px, py in ((x * 4.78, 0), (x * 3, -.35)):
            for z0, v in ((-1.0, .26), (-3.05, .3)):
                for q in range(4):
                    k = math.pi / 4 + q * math.pi / 2; s.kvadr(v, .014, .26, 0xD8DCE0, (px + math.cos(k) * (.08 + v / 2), py + math.sin(k) * (.08 + v / 2), z0), (0, 0, k))
            for z0 in (-.75, -1.6): s.tyc((px, py, z0), (px, py, z0 - .05), .083, 0xC9A23A, MAT, 18)
        s.tyc((x * 1.75, -.55, 1.3), (x * 1.75, -.55, -.2), .32, 0x7A8493, MAT, 26); s.tyc((x * 1.75, -.55, 1.3), (x * 1.75, -.55, 2.7), .32, 0x7A8493, MAT, 26, .02); s.tyc((x * 1.75, -.55, -.2), (x * 1.75, -.55, -2.1), .32, 0x7A8493, MAT, 26, .05); s.kvadr(.1, .42, 1.6, 0x6D7684, (x * 1.75, -.18, .1))
        s.kvadr(.03, .02, 2.0, tr, (x * .4, .56, 1.0)); s.tyc((x * .3, -.9, -4.6), (x * .5, -1.5, -5.9), .03, SED2 := 0x7A8493, MAT) 
        s.kvadr(.05, .7, 1.1, 0x7A8493, (x * .45, -.8, -5.2), (0, 0, x * .35))
    for q in range(16):                                    # lamely trysky
        k = q * math.pi / 8; s.kvadr(.17, .03, .75, 0x3A3F47, (math.cos(k) * .47, math.sin(k) * .47, -7.0), (0, 0, k + math.pi / 2), LESK)
    for k in range(12):                                    # rám kabiny
        a0, a1 = math.pi * k / 12, math.pi * (k + 1) / 12
        for z in (4.35, 3.0): 
            f = math.sqrt(max(0, 1 - ((z - 3.7) / 1.5) ** 2)); s.tyc((math.cos(a0) * .425 * f, .52 + math.sin(a0) * .525 * f, z), (math.cos(a1) * .425 * f, .52 + math.sin(a1) * .525 * f, z), .02, 0x6D7684, MAT, 6)
    s.tyc((0, 0, 7.3), (0, 0, 8.2), .035, KOV, LESK, 12, .008); s.kvadr(.98, .05, .06, 0x5E6775, (0, -.78, 2.86), (.17, 0, 0)); s.kvadr(.86, .6, .03, 0x0A0C0F, (0, -.72, 2.82), (.17, 0, 0))
    s.kvadr(.016, 1.8, .02, tr, (.075, 1.9, -6.05), (.3, 0, 0)); s.kvadr(.016, 1.8, .02, tr, (-.075, 1.9, -6.05), (.3, 0, 0)); s.kvadr(.16, .12, .4, 0xB02A20, (0, 3.18, -6.3), m=(.3, 0, .8))
    s.tyc((0, .66, .4), (0, .82, .3), .03, TMAVA, MAT); s.kvadr(.02, .22, .3, SED2, (0, .8, -.6))

def fp1(s):
    for z in (1.0, .1, -.8): s.prstenec_nytu(z, .3 if z < 1 else .292, 22, .007, 0x6F7866)
    for x in (-1, 1):
        s.nyty((x * .4, .3, .2), (x * 3.0, .3, .08), (0, 1, 0), .008, .16, 0x6F7866); s.kvadr(1.4, .012, .02, 0x5D6655, (x * 2.2, .297, -.16)); s.kvadr(.02, .012, .16, 0x5D6655, (x * 1.5, .297, -.24))
        s.tyc((x * .25, 0, .1), (x * 1.0, .2, .1), .025, 0x596052, MAT); s.tyc((x * 1.5, .23, -.2), (x * 1.5, .23, -.36), .01, KOV); s.kvadr(.1, .06, .12, 0x3D4536, (x * .75, .22, -.35))
        s.tyc((x * .2, 0, -1.45), (x * .32, 0, -1.45), .07, 0x6B737C, LESK, 16)
        for i in range(4): s.tyc((x * (.2 + i * .03), 0, -1.45), (x * (.208 + i * .03), 0, -1.45), .095, KOV, LESK, 18)
        s.kvadr(.02, .5, .012, 0x5D6655, (x * .775, .52, -2.95))
    s.tyc((0, 0, 1.98), (0, 0, 2.2), .012, KOV); s.kvadr(.24, .02, .6, 0x848D7A, (0, .3, .9)); s.tyc((0, .3, .4), (0, .36, .4), .06, 0xD8DCE0, MAT, 18)

def raketa(s):
    for z in (1.7, .8, -.6, -1.7): s.tyc((0, 0, z), (0, 0, z - .06), .146, 0xC9A23A if z > 1 else 0x9AA1A8, MAT, 28)
    s.prstenec_nytu(.5, .141, 14, .006); s.kvadr(.04, .03, 2.6, 0xB9C0C8, (0, .15, -.5))
    for i in range(4):
        q = i * math.pi / 2; s.kvadr(.24, .018, .3, 0x5A616B, (math.cos(q) * .24, math.sin(q) * .24, .95), (0, 0, q))

# ---------- cíle odvety: měřítko v metrech, vidět jsou z dronu ----------

SNIH = 0xDCE4EE

def oblouk(s, x, y, z, r, a0, a1, n, tl, barva, sirka, m=MAT):
    """Kus válcového pláště podél osy Z, třeba sníh nebo plech na obloukové střeše."""
    for i in range(n):
        a = a0 + (a1 - a0) * (i + .5) / n
        s.kvadr(2 * r * math.sin((a1 - a0) / n / 2) * 1.04, tl, sirka, barva, (x + math.cos(a) * r, y + math.sin(a) * r, z), (0, 0, a - math.pi / 2), m, 0)

def zaves(s, x, y, z, r, delka, nahodne):
    """Sníh na oblouku: nepravidelné pláty po délce."""
    n = max(3, int(delka / 1.6))
    for i in range(n):
        a = math.pi / 2 + nahodne.uniform(-.12, .12); w = nahodne.uniform(.38, .72)
        oblouk(s, x, y, z - delka / 2 + delka * (i + .5) / n, r + .06, a - w, a + w, 6, .14, SNIH, delka / n * 1.02)

def bedna(s, x, y, z, a, b, c, barva, uhel=0):
    s.kvadr(a, b, c, barva, (x, y + b / 2, z), (0, uhel, 0))
    for k in (-1, 1): s.kvadr(a * 1.04, b * 1.04, .12, 0x3D3628, (x + math.sin(uhel) * k * c * .33, y + b / 2, z + math.cos(uhel) * k * c * .33), (0, uhel, 0), MAT, 0)

def zavej(s, x, z, a, c, v, nahodne):
    for _ in range(3): s.kvadr(a * nahodne.uniform(.5, 1), v * nahodne.uniform(.5, 1), c * nahodne.uniform(.5, 1), SNIH, (x + nahodne.uniform(-.2, .2) * a, v * .2, z + nahodne.uniform(-.2, .2) * c), (0, nahodne.uniform(-.2, .2), 0), MAT, v * .3)

def zebrik(s, x, z, y0, y1, smer=(0, 1)):
    dx, dz = smer[1] * .25, -smer[0] * .25
    for k in (-1, 1): s.tyc((x + dx * k, y0, z + dz * k), (x + dx * k, y1, z + dz * k), .045, 0x7D8793, LESK, 6)
    for i in range(int((y1 - y0) / .7)): s.tyc((x - dx, y0 + i * .7, z - dz), (x + dx, y0 + i * .7, z + dz), .03, 0x7D8793, LESK, 3)

def zabradli(s, x, y, z, r, n=18, vyska=1.0, barva=0xA9B1BB):
    for i in range(n):
        a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; p, q = (x + math.cos(a) * r, z + math.sin(a) * r), (x + math.cos(b) * r, z + math.sin(b) * r)
        s.tyc((p[0], y, p[1]), (p[0], y + vyska, p[1]), .04, barva, LESK, 3)
        for h in (.5, 1): s.tyc((p[0], y + vyska * h, p[1]), (q[0], y + vyska * h, q[1]), .035, barva, LESK, 3)

def cil_sklad(s):
    q = random.Random(5)
    for x in (-9, 0, 9):
        zaves(s, x, 0, 0, 3.62, 12.6, q)
        for k in (-1, 1): s.kvadr(2.35, 2.55, .12, 0x4B535F, (x + k * 1.22, 1.3, 6.62)); s.kvadr(.1, 2.5, .08, 0x23282E, (x + k * .1, 1.3, 6.7))
        for y in (.5, 1.3, 2.1): s.kvadr(4.7, .08, .06, 0x2B3036, (x, y, 6.7), zkos=0)
        s.kvadr(5.4, .3, .5, 0x59636F, (x, 2.85, 6.6)); s.kvadr(1.0, .5, .1, 0xC9CFD6, (x + 2.9, 2.6, 6.5))
        for i in range(8): s.kvadr(.6, .55, .5, 0x7A6C4E, (x + (3.9 if i % 2 else -3.9), .28 + (i // 4) * .5, 5.2 - (i % 4) * .62), (0, q.uniform(-.1, .1), 0))
    for i in range(14):
        bedna(s, q.uniform(-19, -13), 0, q.uniform(9, 17), q.uniform(1.2, 2.2), q.uniform(.7, 1.1), q.uniform(1.6, 2.6), q.choice([0x5B513D, 0x4D5744, 0x6D6148]), q.uniform(-.2, .2))
    for i in range(16): x, z = 12.5 + (i % 4) * .75, 15 + (i // 4) * .75; s.tyc((x, 0, z), (x, 1, z), .32, 0x4F6B78 if i % 3 else 0x8A3A2C, MAT, 12)
    s.tyc((-19, 0, -14), (-19, 17, -14), .16, 0x8C96A2, LESK, 8, .05)
    for i in range(5): s.tyc((-19, 3 + i * 3, -14), (-19 + (1.4 if i % 2 else -1.4), 3 + i * 3, -14), .05, 0x8C96A2, LESK, 6)
    s.kvadr(.4, .4, .4, 0xFF5A4A, (-19, 17.2, -14), m=(.4, 0, 2.6))
    for x in (-12, -4, 4, 12): zavej(s, x, 18.5, 5, 1.6, .8, q)
    for z in (-10, -2, 6, 13): zavej(s, -20.2, z, 1.6, 4, .8, q); zavej(s, 20.2, z, 1.6, 4, .8, q)
    for i in range(6):                                    # odpalovací rampy pod drony
        x = -10 + i * 4
        for k in (-1, 1): s.tyc((x + k * .35, .1, 12.6), (x + k * .35, 1.25, 9.4), .06, 0x6B737C, LESK, 6)
        s.tyc((x - .35, .55, 11.4), (x + .35, .55, 11.4), .05, 0x6B737C, LESK, 6)
    for i in range(3): s.kvadr(.5, .06, 34, 0x20262E, (-7 + i * 7, .09, 3), zkos=0)

def cil_letiste(s):
    q = random.Random(8)
    for z in (-30, -44):
        n = 8
        for i in range(n):                                # sníh na hangárech, osa hangáru je X
            a = math.pi / 2 + q.uniform(-.1, .1); w = q.uniform(.4, .75); x = 15 + 14 * (i + .5) / n
            for k in range(6):
                b = a - w + 2 * w * (k + .5) / 6; s.kvadr(14 / n * 1.02, .16, 12.2 * math.sin(w / 6) * 1.05, SNIH, (x, math.sin(b) * 6.07, z + math.cos(b) * 6.07), (math.pi / 2 - b, 0, 0), MAT, 0)
        for x in (15.2, 18.6, 22, 25.4, 28.8):
            for k in range(14):
                a, b = math.pi * k / 14, math.pi * (k + 1) / 14; s.tyc((x, math.sin(a) * 6.03, z + math.cos(a) * 6.03), (x, math.sin(b) * 6.03, z + math.cos(b) * 6.03), .1, 0x515A66, MAT, 6)
        for k in range(-2, 3): s.kvadr(.14, 4.2, .08, 0x20262E, (14.76, 2.1, z + k * 1.7), zkos=0)
    for z0 in (-12, 12):                                  # bombardéry: příď k dráze
        for x in (.9, 1.7): s.kvadr(.5, .32, 1.3, 0x14202E, (x + .5, 3.3 - (1.7 - x) * .25, z0), (0, 0, .25), SKLO)
        for k in (-7, -3.8, 3.8, 7):
            xx = 12 - (-abs(k) * .6 + 2); s.tyc((xx - 1.72, 2.5, z0 + k), (xx - 1.6, 2.5, z0 + k), .4, 0x0E1115, MAT, 18); s.tyc((xx - 2.0, 2.5, z0 + k), (xx - 1.72, 2.5, z0 + k), .03, KOV, LESK, 10, .14)
            for h in range(4):
                a = h * math.pi / 2 + .4; s.kvadr(.06, 1.5, .16, 0x23282E, (xx - 1.85, 2.5 + math.sin(a) * .85, z0 + k + math.cos(a) * .85), (a + math.pi / 2, 0, 0), MAT, 0)
        for k in (-3, 0, 3):
            xx = 3 if k == 0 else 12.6; s.tyc((xx, .5, z0 + k), (xx, 2.3, z0 + k), .1, KOV, LESK, 8)
            for w in (-.3, .3): s.tyc((xx, .45, z0 + k + w - .13), (xx, .45, z0 + k + w + .13), .45, GUMA, MAT, 14)
        for k in (-1, 1): s.kvadr(5.6, .05, .1, 0x7A838E, (14.2, 2.62, z0 + k * 5.6), (0, k * .53, 0), zkos=0); s.kvadr(1.5, .05, 7.5, SNIH, (12.2, 2.62, z0 + k * 4.6), (0, -k * .53, 0), MAT, 0)
        s.kvadr(7, .1, .8, SNIH, (13, 3.62, z0), (0, 0, 0), MAT, .03)
    for z in (-15, -8):
        for x in (34, 41): zabradli(s, x, 3.7, z, 2.75, 16, .7); s.tyc((x, 4.1, z), (x, 4.2, z), 2.2, SNIH, MAT, 20, 1.6); zebrik(s, x - 2.9, z, 0, 3.8, (1, 0))
    s.kvadr(9.2, .25, 12.2, SNIH, (32, 5.12, 2))
    for i in range(6): s.kvadr(.1, 1.0, 1.1, 0xFFDF9C if i % 3 else 0x18222E, (27.45, 3.4, -2.8 + i * 1.9), m=(.4, 0, 1.6) if i % 3 else SKLO)
    s.kvadr(4.4, .3, 4.4, 0x3A424C, (32, 10.6, 14)); s.kvadr(4.4, .3, 4.4, 0x3A424C, (32, 8.7, 14)); s.tyc((32, 10.7, 14), (32, 15, 14), .08, KOV, LESK, 8, .03); s.kvadr(.3, .3, .3, 0xFF5A4A, (32, 15.1, 14), m=(.4, 0, 2.6))
    for k in (-1, 1):
        for i in range(4): s.kvadr(.12, 1.7, .12, 0x23282E, (32 + k * 1.85, 9.6, 12.2 + i * 1.2), zkos=0)
    for i in range(12): zavej(s, -18.6, -44 + i * 8, 1.6, 8, 1.0, q); zavej(s, -1.4, -44 + i * 8, 1.2, 8, .7, q)
    for z in (-46, 46):
        for i in range(6): s.kvadr(.9, .06, 5, 0xC8CDD4, (-15 + i * 2, .1, z * .94), zkos=0)
    for i in range(3): s.hadice([(24.5, .4, 3 + i * .3), (21, .15, 5 + i), (18, .12, 8 + i * .5), (15, .3, 11)], .09)
    for i in range(10): bedna(s, q.uniform(18, 24), 0, q.uniform(-24.5, -21), 1.4, .9, 2.0, q.choice([0x5B513D, 0x4D5744]), q.uniform(-.3, .3))

def cil_rafinerie(s):
    q = random.Random(3)
    for x, z in ((-15, 7), (-6, 9), (4, 9), (14, 7)):
        zabradli(s, x, 4.7, z, 3.75, 20, .8); s.tyc((x, 5.0, z), (x, 5.32, z), 3.3, SNIH, MAT, 24, .5)
        for y in (1.2, 2.4, 3.6): s.tyc((x, y - .06, z), (x, y + .06, z), 3.86, 0x9AA4B0, LESK, 28)
        for i in range(15):                               # točité schodiště
            a = 1.2 + i * .14; s.kvadr(.75, .06, .5, 0x5D6672, (x + math.cos(a) * 4.15, .3 + i * .31, z + math.sin(a) * 4.15), (0, -a, 0), LESK, 0)
        s.tyc((x, .5, z - 3.6), (x, .5, 2.4), .16, 0x8C96A2, LESK, 10); s.tyc((x, .15, z - 4.6), (x, .85, z - 4.6), .22, 0x9A3A2C, MAT, 12)
        for i in range(12):
            a = 2 * math.pi * i / 12; s.kvadr(3.2, .5, .5, SNIH, (x + math.cos(a) * 5.3, .1, z + math.sin(a) * 5.3), (0, -a + math.pi / 2, 0), MAT, .1)
    for x, z, r, h in ((-6, -3, 1.4, 22), (-1, -5, 1.0, 17), (3.5, -3, 1.8, 14), (8, -5, .8, 19)):
        for y in range(7, h, 8): zabradli(s, x, y, z, r + .42, 9, .9)
        zebrik(s, x, z + r + .2, 0, h); s.tyc((x, h, z), (x, h + r * .7, z), r, 0x9AA4B0, (.45, .5, 0), 24, r * .25); s.tyc((x, h + .3, z), (x, h + 2.4, z), .12, KOV, LESK, 8)
        s.hadice([(x, h + r * .6, z), (x + r * 1.1, h + r * .8, z), (x + r + .5, h - 1, z - .3), (x + r + .5, h * .5, z - .3), (x + r + .5, 5, z - .4), (x + r + .5, 4.4, -12)], .17, 0x8C96A2, 10)
        s.kvadr(r * 3, .8, r * 3, 0x59636F, (x, .4, z))
    for i in range(5):                                    # výměníky a čerpadla
        x = -18 + i * 3.4; s.tyc((x, 1.2, -7.6), (x, 1.2, -10.2), .6, 0xB9C0C8, (.45, .5, 0), 18); s.tyc((x, 1.2, -7.4), (x, 1.2, -7.6), .72, 0x7D8793, LESK, 18)
        for z in (-8, -9.8): s.kvadr(1.0, .7, .25, 0x59636F, (x, .35, z))
    for i in range(7):
        x = -20 + i * 6.6; s.kvadr(.25, 5.6, .25, 0x5D6672, (x, 2.8, -14)); s.kvadr(.2, .2, 2.4, 0x5D6672, (x, 4.1, -13)); s.kvadr(.2, .2, 2.4, 0x5D6672, (x, 5.7, -13))
    for y in (4.4, 5.0): s.tyc((-20.5, y, -13.4), (20, y, -13.4), .2, 0xA9B1BB, LESK, 10)
    s.kvadr(40.5, .12, .5, SNIH, (0, 5.95, -12))
    for k in (-1, 1): s.tyc((17 + k * 3, 0, -8), (17, 24, -8), .05, KOV, LESK, 5); s.tyc((17, 0, -8 + k * 3), (17, 24, -8), .05, KOV, LESK, 5)
    for i in range(7):
        for k in range(3):
            a = k * 2.094 + i * .6; s.tyc((17 + math.cos(a) * .7, 1 + i * 3.4, -8 + math.sin(a) * .7), (17 + math.cos(a + 1.05) * .7, 4.4 + i * 3.4, -8 + math.sin(a + 1.05) * .7), .05, 0x9A3A2C if i % 2 else 0xC9CFD6, LESK, 5)
    s.kvadr(9.2, .22, 5.2, SNIH, (-15, 4.1, -16)); s.kvadr(1.2, 2.1, .1, 0x2B3036, (-18, 1.05, -13.44))
    for i in range(4): s.tyc((-17.5 + i * 1.8, 4.1, -17), (-17.5 + i * 1.8, 5.2, -17), .22, 0x7D8793, LESK, 10)
    for i in range(14): zavej(s, q.choice([-24, 24]), q.uniform(-17, 17), 1.8, 5, .9, q)
    for x in (-12, 0, 11): s.tyc((x, 0, 14.6), (x, 1.1, 14.6), .14, 0xB02A20, MAT, 10); s.kvadr(.7, .2, .2, 0xB02A20, (x, .9, 14.6))

CILE = {'cil-sklad': cil_sklad, 'cil-letiste': cil_letiste, 'cil-rafinerie': cil_rafinerie}

DOPLNKY = dict(kulomet=kulomet, mobilni=mobilni, zachytne=zachytne, protidronove=protidronove, reb=reb, stredni=stredni, patriot=patriot,
               vrtulovy=vrtulovy, proudovy=lambda s: vrtulovy(s, True), navnada=lambda s: None, plocha=plocha, balisticka=balisticka,
               stihacka=stihacka, zachytnyDron=zachytnyDron, fp1=fp1, raketa=raketa, **CILE)


# ---------- zpracování ----------

def uprav(bm, zkos, barva, idx_hrana, vel):
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=vel * 1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(1.2), verts=bm.verts, edges=bm.edges)
    rozm = [max(v.co[i] for v in bm.verts) - min(v.co[i] for v in bm.verts) for i in range(3)]
    nej = min(rozm)
    w = min(nej * .14, vel * .0028) if zkos is None else zkos
    if w > vel * .0004:
        hr = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(38)]
        if hr and len(hr) < 900:
            r = bmesh.ops.bevel(bm, geom=hr, offset=w, segments=2, profile=.6, affect='EDGES', clamp_overlap=True, material=idx_hrana)
            for f in r['faces']: f.material_index = idx_hrana

def zpracuj(jmeno):
    random.seed(7)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = Stroj()
    for d in data[jmeno]['dily']:
        bm = bmesh.new(); b = d['body']; vs = [bm.verts.new(b2(b[i:i + 3])) for i in range(0, len(b), 3)]
        t = d['trojuhelniky']
        for i in range(0, len(t), 3):
            try: bm.faces.new([vs[k] for k in t[i:i + 3]])
            except ValueError: pass
        s.dej(bm, d['barva'], (d['drsnost'], d['kov'], d['svit']))
    zaklad = len(s.dily)
    DOPLNKY[jmeno](s)
    vse = [v.co for bm, *_ in s.dily for v in bm.verts]
    lo = Vector([min(v[i] for v in vse) for i in range(3)]); hi = Vector([max(v[i] for v in vse) for i in range(3)])
    vel = (hi - lo).length
    slev = bmesh.new(); meta = []; lv = slev.faces.layers.int.new('dil')
    for i, (bm, barva, m, zkos) in enumerate(s.dily):
        uprav(bm, zkos, barva, 1, vel)
        # velké plochy rozdělit, aby se na nich dal držet stín a kamufláž
        for _ in range(4):
            dl = [e for e in bm.edges if e.calc_length() > vel * (.06 if jmeno in CILE else .045)]
            if not dl or len(bm.faces) > 5000: break
            bmesh.ops.subdivide_edges(bm, edges=dl, cuts=1, use_grid_fill=True)
        me = bpy.data.meshes.new('d'); bm.to_mesh(me); bm.free()
        pred = len(slev.faces); slev.from_mesh(me); slev.faces.ensure_lookup_table()
        for f in slev.faces[pred:]: f[lv] = i * 2 + (1 if f.material_index == 1 else 0)
        bpy.data.meshes.remove(me); meta.append((barva, m))
    for f in slev.faces: f.smooth = True; f.material_index = 0
    for e in slev.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(34): e.smooth = False
    bmesh.ops.triangulate(slev, faces=slev.faces)
    me = bpy.data.meshes.new(jmeno); slev.to_mesh(me); slev.free()
    ob = bpy.data.objects.new(jmeno, me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    wn = ob.modifiers.new('wn', 'WEIGHTED_NORMAL'); wn.keep_sharp = True; bpy.ops.object.modifier_apply(modifier='wn'); me = ob.data
    # zapečení zastínění do vrcholů
    ca = me.color_attributes.new('ao', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = ca
    me.materials.append(bpy.data.materials.new('m'))
    if jmeno not in LETA:
        bpy.ops.mesh.primitive_plane_add(size=vel * 4, location=((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z - .005)); bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 48
    w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = 5 if jmeno in CILE else vel * .16
    sc.render.bake.target = 'VERTEX_COLORS'; bpy.ops.object.bake(type='AO')
    ao = [0.0] * (len(me.loops) * 4); me.color_attributes['ao'].data.foreach_get('color', ao)
    dil = me.attributes['dil'].data
    vys = hi.z - lo.z; materialy = {}; out = {}; vrch = []; mapa = {}
    for p in me.polygons:
        k = dil[p.index].value; barva, m = meta[k // 2]; hrana = k & 1
        klic = '%g|%g|%g' % m
        idx = out.setdefault(klic, [])
        zak = lin(barva)
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co; n = me.corner_normals[li].vector
            c = list(zak); a = max(0, min(1, ao[li * 4]))
            if m[2] == 0:
                if barva in ZELENE and jmeno not in LETA and jmeno not in CILE:      # kamufláž
                    q = noise.noise(co * (3.2 / vel * 3) + Vector((5, 1, 9)))
                    q2 = noise.noise(co * (3.2 / vel * 4.4) + Vector((-7, 4, 2)))
                    if q > .1: c = [x * .52 for x in c]
                    elif q2 > .22: c = [c[0] * 1.45 + .02, c[1] * 1.25 + .01, c[2] * .95]
                sum_ = noise.fractal(co * (26 / vel), 1.0, 2.0, 4) * .5
                c = [x * (1 + .22 * sum_) for x in c]
                if hrana and m[1] < .5 and barva not in (GUMA,): c = [x * 1.32 + .012 for x in c]          # odřené hrany
                if jmeno not in LETA and jmeno not in CILE:    # prach a bláto dole
                    f = max(0, 1 - (co.z - lo.z) / (vys * .3)) * (.45 + .55 * sum_ + .2); f = max(0, min(.6, f))
                    c = [x * (1 - f) + y * f for x, y in zip(c, (.105, .083, .055))]
                st = .22 + .78 * a ** 1.15; c = [x * st for x in c]
            t = (round(co.x, 4), round(co.z, 4), round(-co.y, 4), *(int(round(max(-1, min(1, v)) * 127)) for v in (n.x, n.z, -n.y)),
                 *(int(round(255 * math.sqrt(max(0, min(1, v))))) for v in c))
            j = mapa.get(t)
            if j is None: j = mapa[t] = len(vrch); vrch.append(t)
            idx.append(j)
    import array
    mn = [min(v[i] for v in vrch) for i in range(3)]; mx = [max(v[i] for v in vrch) for i in range(3)]
    roz = max(b - a for a, b in zip(mn, mx)); po = array.array('H'); no = array.array('b'); ba = array.array('B')
    for v in vrch:
        po.extend(int(round((v[i] - mn[i]) / roz * 65535)) for i in range(3)); no.extend(v[3:6]); ba.extend(v[6:9])
    skup = []; ix = array.array('H' if len(vrch) < 65536 else 'I')
    for kl, l in out.items(): skup.append([*(float(x) for x in kl.split('|')), len(ix), len(l)]); ix.extend(l)
    b64 = lambda a: base64.b64encode(a.tobytes()).decode()
    cesta = os.path.join(vystup, jmeno + '.json')
    json.dump(dict(n=len(vrch), od=[round(x, 5) for x in mn], rozsah=round(roz, 5), sirka=ix.itemsize, skupiny=skup, vrtule=data[jmeno]['vrtule'],
                   poloha=b64(po), normala=b64(no), barva=b64(ba), index=b64(ix)), open(cesta, 'w'), separators=(',', ':'))
    print(jmeno, 'díly', zaklad, '+', len(s.dily) - zaklad, 'troj', len(ix) // 3, 'vrcholy', len(vrch), 'kB', os.path.getsize(cesta) // 1024, flush=True)

LETA = {'vrtulovy', 'proudovy', 'navnada', 'plocha', 'balisticka', 'stihacka', 'zachytnyDron', 'fp1', 'raketa', 'kulomet'}
for j in vyber or DOPLNKY: zpracuj(j)
