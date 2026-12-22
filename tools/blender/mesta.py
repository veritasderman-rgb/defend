"""Šest měst pro mapu: bloky domů, ulice, řeka a stavba, podle které se město pozná.

Kyjev: Lávra, televizní věž a Matka vlast. Charkov: Deržprom. Dnipro: Menora a obloukový most.
Záporoží: přehrada Dniproges a hutě. Oděsa: přístavní jeřáby, maják a opera. Lvov: radnice, katedrála a nízké domy.
Stavby jsou zjednodušené siluety, mapa není v měřítku.
Spuštění: python3 tools/blender/mesta.py src/ui/svet/mesta [kyjev …]     (potřebuje balíček bpy 5.3)
"""
import array, base64, json, math, os, random, sys
import bpy
from mathutils import Matrix, Vector

vystup, *vyber = sys.argv[1:]
os.makedirs(vystup, exist_ok=True)

SNIH, BETON, SVETLY, TMAVY = (.50, .57, .68), (.34, .36, .40), (.56, .55, .54), (.11, .13, .17)
CIHLA, ZLATO, OCEL, ZELEN = (.30, .13, .09), (1.0, .60, .14), (.34, .39, .45), (.13, .30, .24)
ASFALT, VODA, CERV, BILA = (.055, .065, .085), (.022, .055, .11), (.50, .07, .05), (.62, .61, .58)
ULICE = (1.0, .55, .20)


def lin(a, b, t): return a + (b - a) * t


class Mesto:
    """Souřadnice Blenderu: x vpravo, y na sever, z nahoru. Jednotka je jednotka mapy ve hře."""
    def __init__(s, sem):
        s.v, s.f = [], []                                    # vrcholy, (indexy, barva, uv, svit)
        s.r = random.Random(sem)

    def plocha(s, body, barva, uv=None, svit=0.0):
        i = len(s.v); s.v += [Vector(b) for b in body]
        s.f.append((list(range(i, i + len(body))), barva, uv, svit))

    def dum(s, x, y, a, b, h, uhel=0.0, barva=BETON, strecha=SNIH, z=0.0, okna=True, patro=.17, rozestup=.15):
        c, q = math.cos(uhel), math.sin(uhel)
        p = [(x + u * a / 2 * c - w * b / 2 * q, y + u * a / 2 * q + w * b / 2 * c) for u, w in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        ou, ov = s.r.randrange(8), s.r.randrange(8)
        for i in range(4):
            j = (i + 1) % 4
            sl = max(1, round((a if i % 2 == 0 else b) / rozestup)); pt = max(1, round(h / patro))
            uv = [(ou, ov), (ou + sl, ov), (ou + sl, ov + pt), (ou, ov + pt)] if okna else None
            s.plocha([(*p[i], z), (*p[j], z), (*p[j], z + h), (*p[i], z + h)], barva, uv)
        s.plocha([(*q_, z + h) for q_ in p], strecha)

    def sedlo(s, x, y, a, b, h, st, uhel=0.0, barva=SVETLY, strecha=CIHLA):
        """Domek se sedlovou střechou; hřeben vede podél strany a."""
        s.dum(x, y, a, b, h, uhel, barva, barva, patro=.14, rozestup=.13)
        c, q = math.cos(uhel), math.sin(uhel)
        P = lambda u, w, z: (x + u * c - w * q, y + u * q + w * c, z)
        a2, b2 = a / 2 * 1.06, b / 2 * 1.1
        A, B, C, D = P(-a2, -b2, h), P(a2, -b2, h), P(a2, b2, h), P(-a2, b2, h)
        E, F = P(-a2, 0, h + st), P(a2, 0, h + st)
        snih = tuple(lin(k, m, .62) for k, m in zip(strecha, SNIH))
        s.plocha([A, B, F, E], strecha); s.plocha([C, D, E, F], snih)
        s.plocha([B, C, F], barva); s.plocha([D, A, E], barva)

    def valec(s, x, y, z, r1, r2, h, barva, n=10, okna=False, vicko=None):
        k = [(math.cos(i * math.tau / n), math.sin(i * math.tau / n)) for i in range(n)]
        for i in range(n):
            (a, b), (c, d) = k[i], k[(i + 1) % n]
            uv = [(i, 0), (i + 1, 0), (i + 1, round(h / .17)), (i, round(h / .17))] if okna else None
            s.plocha([(x + a * r1, y + b * r1, z), (x + c * r1, y + d * r1, z), (x + c * r2, y + d * r2, z + h), (x + a * r2, y + b * r2, z + h)], barva, uv)
        if r2 > .02: s.plocha([(x + a * r2, y + b * r2, z + h) for a, b in k], vicko or barva)

    def bane(s, x, y, z, r, barva=ZLATO, svit=.5):
        """Cibulová báň s křížkem."""
        prof = [(.78, 0), (1.0, .35), (.92, .75), (.55, 1.15), (.2, 1.5), (.06, 1.9), (.04, 2.5)]
        n = 10
        for (a, u), (b, w) in zip(prof, prof[1:]):
            for i in range(n):
                t0, t1 = i * math.tau / n, (i + 1) * math.tau / n
                s.plocha([(x + math.cos(t0) * a * r, y + math.sin(t0) * a * r, z + u * r), (x + math.cos(t1) * a * r, y + math.sin(t1) * a * r, z + u * r),
                          (x + math.cos(t1) * b * r, y + math.sin(t1) * b * r, z + w * r), (x + math.cos(t0) * b * r, y + math.sin(t0) * b * r, z + w * r)], barva, None, svit)

    def tyc(s, a, b, r, barva, n=4, svit=0.0):
        a, b = Vector(a), Vector(b); d = (b - a).normalized()
        u = d.cross(Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))).normalized(); w = d.cross(u)
        k = [u * math.cos(i * math.tau / n + .785) * r + w * math.sin(i * math.tau / n + .785) * r for i in range(n)]
        for i in range(n): s.plocha([a + k[i], a + k[(i + 1) % n], b + k[(i + 1) % n], b + k[i]], barva, None, svit)

    def pas(s, body, sirka, barva, z, svit=0.0):
        """Pruh na zemi podél lomené čáry: řeka nebo ulice."""
        P = [Vector((*b, z)) for b in body]
        for i, (a, b) in enumerate(zip(P, P[1:])):
            def nrm(k):
                d = (P[min(k + 1, len(P) - 1)] - P[max(k - 1, 0)]).normalized(); return Vector((-d.y, d.x, 0)) * sirka / 2
            s.plocha([a - nrm(i), b - nrm(i + 1), b + nrm(i + 1), a + nrm(i)], barva, None, svit)


def zaklad(m, R, uhel, reka=None, volno=(), more=None, vysky=(.5, 2.0), domky=False, roztec=.62):
    """Podstava, ulice v mřížce a bloky domů. `volno` jsou kruhy bez zástavby, `more` je polorovina bez domů."""
    n = 40; ok = []
    for i in range(n):
        a = i * math.tau / n; ok.append((math.cos(a) * R * (1.16 + .07 * math.sin(a * 5 + R)), math.sin(a) * R * (1.16 + .07 * math.sin(a * 5 + R))))
    m.plocha([(x, y, .05) for x, y in ok], ASFALT)
    for (x, y), (u, w) in zip(ok, ok[1:] + ok[:1]): m.plocha([(x * 1.18, y * 1.18, -.5), (u * 1.18, w * 1.18, -.5), (u, w, .05), (x, y, .05)], tuple(k * 1.2 for k in ASFALT))
    c, q = math.cos(uhel), math.sin(uhel)
    def uvnitr(x, y, rez=0.0):
        if math.hypot(x, y) > R * 1.04 - rez: return False
        if more and x * more[0] + y * more[1] > more[2] - rez: return False
        if reka:
            for (ax, ay), (bx, by) in zip(reka[0], reka[0][1:]):
                d = Vector((bx - ax, by - ay)); t = max(0, min(1, Vector((x - ax, y - ay)).dot(d) / d.length_squared))
                if math.hypot(x - ax - d.x * t, y - ay - d.y * t) < reka[1] / 2 + rez: return False
        return all(math.hypot(x - a, y - b) > r for a, b, r in volno)
    if reka:                                                 # řeka končí na hraně podstavy, dál ji kreslí mapa
        P = [Vector(p) for p in reka[0]]; jemne = [a.lerp(b, i / 24) for a, b in zip(P, P[1:]) for i in range(24)]
        jemne = [p for p in jemne if p.length < R * 1.02]; m.pas([tuple(p) for p in jemne[::4]] + [tuple(jemne[-1])], reka[1], VODA, .07)
    # ulice: hlavní třídy svítí víc
    k = int(R / roztec) + 1
    for osa in (0, 1):
        for i in range(-k, k + 1):
            hl = i % 3 == 0; usek = []
            for j in range(-int(R / .2) - 1, int(R / .2) + 2):
                u, w = (i * roztec, j * .2) if osa == 0 else (j * .2, i * roztec)
                x, y = u * c - w * q, u * q + w * c
                if hl and uvnitr(x, y, .02): usek.append((x, y))
                else:
                    if len(usek) > 2: m.pas([usek[0], usek[-1]], .075 if hl else .035, ULICE, .085, .22 if hl else .05)
                    usek = []
            if len(usek) > 2: m.pas([usek[0], usek[-1]], .075 if hl else .035, ULICE, .085, .22 if hl else .05)
    # bloky
    for i in range(-k, k):
        for j in range(-k, k):
            u, w = (i + .5) * roztec, (j + .5) * roztec
            x, y = u * c - w * q, u * q + w * c
            if not uvnitr(x, y, .24): continue
            d = math.hypot(x, y) / R
            if m.r.random() < .1 + .28 * d:                      # park
                for _ in range(4): 
                    a, b = x + m.r.uniform(-.2, .2), y + m.r.uniform(-.2, .2); m.valec(a, b, .06, .075, .0, .24, (.07, .12, .11), 5)
                continue
            if domky:
                for a, b in ((-.13, -.13), (.13, -.13), (-.13, .13), (.13, .13)):
                    if m.r.random() < .12: continue
                    h = m.r.uniform(.2, .36) * (1.15 - .4 * d)
                    m.sedlo(x + a * c - b * q, y + a * q + b * c, m.r.uniform(.21, .25), m.r.uniform(.17, .21), h, .13, uhel + m.r.choice((0, math.pi / 2)),
                            m.r.choice((SVETLY, (.40, .34, .25), (.36, .31, .30), BILA)))
                continue
            vel = roztec * .72; h = lin(vysky[0], vysky[1], m.r.random() ** 2.2) * (1.22 - .85 * d)
            t = m.r.uniform(.8, 1.2); bar = tuple(z * t for z in m.r.choice((BETON, BETON, SVETLY, (.27, .23, .21), (.19, .23, .30))))
            typ = m.r.random()
            if typ < .34:                                       # věžák s nástavbou
                a = vel * m.r.uniform(.5, .66); m.dum(x, y, a, a, h * 1.18, uhel, bar); m.dum(x, y, a * .45, a * .45, .1, uhel, TMAVY, SNIH, .0 + h * 1.18, False)
                if h > 1.1: m.tyc((x, y, h * 1.18), (x, y, h * 1.18 + .42), .012, OCEL)
            elif typ < .7:                                      # dva paneláky
                for o in (-1, 1):
                    dx = o * vel * .3; m.dum(x + (0 * c - dx * q), y + (0 * q + dx * c), vel * .98, vel * .26, max(.28, h * m.r.uniform(.55, .85)), uhel, bar)
            else:                                               # blok s dvorem
                hh = max(.26, h * .55)
                for a, b, u, w in ((0, -.36, .98, .24), (0, .36, .98, .24), (-.37, 0, .24, .5), (.37, 0, .24, .5)):
                    m.dum(x + (a * c - b * q) * vel, y + (a * q + b * c) * vel, u * vel, w * vel, hh * m.r.uniform(.85, 1.1), uhel, bar)


def most(m, a, b, sirka=.12, pilire=4, oblouk=0.0):
    a, b = Vector((*a, .2)), Vector((*b, .2)); d = (b - a); n = Vector((-d.y, d.x, 0)).normalized() * sirka / 2
    m.plocha([a - n, b - n, b + n, a + n], TMAVY)
    for o in (-1, 1):
        m.tyc(a + n * o + Vector((0, 0, .03)), b + n * o + Vector((0, 0, .03)), .016, ULICE, 4, .9)
        if oblouk:
            P = [a + d * (i / 10) + n * o + Vector((0, 0, math.sin(math.pi * i / 10) * oblouk)) for i in range(11)]
            for p, q in zip(P, P[1:]): m.tyc(p, q, .022, OCEL)
            for i in range(1, 10): m.tyc(a + d * (i / 10) + n * o, P[i], .007, OCEL, 3)
    for i in range(1, pilire + 1):
        p = a + d * i / (pilire + 1); m.dum(p.x, p.y, .06, .14, .16, math.atan2(d.y, d.x), BETON, BETON, .04, False)


def chram(m, x, y, v, barva=BILA, bane=ZLATO):
    m.dum(x, y, v, v * .8, v * .7, 0, barva, SNIH, patro=.2, rozestup=.2)
    for a, b, r, h in ((0, 0, .2, .5), (-.3, -.24, .12, .3), (.3, -.24, .12, .3), (-.3, .24, .12, .3), (.3, .24, .12, .3)):
        m.valec(x + a * v, y + b * v, v * .7, r * v * .8, r * v * .8, h * v, barva, 8); m.bane(x + a * v, y + b * v, v * (.7 + h), r * v * 1.12, bane)


def komin(m, x, y, h, r=.075):
    n = 7
    for i in range(n):
        a, b = lin(r, r * .6, i / n), lin(r, r * .6, (i + 1) / n)
        m.valec(x, y, h * i / n, a, b, h / n, CERV if i % 2 and i > 2 else BILA if i > 2 else BETON, 8)
    m.valec(x, y, h, .035, .035, .03, (1, .1, .05), 6); m.f[-1] = (*m.f[-1][:3], 1.0)


def kyjev(m):
    R = 3.9
    zaklad(m, R, .35, ([(-.5, 4.7), (.1, 2.6), (.75, .8), (.9, -.9), (1.7, -2.8), (2.6, -4.6)], .86), ((-.1, -.25, .85), (.0, -1.55, .62), (-2.35, 1.5, .55)), vysky=(.5, 2.2))
    most(m, (-.25, 1.95), (.95, 2.25)); most(m, (.2, .25), (1.45, .35), oblouk=.34); most(m, (.55, -1.75), (1.95, -1.35))
    z0 = len(m.v)
    chram(m, -.25, -.2, .8); x, y = .28, -.42
    for i, (r, h) in enumerate(((.24, .7), (.2, .5), (.155, .42), (.115, .3))):
        z = sum(k for _, k in ((.24, .7), (.2, .5), (.155, .42), (.115, .3))[:i]); m.valec(x, y, z, r, r * .95, h, BILA, 8, True, SNIH)
    m.bane(x, y, 1.92, .17)
    zvetsi(m, z0, (0, -.25), 1.3); z0 = len(m.v)      # Lávra, pak Matka vlast
    x, y = .0, -1.55; m.valec(x, y, 0, .42, .3, .34, BETON, 12, False, SNIH); m.valec(x, y, .34, .17, .11, .5, BETON, 10)
    m.valec(x, y, .84, .125, .07, .7, OCEL, 8); m.valec(x, y, 1.54, .085, .06, .2, OCEL, 8); m.valec(x, y, 1.76, .045, .045, .1, OCEL, 8)
    m.tyc((x + .05, y, 1.68), (x + .2, y, 2.0), .028, OCEL); m.tyc((x + .2, y, 1.95), (x + .23, y, 2.62), .014, OCEL, 4, .35)
    m.tyc((x - .05, y, 1.68), (x - .2, y, 1.98), .028, OCEL); m.dum(x - .24, y, .16, .025, .28, 0, OCEL, OCEL, 1.86, False)
    zvetsi(m, z0, (0, -1.55), 1.35)
    # televizní věž
    x, y = -2.35, 1.5; H = 3.9
    for a, b in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
        P = [(.42, 0), (.2, 1.0), (.115, 1.9), (.07, 2.7)]
        for (r, z), (q, w) in zip(P, P[1:]):
            m.tyc((x + a * r, y + b * r, z), (x + a * q, y + b * q, w), .02, CERV if z > .5 and z < 1.5 else BILA)
            m.tyc((x + a * r, y + b * r, z), (x + a * q, y - b * q, w), .011, BILA, 3); m.tyc((x + a * r, y + b * r, z), (x - a * q, y + b * q, w), .011, BILA, 3)
    m.valec(x, y, 1.0, .25, .25, .07, BILA, 8); m.valec(x, y, 1.9, .16, .16, .13, SVETLY, 8, True); m.tyc((x, y, 2.6), (x, y, H), .03, CERV); m.valec(x, y, H, .04, .04, .05, (1, .08, .04), 6); m.f[-1] = (*m.f[-1][:3], 1.0)


def charkov(m):
    R = 3.2; zaklad(m, R, .12, None, ((0, .15, 1.12), (1.75, -1.3, .45)), vysky=(.45, 1.7))
    # Deržprom: půlkruh betonových věží spojených mosty ve výšce
    B = (.36, .35, .33); H = [.75, 1.25, 1.75, 1.35, 1.05, 1.9, 2.15, 1.9, 1.05, 1.35, 1.75, 1.25, .75]
    P = []
    for i, h in enumerate(H):
        a = math.pi * (.06 + .88 * i / (len(H) - 1)); x, y = math.cos(a) * .98, .0 + math.sin(a) * .88; P.append((x, y, h, a))
        m.dum(x, y, .2, .3, h, a, B, SNIH, patro=.13, rozestup=.09)
    for (x, y, h, a), (u, w, g, b) in zip(P, P[1:]):
        z = min(h, g) * .72
        for k in (1, .55): m.dum((x + u) / 2, (y + w) / 2, math.hypot(u - x, w - y), .1, .13, math.atan2(w - y, u - x), B, SNIH, z * k, patro=.13, rozestup=.09)
    m.pas([(-.75, -.35), (.75, -.35)], .7, (.10, .11, .14), .075); m.pas([(-.8, -.05), (.8, -.05)], .03, ULICE, .09, 1); m.pas([(-.8, -.7), (.8, -.7)], .03, ULICE, .09, 1)
    chram(m, 1.75, -1.3, .62, (.46, .22, .17), ZLATO); m.dum(1.75, -.92, .2, .2, 1.35, 0, (.46, .22, .17), SNIH); m.bane(1.75, -.92, 1.35, .14)


def dnipro(m):
    R = 3.3; reka = [(-4.2, 1.9), (-1.6, 1.25), (.6, .85), (2.2, .2), (2.9, -1.4), (3.1, -4.2)]
    zaklad(m, R, -.28, (reka, 1.0), ((-.5, -.65, .95),), vysky=(.5, 2.1))
    most(m, (-1.75, .6), (-1.35, 1.95), pilire=3); most(m, (.1, .3), (.75, 1.55), .14, 2, .55); most(m, (1.95, -1.0), (3.35, -.55), pilire=3)
    # Menora: sedm věží, prostřední nejvyšší
    z0 = len(m.v)
    for i in range(7):
        h = 2.0 - abs(i - 3) * .34; x = -.5 + (i - 3) * .19
        m.dum(x, -.65, .165, .3, h, 0, BILA, SNIH, patro=.13, rozestup=.08); m.valec(x, -.65, h, .055, .045, .13, ZLATO, 6); m.f[-1] = (*m.f[-1][:3], .8)
    m.dum(-.5, -.65, 1.55, .5, .24, 0, SVETLY, SNIH)
    zvetsi(m, z0, (-.5, -.65), 1.25)
    # dvě věže na nábřeží
    for x in (.95, 1.3): m.dum(x, -.25, .26, .26, 2.35, .4, (.20, .27, .36), SNIH, rozestup=.09, patro=.12); m.valec(x, -.25, 2.35, .1, 0, .3, OCEL, 4)


def zaporozi(m):
    R = 3.1; reka = [(-1.2, 4.4), (-.9, 2.2), (-.7, .9), (-1.0, -.6), (-1.6, -2.2), (-2.6, -4.2)]
    zaklad(m, R, .5, (reka, 1.25), ((-.75, 1.35, .95), (1.75, 1.35, .75)), vysky=(.4, 1.35))
    # Dniproges: oblouková hráz s pilíři, přepadem a silnicí
    n = 17; P = []
    for i in range(n):
        a = math.pi * (.13 + .74 * i / (n - 1)); P.append((-.78 + math.cos(a) * 1.28, .62 + math.sin(a) * .92))
    for i, ((x, y), (u, w)) in enumerate(zip(P, P[1:])):
        uh = math.atan2(w - y, u - x); d = math.hypot(u - x, w - y)
        m.dum((x + u) / 2, (y + w) / 2, d * 1.02, .2, .46, uh, SVETLY, TMAVY, okna=False)
        m.plocha([(x + (.0) , y - .12, .4), (u, w - .12, .4), (u * 1.0, w - .42, .08), (x, y - .42, .08)], (.55, .68, .80), None, .16)     # voda přes hráz
        m.dum(x, y, .07, .36, .74, uh, SVETLY, SNIH, okna=False)
    for (x, y), (u, w) in zip(P, P[1:]): m.tyc((x, y, .5), (u, w, .5), .018, ULICE, 4, 1)
    m.dum(.72, .75, .95, .3, .62, -.55, BILA, SNIH, patro=.3, rozestup=.12)
    # hutě
    for i, h in enumerate((1.9, 2.25, 1.75, 2.1)): komin(m, 1.35 + i * .27, 1.62 - (i % 2) * .16, h)
    for x, y, a, b, h in ((1.55, 1.15, .95, .3, .42), (2.1, 1.35, .4, .5, .55), (1.3, 1.95, .7, .25, .34)): m.dum(x, y, a, b, h, .08, (.17, .16, .17), SNIH, patro=.2, rozestup=.2)
    for x in (1.05, 1.22): m.valec(x, 1.25, 0, .1, .08, .75, (.22, .17, .15), 8)


def odesa(m):
    R = 3.2; u = Vector((.86, -.5))
    zaklad(m, R, .52, None, ((-.35, .3, .52),), (u.x, u.y, 1.45), vysky=(.4, 1.3), roztec=.58)
    # moře v rohu podstavy a nábřeží
    n = Vector((-u.y, u.x)); s0 = u * 1.5
    m.pas([tuple(s0 + n * -3.0), tuple(s0 + n * 3.0)], .07, ULICE, .1, .8)
    m.plocha([(*(s0 + n * -3.1), .075), (*(u * 3.1 + n * -2.0), .075), (*(u * 3.6), .075), (*(u * 3.1 + n * 2.0), .075), (*(s0 + n * 3.1), .075)], VODA)
    # mola s jeřáby
    for k, l in ((-1.3, 1.25), (-.1, 1.5), (1.1, 1.1)):
        a = s0 + n * k; b = a + u * l; d = math.atan2(u.y, u.x); c = (a + b) / 2
        m.dum(c.x, c.y, l, .42, .13, d, BETON, SNIH, okna=False)
        for j in range(5):
            t = a + u * (.2 + j * (l - .3) / 5) + n * .13; m.dum(t.x, t.y, .17, .1, .09 * m.r.randint(1, 3), d, m.r.choice((CERV, (.08, .22, .42), (.45, .30, .06), ZELEN)), SNIH, .13, False)
        for j in (.35, .8):
            p = a + u * l * j - n * .1; Z = (.95, .42, .06)
            for o in (-.1, .1):
                for w in (-.08, .08): q = p + u * o + n * w; m.tyc((q.x, q.y, .13), (q.x, q.y, .95), .018, Z)
            q1, q2 = p - n * .62, p + n * .34; m.tyc((q1.x, q1.y, .97), (q2.x, q2.y, .97), .028, Z); m.tyc((p.x, p.y, .95), (p.x, p.y, 1.42), .02, Z)
            m.tyc((p.x, p.y, 1.42), (q1.x, q1.y, .99), .009, Z, 3); m.tyc((p.x, p.y, 1.42), (q2.x, q2.y, .99), .009, Z, 3); m.valec(p.x, p.y, 1.42, .025, .025, .04, (1, .1, .05), 5); m.f[-1] = (*m.f[-1][:3], 1)
    # maják
    p = u * 2.95 + n * 1.75; m.valec(p.x, p.y, -.1, .3, .25, .25, BETON, 8, False, SNIH); m.valec(p.x, p.y, .15, .1, .07, .95, BILA, 10); m.valec(p.x, p.y, 1.1, .085, .085, .13, (1, .85, .5), 8); 
    for i in range(1, 10): m.f[-i] = (*m.f[-i][:3], 1.0)
    m.valec(p.x, p.y, 1.23, .1, 0, .12, CERV, 8)
    # loď u mola
    p = s0 + n * .5 + u * .8; d = math.atan2(u.y, u.x); m.dum(p.x, p.y, 1.05, .2, .17, d, (.10, .14, .22), (.25, .10, .07), .07, False); q = p + u * -.36; m.dum(q.x, q.y, .18, .17, .24, d, BILA, SNIH, .24)
    # opera
    x, y = -.35, .3; m.dum(x, y, .75, .5, .36, .52, (.52, .42, .26), SNIH); m.valec(x, y, .36, .26, .24, .16, (.52, .42, .26), 14, True); m.valec(x, y, .52, .27, .12, .16, ZELEN, 14); m.valec(x, y, .68, .12, .02, .1, ZELEN, 14)


def lvov(m):
    R = 2.9; zaklad(m, R, .2, None, ((0, 0, .66), (.95, -.45, .5), (-1.1, .7, .42), (1.35, 1.55, .72)), domky=True, roztec=.56)
    m.pas([(-.42, .02), (.42, .02)], .8, (.12, .12, .13), .075)
    z0 = len(m.v)
    # radnice uprostřed rynku
    m.dum(0, 0, .5, .5, .42, .2, (.46, .40, .30), SNIH); m.dum(0, .02, .2, .2, 1.65, .2, (.48, .43, .34), SNIH, patro=.24, rozestup=.2); m.dum(0, .02, .24, .24, .05, .2, SVETLY, SNIH, 1.65, False); m.tyc((0, .02, 1.7), (0, .02, 2.05), .012, OCEL); m.plocha([(0, .02, 2.03), (.18, .02, 2.03), (.18, .02, 1.96), (0, .02, 1.96)], (.05, .25, .8), None, .3); m.plocha([(0, .02, 1.96), (.18, .02, 1.96), (.18, .02, 1.89), (0, .02, 1.89)], (.95, .7, .05), None, .3)
    zvetsi(m, z0, (0, 0), 1.45); z0 = len(m.v)
    # latinská katedrála
    m.sedlo(.95, -.45, .62, .34, .46, .3, .2, (.40, .36, .30)); m.dum(.62, -.52, .19, .19, 1.35, .2, (.40, .36, .30), SNIH, patro=.24, rozestup=.2); m.valec(.62, -.52, 1.35, .12, .0, .42, ZELEN, 8)
    zvetsi(m, z0, (.85, -.45), 1.35)
    # opera se zelenou kupolí
    m.dum(-1.1, .7, .52, .4, .4, .2, (.50, .44, .34), SNIH); m.valec(-1.1, .7, .4, .17, .15, .1, (.50, .44, .34), 10); m.bane(-1.1, .7, .5, .16, ZELEN, 0)
    chram(m, -1.35, -1.15, .5, (.48, .44, .36), ZELEN)
    # Vysoký zámek: kopec s vlajkou
    m.valec(1.35, 1.55, 0, .74, .42, .34, (.12, .17, .16), 14); m.valec(1.35, 1.55, .34, .42, .16, .28, (.40, .45, .52), 14, False, SNIH); m.tyc((1.35, 1.55, .6), (1.35, 1.55, 1.2), .014, OCEL)
    for i in range(16):
        a = i * 2.4; r = .3 + .3 * m.r.random(); m.valec(1.35 + math.cos(a) * r, 1.55 + math.sin(a) * r, .62 - r * .75, .08, 0, .24, (.06, .11, .10), 5)


MESTA = dict(kyjev=kyjev, charkov=charkov, dnipro=dnipro, zaporozi=zaporozi, odesa=odesa, lvov=lvov)


def zvetsi(m, od, stred, k):
    """Zvětší všechno, co přibylo od vrcholu `od`, kolem bodu na zemi."""
    for v in m.v[od:]:
        v.x = stred[0] + (v.x - stred[0]) * k; v.y = stred[1] + (v.y - stred[1]) * k; v.z = .05 + (v.z - .05) * k if v.z > .05 else v.z


def zpracuj(jmeno, sem):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m = Mesto(sem); MESTA[jmeno](m)
    for v in m.v:                                            # z výšky jsou domy vidět skoro shora, proto jsou protažené
        if v.z > .12: v.z = .12 + (v.z - .12) * 1.4
    me = bpy.data.meshes.new(jmeno); me.from_pydata([tuple(v) for v in m.v], [], [f[0] for f in m.f]); me.update()
    ob = bpy.data.objects.new(jmeno, me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    ca = me.color_attributes.new('ao', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = ca
    me.materials.append(bpy.data.materials.new('m'))
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 64
    w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = .9
    sc.render.bake.target = 'VERTEX_COLORS'; bpy.ops.object.bake(type='AO')
    ao = [0.0] * (len(me.loops) * 4); me.color_attributes['ao'].data.foreach_get('color', ao)
    vrch, mapa, ix = [], {}, array.array('H')
    for p, (_, barva, uv, svit) in zip(me.polygons, m.f):
        n = p.normal; idx = []
        for k, li in enumerate(p.loop_indices):
            co = me.vertices[me.loops[li].vertex_index].co; a = max(0, min(1, ao[li * 4]))
            st = 1 if svit > .5 else .30 + .70 * a
            u, v = uv[k] if uv else (0, 0)
            t = (round(co.x, 3), round(co.z, 3), round(-co.y, 3), *(int(round(x * 127)) for x in (n.x, n.z, -n.y)), *(int(round(255 * math.sqrt(min(1, x * st)))) for x in barva), int(round(svit * 255)), u, v)
            j = mapa.get(t)
            if j is None: j = mapa[t] = len(vrch); vrch.append(t)
            idx.append(j)
        for k in range(1, len(idx) - 1): ix.extend((idx[0], idx[k], idx[k + 1]))
    assert len(vrch) < 65536
    mn = [min(v[i] for v in vrch) for i in range(3)]; roz = max(max(v[i] for v in vrch) - mn[i] for i in range(3))
    po, no, ba, uv = array.array('H'), array.array('b'), array.array('B'), array.array('B')
    for v in vrch:
        po.extend(int(round((v[i] - mn[i]) / roz * 65535)) for i in range(3)); no.extend(v[3:6]); ba.extend(v[6:10]); uv.extend(v[10:12])
    b64 = lambda a: base64.b64encode(a.tobytes()).decode()
    cesta = os.path.join(vystup, jmeno + '.json')
    json.dump(dict(od=[round(x, 5) for x in mn], rozsah=round(roz, 5), poloha=b64(po), normala=b64(no), barva=b64(ba), uv=b64(uv), index=b64(ix)), open(cesta, 'w'), separators=(',', ':'))
    print(jmeno, 'troj', len(ix) // 3, 'vrcholy', len(vrch), 'kB', os.path.getsize(cesta) // 1024, flush=True)


for i, j in enumerate(MESTA):
    if not vyber or j in vyber: zpracuj(j, 11 + i)
