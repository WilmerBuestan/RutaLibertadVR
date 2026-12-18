# La Plaza Grande alrededor del museo: al frente (sur) el Palacio de Carondelet; en el centro el Monumento a la
# Independencia (Héroes del 10 de agosto de 1809) con jardines, árboles, faroles y bancas; al este la Catedral
# (muros blancos, portada de piedra con cúpula verde, escalinata redonda y campanario); al oeste el Palacio
# Arzobispal con sus portales y cafés; casas coloniales; veredas, calles en las esquinas y las montañas (el Pichincha al oeste).
# Es una versión simplificada para la visita, no una copia exacta.
#
#   blender -b --factory-startup -P scripts/calle-museo.py -- src/data/planta.json public/modelos/calle.glb
#
# El trazado sigue la foto satelital de la Plaza Grande: una plaza cuadrada con calles alrededor (entre la plaza y
# cada edificio), jardines en cuña entre caminos en cruz y en diagonal, y un anillo alrededor del monumento.
# Además de calle.glb, escribe src/data/plaza.json con las medidas que usa la app (dónde se camina, obstáculos,
# gradas de la Catedral, caminos de los paseantes y de las carretas). Ese archivo no se edita a mano.
#
# Sin luz horneada (sería mucha imagen): la app la ilumina con luces simples (Lambert, barato en las gafas).
# Los colores de las casas son materiales con nombre (casa-blanca, casa-ocre...): la app les pone la textura de cal
# teñida. UV en metros, como el edificio. Mismos ejes que la app: x al este, z al sur; en Blender y = -z.
import bpy, bmesh, json, math, os, random, sys
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
entrada, salida = args[:2]
P = json.load(open(entrada, encoding='utf-8'))
bpy.ops.wm.read_factory_settings(use_empty=True)
PISO = -P['gradas']['alto']  # la plaza está 60 cm bajo el piso del museo
azar = random.Random(1809)

MATERIALES = ['casa-blanca', 'casa-crema', 'casa-ocre', 'casa-azul', 'piedra', 'sillar', 'tejas', 'viga', 'madera-azul',
              'madera-verde', 'hierro', 'vidrio', 'planta', 'flor', 'empedrado', 'monte', 'campo',
              # Plaza Grande: monumento, palacio, jardines y bandera
              'marmol', 'bronce', 'cesped', 'seto', 'tronco', 'hoja', 'luz', 'bandera-amarillo', 'bandera-azul',
              'bandera-rojo',
              # Catedral: teja gris, piedra andesita oscura y cúpulas de azulejo verde
              'tejas-gris', 'piedra-oscura', 'cupula-verde',
              # Palacio Arzobispal: la sombra de los portales; cafés: las sombrillas
              'sombra', 'lona',
              # calles alrededor de la plaza (adoquín de andesita) y losas de la plaza
              'calzada', 'losa']
indice = {n: i for i, n in enumerate(MATERIALES)}
bm = bmesh.new()
techos = []  # (cara, alero) para la UV de las tejas


def V(x, h, z):
    return bm.verts.new((x, -z, h))


def cara(vs, mat):
    f = bm.faces.new(vs)
    f.material_index = indice[mat]
    f.normal_update()
    return f


def caja_mundo(esquinas, mat):
    """8 esquinas (x, h, z): las 4 de abajo y las 4 de arriba, en el mismo orden"""
    v = [V(*p) for p in esquinas]
    cs = [cara(v[0:4], mat), cara(v[4:8], mat)] + [cara([v[i], v[(i + 1) % 4], v[4 + (i + 1) % 4], v[4 + i]], mat) for i in range(4)]
    bmesh.ops.recalc_face_normals(bm, faces=cs)


class Marco:
    """Ejes de una casa: t a lo largo de la fachada, h altura, d hacia adentro de la casa (negativo = hacia la plaza)"""

    def __init__(self, x, z, ux, uz):
        self.o, self.u = (x, z), (ux, uz)
        self.n = (uz, -ux)  # hacia adentro de la casa

    def p(self, t, h, d):
        return (self.o[0] + self.u[0] * t + self.n[0] * d, h, self.o[1] + self.u[1] * t + self.n[1] * d)

    def caja(self, t0, t1, h0, h1, d0, d1, mat):
        caja_mundo([self.p(t, h, d) for h in (h0, h1) for t, d in ((t0, d0), (t1, d0), (t1, d1), (t0, d1))], mat)

    def faldon(self, pts, mat_abajo='viga', mat='tejas'):
        arriba = cara([V(*self.p(*q)) for q in pts], mat)
        if arriba.normal.z < 0:
            arriba.normal_flip()
        abajo = cara([V(*self.p(t, h - 0.12, d)) for t, h, d in pts], mat_abajo)
        if abajo.normal.z > 0:
            abajo.normal_flip()
        a, b = self.p(*pts[0]), self.p(*pts[1])
        techos.append((arriba, Vector((b[0] - a[0], -(b[2] - a[2]), 0)).normalized()))


def bola(x, h, z, r, mat):
    res = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r)
    for v in res['verts']:
        v.co += Vector((x, -z, h))
    for f in {f for v in res['verts'] for f in v.link_faces}:
        f.material_index = indice[mat]
        f.normal_update()


def balcon(m, t, h, ancho, madera):
    """Balcón de madera saliente con baranda, en la fachada (d negativo = afuera)"""
    m.caja(t - ancho / 2, t + ancho / 2, h - 0.12, h, -0.75, 0, madera)
    m.caja(t - ancho / 2, t + ancho / 2, h + 0.9, h + 0.98, -0.75, -0.67, madera)
    n = int(ancho / 0.18)
    for i in range(n + 1):
        tt = t - ancho / 2 + ancho * i / n
        m.caja(tt - 0.025, tt + 0.025, h, h + 0.9, -0.73, -0.69, madera)
    for s in (-1, 1):
        m.caja(t + s * ancho / 2 - 0.04, t + s * ancho / 2 + 0.04, h, h + 0.98, -0.75, 0, madera)
    for k in (-0.3, 0.3):
        m.caja(t + k * ancho - 0.06, t + k * ancho + 0.06, h - 0.45, h - 0.12, -0.6, 0, madera)  # canes
    bola(*m.p(t + ancho * 0.3, h + 0.2, -0.45), 0.16, 'planta')
    bola(*m.p(t + ancho * 0.3 + 0.05, h + 0.32, -0.5), 0.06, 'flor')


def ventana_baja(m, t, base):
    m.caja(t - 0.55, t + 0.55, base + 1.0, base + 2.4, -0.02, 0.1, 'vidrio')
    m.caja(t - 0.65, t + 0.65, base + 0.92, base + 1.0, -0.12, 0.05, 'sillar')
    for i in range(1, 6):
        tt = t - 0.55 + 1.1 * i / 6
        m.caja(tt - 0.012, tt + 0.012, base + 1.0, base + 2.4, -0.08, -0.05, 'hierro')


def casa(m, t0, t1, fondo, pisos, color, madera):
    base = PISO
    alto = 4.0 if pisos == 1 else 7.2
    H = base + alto
    m.caja(t0, t1, base, H, 0, fondo, color)
    m.caja(t0, t1, base, base + 0.8, -0.05, 0.02, 'piedra')  # zócalo de piedra
    m.caja(t0 - 0.02, t1 + 0.02, H - 0.25, H, -0.18, 0.02, 'sillar')  # cornisa
    ancho = t1 - t0
    vanos = max(2, int(ancho / 2.4))
    paso = ancho / vanos
    puerta = azar.randrange(vanos)
    for i in range(vanos):
        t = t0 + paso * (i + 0.5)
        if i == puerta:
            m.caja(t - 0.7, t + 0.7, base, base + 2.7, -0.02, 0.1, madera)
            m.caja(t - 0.88, t - 0.7, base, base + 2.9, -0.1, 0.02, 'sillar')
            m.caja(t + 0.7, t + 0.88, base, base + 2.9, -0.1, 0.02, 'sillar')
            m.caja(t - 0.88, t + 0.88, base + 2.7, base + 2.9, -0.1, 0.02, 'sillar')
        else:
            ventana_baja(m, t, base)
        if pisos == 2:
            m.caja(t - 0.55, t + 0.55, base + 4.2, base + 6.4, -0.02, 0.1, madera)  # puerta balconera
            balcon(m, t, base + 4.2, 1.6, madera)
    # tejado a dos aguas, con la cumbrera paralela a la calle
    al, pend = 0.7, math.tan(math.radians(22))
    cima = H + (fondo / 2 + al) * pend
    m.faldon([(t0 - 0.2, H - 0.05, -al), (t1 + 0.2, H - 0.05, -al), (t1 + 0.2, cima, fondo / 2), (t0 - 0.2, cima, fondo / 2)])
    m.faldon([(t1 + 0.2, H - 0.05, fondo + al), (t0 - 0.2, H - 0.05, fondo + al), (t0 - 0.2, cima, fondo / 2), (t1 + 0.2, cima, fondo / 2)])
    for t in (t0, t1):  # hastiales
        cara([V(*m.p(t, H, 0)), V(*m.p(t, H, fondo)), V(*m.p(t, cima - 0.1, fondo / 2))], color)


def iglesia(m, t0, t1, fondo):
    base = PISO
    H = base + 11
    tc = (t0 + t1) / 2
    m.caja(t0, t1, base, H, 0, fondo, 'casa-blanca')
    m.caja(t0, t1, base, base + 1.0, -0.06, 0.02, 'piedra')
    m.caja(tc - 2.4, tc + 2.4, base, base + 7.5, -0.35, 0.02, 'sillar')  # portada de piedra
    m.caja(tc - 1.2, tc + 1.2, base, base + 4.6, -0.4, 0.05, 'madera-verde')
    m.caja(tc - 0.9, tc + 0.9, base + 8.0, base + 9.6, -0.05, 0.1, 'vidrio')  # ventana del coro
    m.caja(t0 - 0.1, t1 + 0.1, H - 0.3, H, -0.25, 0.02, 'sillar')
    pend = math.tan(math.radians(25))
    cima = H + (fondo / 2 + 0.6) * pend
    m.faldon([(t0, H - 0.05, -0.6), (t1, H - 0.05, -0.6), (t1, cima, fondo / 2), (t0, cima, fondo / 2)])
    m.faldon([(t1, H - 0.05, fondo + 0.6), (t0, H - 0.05, fondo + 0.6), (t0, cima, fondo / 2), (t1, cima, fondo / 2)])
    # torre del campanario a un lado
    a, b = t1 - 4.2, t1
    m.caja(a, b, base, base + 17, -0.3, 4.2, 'casa-blanca')
    m.caja(a - 0.15, b + 0.15, base + 12.6, base + 13, -0.45, 4.35, 'sillar')
    for t in (a + 2.1,):
        m.caja(t - 0.8, t + 0.8, base + 13.6, base + 16, -0.32, -0.25, 'vidrio')
    m.caja(a - 0.15, b + 0.15, base + 17, base + 17.4, -0.45, 4.35, 'sillar')
    c = m.p((a + b) / 2, base + 21, 1.95)
    esquinas = [m.p(a, base + 17.4, -0.3), m.p(b, base + 17.4, -0.3), m.p(b, base + 17.4, 4.2), m.p(a, base + 17.4, 4.2)]
    for i in range(4):
        f = cara([V(*esquinas[i]), V(*esquinas[(i + 1) % 4]), V(*c)], 'tejas')
        f.normal_update()
        if f.normal.z < 0:
            f.normal_flip()
        e = esquinas[(i + 1) % 4]
        techos.append((f, Vector((e[0] - esquinas[i][0], -(e[2] - esquinas[i][2]), 0)).normalized()))


def hilera(m, t0, t1, fondo=9.0, iglesia_en=None):
    """Casas una junto a otra de t0 a t1 (iglesia_en: t donde va la iglesia, de 16 m)"""
    t = t0
    colores = ['casa-blanca', 'casa-blanca', 'casa-crema', 'casa-ocre', 'casa-azul']
    while t1 - t > 4:
        if iglesia_en is not None and t >= iglesia_en - 0.01:
            iglesia(m, t, t + 16, 20)
            t += 16
            iglesia_en = None
            continue
        ancho = min(t1 - t, azar.uniform(6.5, 10.5))
        if iglesia_en is not None and t + ancho > iglesia_en:
            ancho = iglesia_en - t
        if ancho < 4:
            t += ancho
            continue
        casa(m, t, t + ancho, fondo, 2 if azar.random() < 0.7 else 1, azar.choice(colores), azar.choice(['madera-azul', 'madera-verde', 'viga']))
        t += ancho
    # vereda de losas de piedra delante de la hilera
    m.caja(t0, t1, PISO - 0.05, PISO + 0.15, -2.0, 0, 'piedra')


def cilindro(x, z, r0, r1, h0, h1, mat, lados=12):
    ab = [V(x + r0 * math.cos(2 * math.pi * k / lados), h0, z + r0 * math.sin(2 * math.pi * k / lados)) for k in range(lados)]
    ar = [V(x + r1 * math.cos(2 * math.pi * k / lados), h1, z + r1 * math.sin(2 * math.pi * k / lados)) for k in range(lados)]
    cs = [cara(ab, mat), cara(ar, mat)] + [cara([ab[k], ab[(k + 1) % lados], ar[(k + 1) % lados], ar[k]], mat) for k in range(lados)]
    bmesh.ops.recalc_face_normals(bm, faces=cs)


def caja(x0, x1, h0, h1, z0, z1, mat):
    caja_mundo([(x, h, z) for h in (h0, h1) for x, z in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))], mat)


def elipsoide(x, h, z, rx, ry, rz, mat, sub=1):
    res = bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    for v in res['verts']:
        v.co = Vector((v.co.x * rx + x, v.co.y * rz - z, v.co.z * ry + h))
    for f in {f for v in res['verts'] for f in v.link_faces}:
        f.material_index = indice[mat]
        f.normal_update()


# ---- Medidas de la plaza (como en la foto satelital) ----
# El museo está al norte (sus gradas llegan a z = 23,2). La plaza es un cuadrado de 64 m con el monumento al centro;
# alrededor van las calles: Venezuela (frente al museo), García Moreno (frente al palacio), Chile (frente al
# Palacio Arzobispal) y Espejo (frente a la Catedral).
X, ZN = 40, -30  # el palacio va de x -33 a 33 (2X - 2 CALLE); las casas de atrás del museo, en z = -30
CALLE = 7
PLAZA = dict(x0=-32.0, x1=32.0, z0=33.0, z1=97.0)
CX, MZ = 0.0, 65.0  # centro de la plaza y del monumento
FRENTE_PALACIO = 106.5  # borde de la terraza del Palacio de Carondelet
ZS = FRENTE_PALACIO + 5  # fachada del palacio (la terraza sobresale 5 m)
X_OESTE = -42.0  # portales del Palacio Arzobispal (calle Chile de x -38,5 a -32; vereda ancha con cafés)
X_CATEDRAL = 46.0  # fachada de la Catedral; su atrio llega a x = 40 (calle Espejo de 32 a 40)
CAT_Z = (30.0, 104.0)  # largo de la Catedral
ARZ_Z = (33.0, 97.0)  # largo del Palacio Arzobispal
CAFES = [(-40.2, z) for z in (38, 43, 48, 82, 87, 92)]  # mesas con sombrilla bajo el Palacio Arzobispal
R_ANILLO = 13.5  # los jardines empiezan a este radio del monumento (dentro va el camino en anillo)
Q_JARDIN = 27.5  # y terminan a esta distancia del centro (afuera va el paseo que rodea la plaza)
# Las dos fuentes del lado del palacio, una a cada lado del camino del centro (foto satelital de Wilmer). Cada una va en
# un claro redondo abierto hacia el paseo, dentro de los jardines 1 y 2.
FUENTES = {1: (10.0, 89.5), 2: (-10.0, 89.5)}
R_CLARO = 4.0
MEDIO_CAMINO = 2.0  # mitad del ancho de los caminos en cruz y en diagonal

# ---- Palacio de Carondelet (sur), mirando al museo ----
def carondelet():
    L = 2 * X - 2 * CALLE
    m = Marco(X - CALLE, ZS, -1, 0)  # t de este a oeste; d hacia el sur
    b = PISO
    T = 1.4  # terraza elevada sobre la plaza
    m.caja(0, L, b, b + T, -5, 22, 'sillar')
    for tt in (L / 2 - 5, L / 2 + 5):  # escalinatas en los extremos del cuerpo central
        for k in range(4):
            m.caja(tt - 3, tt + 3, b, b + T * (4 - k) / 4, -5 - 1.6 + k * 0.4, -5, 'marmol')
    P1, P2 = b + T + 5.2, b + T + 10.4  # techo de la planta baja y de la alta
    m.caja(0, L, b + T, P2, 3, 20, 'casa-blanca')  # cuerpo
    # planta baja: columnata (galería) y puertas al fondo
    n = int(L / 2.8)
    for i in range(n + 1):
        t = L * i / n
        cx, _, cz = m.p(t, 0, -0.3)
        cilindro(cx, cz, 0.36, 0.36, b + T, b + T + 0.4, 'marmol', 8)
        cilindro(cx, cz, 0.28, 0.24, b + T + 0.4, P1 - 0.35, 'marmol', 10)
        cilindro(cx, cz, 0.26, 0.36, P1 - 0.35, P1, 'marmol', 10)
        if i < n:
            tm = t + L / n / 2
            m.caja(tm - 0.8, tm + 0.8, b + T, b + T + 3.4, 2.95, 3.05, 'vidrio')
    m.caja(-0.2, L + 0.2, P1, P1 + 0.45, -0.8, 3, 'casa-blanca')  # piso de la terraza alta
    # planta alta: balaustrada corrida y puertas balconeras
    m.caja(-0.2, L + 0.2, P1 + 0.45, P1 + 0.6, -0.8, -0.55, 'marmol')
    m.caja(-0.2, L + 0.2, P1 + 1.45, P1 + 1.6, -0.85, -0.5, 'marmol')
    k = int(L / 0.55)
    for i in range(k + 1):
        t = L * i / k
        m.caja(t - 0.07, t + 0.07, P1 + 0.6, P1 + 1.45, -0.74, -0.6, 'marmol')
    for i in range(n):
        tm = L * (i + 0.5) / n
        m.caja(tm - 0.6, tm + 0.6, P1 + 0.45, P1 + 3.4, 2.95, 3.05, 'vidrio')
        m.caja(tm - 0.8, tm + 0.8, P1 + 3.5, P1 + 3.75, 2.8, 3.05, 'sillar')
    m.caja(-0.3, L + 0.3, P2 - 0.4, P2, -0.4, 20.3, 'sillar')  # cornisa
    m.caja(-0.3, L + 0.3, P2, P2 + 0.9, 2.6, 3.0, 'casa-blanca')  # pretil del techo
    m.caja(0, L, P2 - 0.1, P2 + 0.1, 3, 20, 'casa-blanca')  # azotea (techo plano)
    # cuerpo central más alto, con frontón, reloj y la bandera
    c0, c1 = L / 2 - 6, L / 2 + 6
    H = P2 + 3.6
    m.caja(c0, c1, P2, H, 2.6, 12, 'casa-blanca')
    m.caja(c0 - 0.3, c1 + 0.3, H - 0.35, H, 2.3, 12, 'sillar')
    ap = H + 2.6
    cara([V(*m.p(c0 - 0.3, H, 2.4)), V(*m.p(c1 + 0.3, H, 2.4)), V(*m.p(L / 2, ap, 2.4))], 'casa-blanca')
    cara([V(*m.p(c1 + 0.3, H, 12)), V(*m.p(c0 - 0.3, H, 12)), V(*m.p(L / 2, ap, 12))], 'casa-blanca')
    for (t0, h0), (t1, h1) in (((c0 - 0.3, H), (L / 2, ap)), ((L / 2, ap), (c1 + 0.3, H))):  # remate del frontón
        caja_mundo([m.p(t0, h0, 2.3), m.p(t1, h1, 2.3), m.p(t1, h1, 12), m.p(t0, h0, 12),
                    m.p(t0, h0 + 0.3, 2.3), m.p(t1, h1 + 0.3, 2.3), m.p(t1, h1 + 0.3, 12), m.p(t0, h0 + 0.3, 12)], 'tejas')
    # reloj en el frente del cuerpo central
    rx, ry, rz = m.p(L / 2, P2 + 1.8, 2.52)
    res = bmesh.ops.create_circle(bm, cap_ends=True, segments=24, radius=1.0)
    for v in res['verts']:
        v.co = Vector((v.co.x + rx, -rz, v.co.y + ry))
    for f in {f for v in res['verts'] for f in v.link_faces}:
        f.material_index = indice['vidrio']
    # asta y bandera del Ecuador (amarillo, azul y rojo; el amarillo ocupa la mitad)
    fx, _, fz = m.p(L / 2, 0, 7)
    cilindro(fx, fz, 0.06, 0.04, ap - 1, ap + 6, 'hierro', 6)
    alto_b, largo_b = 1.6, 2.6
    for mat, h0, h1 in (('bandera-amarillo', ap + 6 - alto_b / 2, ap + 6), ('bandera-azul', ap + 6 - alto_b * 0.75, ap + 6 - alto_b / 2),
                        ('bandera-rojo', ap + 6 - alto_b, ap + 6 - alto_b * 0.75)):
        caja(fx + 0.06, fx + 0.06 + largo_b, h0 - 0.2, h1 - 0.2, fz - 0.01, fz + 0.01, mat)


# El Monumento a la Independencia es un modelo aparte (public/modelos/monumento.glb, Monumento.jsx): aquí solo quedan
# sus jardines.


# ---- Jardines alrededor del monumento: cuatro parterres con setos, césped, árboles y palmeras ----
ARBOLES = []  # los árboles de verdad van aparte (public/modelos/arboles.glb, Arboles.jsx): aquí solo se anota dónde


def arbol(x, z, alto, copa):
    ARBOLES.append([round(x, 2), round(z, 2), round(alto, 2), len(ARBOLES) % 3])


def palmera(x, z, alto):
    cilindro(x, z, 0.22, 0.16, PISO, PISO + alto, 'tronco', 6)
    for k in range(7):
        a = 2 * math.pi * k / 7
        dx, dz = math.cos(a), math.sin(a)
        caja_mundo([(x, PISO + alto, z), (x + dx * 2.2 - dz * 0.3, PISO + alto - 0.8, z + dz * 2.2 + dx * 0.3),
                    (x + dx * 2.2 + dz * 0.3, PISO + alto - 0.8, z + dz * 2.2 - dx * 0.3), (x, PISO + alto, z),
                    (x, PISO + alto + 0.08, z), (x + dx * 2.2 - dz * 0.3, PISO + alto - 0.72, z + dz * 2.2 + dx * 0.3),
                    (x + dx * 2.2 + dz * 0.3, PISO + alto - 0.72, z + dz * 2.2 - dx * 0.3), (x, PISO + alto + 0.08, z)], 'hoja')


FAROLES = []


def farol(x, z):
    FAROLES.append([round(x, 2), round(z, 2)])
    cilindro(x, z, 0.2, 0.16, PISO, PISO + 0.5, 'hierro', 8)
    cilindro(x, z, 0.07, 0.06, PISO + 0.5, PISO + 3.6, 'hierro', 6)
    for dx in (-0.45, 0.45):
        caja(x + min(0, dx), x + max(0, dx), PISO + 3.55, PISO + 3.6, z - 0.03, z + 0.03, 'hierro')
        elipsoide(x + dx, PISO + 3.85, z, 0.16, 0.24, 0.16, 'luz', 0)


def banca(x, z, giro):
    m = Marco(x, z, math.cos(giro), math.sin(giro))
    m.caja(-0.9, 0.9, PISO + 0.42, PISO + 0.48, -0.22, 0.22, 'madera-verde')
    m.caja(-0.9, 0.9, PISO + 0.55, PISO + 0.95, 0.2, 0.25, 'madera-verde')
    for t in (-0.75, 0.75):
        m.caja(t - 0.04, t + 0.04, PISO, PISO + 0.95, -0.2, 0.25, 'hierro')


def plano(x0, x1, z0, z1, h, mat):
    f = cara([V(x0, h, z0), V(x0, h, z1), V(x1, h, z1), V(x1, h, z0)], mat)
    if f.normal.z < 0:
        f.normal_flip()


def borde(p0, p1, h0, h1, ancho, mat):
    """Muro bajo de p0 a p1 (x, z), de h0 a h1 de alto"""
    dx, dz = p1[0] - p0[0], p1[1] - p0[1]
    l = math.hypot(dx, dz)
    nx, nz = -dz / l * ancho / 2, dx / l * ancho / 2
    caja_mundo([(p0[0] - nx, h0, p0[1] - nz), (p1[0] - nx, h0, p1[1] - nz), (p1[0] + nx, h0, p1[1] + nz), (p0[0] + nx, h0, p0[1] + nz),
                (p0[0] - nx, h1, p0[1] - nz), (p1[0] - nx, h1, p1[1] - nz), (p1[0] + nx, h1, p1[1] + nz), (p0[0] + nx, h1, p0[1] + nz)], mat)


def cuna(k):
    """Jardín k (0..7) entre dos caminos (uno en cruz y otro en diagonal), del anillo al paseo de afuera.
    Devuelve el contorno (x, z) relativo al centro."""
    a_lo, a_hi = math.radians(45 * k), math.radians(45 * (k + 1))

    def borde_camino(a, signo):
        u = (math.cos(a), math.sin(a))
        n = (-math.sin(a) * signo, math.cos(a) * signo)
        p = lambda s: (s * u[0] + MEDIO_CAMINO * n[0], s * u[1] + MEDIO_CAMINO * n[1])
        s_in = math.sqrt(R_ANILLO ** 2 - MEDIO_CAMINO ** 2)
        s_out = min((math.copysign(Q_JARDIN, u[i]) - MEDIO_CAMINO * n[i]) / u[i] for i in (0, 1) if abs(u[i]) > 1e-9)
        return p(s_in), p(s_out)

    lo_in, lo_out = borde_camino(a_lo, 1)
    hi_in, hi_out = borde_camino(a_hi, -1)
    b0, b1 = math.atan2(hi_in[1], hi_in[0]), math.atan2(lo_in[1], lo_in[0])
    if b1 > b0:
        b1 -= 2 * math.pi
    arco = [(R_ANILLO * math.cos(b0 + (b1 - b0) * i / 6), R_ANILLO * math.sin(b0 + (b1 - b0) * i / 6)) for i in range(1, 6)]
    return [lo_in, lo_out, hi_out, hi_in] + arco


def dentro(pt, poli):
    x, z = pt
    sale = False
    for i in range(len(poli)):
        (x0, z0), (x1, z1) = poli[i], poli[(i + 1) % len(poli)]
        if (z0 > z) != (z1 > z) and x < x0 + (z - z0) * (x1 - x0) / (z1 - z0):
            sale = not sale
    return sale


def lejos_del_borde(pt, poli, d):
    for i in range(len(poli)):
        (x0, z0), (x1, z1) = poli[i], poli[(i + 1) % len(poli)]
        vx, vz = x1 - x0, z1 - z0
        f = max(0, min(1, ((pt[0] - x0) * vx + (pt[1] - z0) * vz) / (vx * vx + vz * vz)))
        if math.hypot(pt[0] - x0 - f * vx, pt[1] - z0 - f * vz) < d:
            return False
    return True


def con_claro(poli, centro):
    """El contorno del jardín con el claro de la fuente recortado en su lado de afuera (de poli[1] a poli[2])"""
    (fx, fz), z = centro, poli[1][1]
    s = math.copysign(1, poli[1][0] - poli[2][0])  # por qué lado entra el recorrido
    a = math.asin((z - fz) / R_CLARO)  # de la boca, por el fondo del claro, a la otra punta de la boca
    n = 14
    arco = [(fx + s * R_CLARO * math.cos(a - (math.pi + 2 * a) * i / n), fz + R_CLARO * math.sin(a - (math.pi + 2 * a) * i / n)) for i in range(n + 1)]
    return poli[:2] + arco + poli[2:]


def apartar(pt, poli, centro, otros):
    """Si un árbol cae en el claro (o muy al borde), lo corre al lugar libre más cercano del jardín"""
    if math.dist(pt, centro) > R_CLARO + 1.0:
        return pt
    libres = [(centro[0] + r_ * math.cos(g), centro[1] + r_ * math.sin(g))
              for r_ in (R_CLARO + 1.3, R_CLARO + 2.5, R_CLARO + 4) for g in (math.radians(5 * i) for i in range(72))]
    libres = [q for q in libres if dentro(q, poli) and lejos_del_borde(q, poli, 1.2) and all(math.dist(q, o) > 3.5 for o in otros)]
    return min(libres, key=lambda q: math.dist(q, pt))


def jardines():
    """Ocho jardines en cuña, con bordillo de piedra, césped, árboles grandes, palmeras, flores y bancas"""
    polis = []
    alto = 0.35
    for k in range(8):
        poli = [(CX + x, MZ + z) for x, z in cuna(k)]
        fuente = FUENTES.get(k)
        corte = con_claro(poli, fuente) if fuente else poli
        polis.append(corte)
        ab = [V(x, PISO, z) for x, z in corte]
        ar = [V(x, PISO + alto, z) for x, z in corte]
        cs = [cara(ab, 'piedra'), cara(ar, 'cesped')]
        cs += [cara([ab[i], ab[(i + 1) % len(corte)], ar[(i + 1) % len(corte)], ar[i]], 'piedra') for i in range(len(corte))]
        bmesh.ops.recalc_face_normals(bm, faces=cs)
        # seto bajo por el lado de afuera
        (x0, z0), (x1, z1) = poli[1], poli[2]
        tramos = [(0.03, 0.97)]
        if fuente:  # el seto se corta en la boca del claro
            f, m = (fuente[0] - x0) / (x1 - x0), (math.sqrt(R_CLARO ** 2 - (z0 - fuente[1]) ** 2) + 0.2) / abs(x1 - x0)
            tramos = [(0.03, f - m), (f + m, 0.97)]
        for f0, f1 in tramos:
            borde((x0 + (x1 - x0) * f0, z0 + (z1 - z0) * f0), (x0 + (x1 - x0) * f1, z0 + (z1 - z0) * f1), PISO + alto, PISO + alto + 0.55, 0.7, 'seto')
        # árboles de copa grande y flores, adentro del jardín
        puestos = []
        intentos = 0
        while len(puestos) < 4 and intentos < 400:
            intentos += 1
            pt = (azar.uniform(min(p[0] for p in poli), max(p[0] for p in poli)), azar.uniform(min(p[1] for p in poli), max(p[1] for p in poli)))
            if dentro(pt, poli) and lejos_del_borde(pt, poli, 2.2) and all(math.hypot(pt[0] - q[0], pt[1] - q[1]) > 4.5 for q in puestos):
                puestos.append(pt)
        if fuente:
            for i, pt in enumerate(puestos):
                puestos[i] = apartar(pt, corte, fuente, puestos[:i] + puestos[i + 1:])
        for i, (x, z) in enumerate(puestos):
            if i == 0 and k % 2 == 0:
                palmera(x, z, 8 + azar.uniform(-1, 1.5))
            else:
                arbol(x, z, azar.uniform(6, 9), azar.uniform(2.2, 3.2))
        for i in range(6):
            pt = (azar.uniform(min(p[0] for p in poli), max(p[0] for p in poli)), azar.uniform(min(p[1] for p in poli), max(p[1] for p in poli)))
            if dentro(pt, poli) and lejos_del_borde(pt, poli, 0.8) and not (fuente and math.dist(pt, fuente) < R_CLARO + 0.8):
                elipsoide(pt[0], PISO + alto + 0.2, pt[1], 0.6, 0.25, 0.6, 'flor' if i % 2 else 'seto', 0)
        # banca de cara al paseo de afuera, en medio del lado de afuera del jardín
        mx, mz = (x0 + x1) / 2, (z0 + z1) / 2
        if fuente:
            mx = math.copysign(18.5, fuente[0])  # a un lado de la boca del claro
        nx, nz = mx - CX, mz - MZ
        nx, nz = (1.0 if abs(nx) > abs(nz) else 0.0) * math.copysign(1, nx), (1.0 if abs(nz) >= abs(nx) else 0.0) * math.copysign(1, nz)
        banca(mx + nx * 1.0, mz + nz * 1.0, math.atan2(nz, nx) - math.pi / 2)
    # bancas en el anillo, mirando al monumento, y faroles
    for k in range(8):
        a = math.radians(45 * k + 22.5)
        banca(CX + math.cos(a) * (R_ANILLO - 0.9), MZ + math.sin(a) * (R_ANILLO - 0.9), a + math.pi / 2)
        farol(CX + math.cos(a) * (R_ANILLO + 1.6), MZ + math.sin(a) * (R_ANILLO + 1.6))
    # faroles en el paseo de afuera
    q = Q_JARDIN + 4.0
    for i in range(9):
        t = -q + 2 * q * i / 8
        if abs(t) < 3:
            continue
        for x, z in ((CX + t, MZ - q), (CX + t, MZ + q), (CX - q, MZ + t), (CX + q, MZ + t)):
            farol(x, z)
    return polis


def calles():
    """Calles de adoquín alrededor de la plaza, bordillo de la plaza, losas y bolardos negros"""
    P_ = PLAZA
    plano(P_['x0'] - 6.5, P_['x1'] + 8, P_['z0'] - 9, P_['z1'] + 9.5, PISO + 0.004, 'calzada')
    plano(P_['x0'], P_['x1'], P_['z0'], P_['z1'], PISO + 0.008, 'losa')
    esq = [(P_['x0'], P_['z0']), (P_['x1'], P_['z0']), (P_['x1'], P_['z1']), (P_['x0'], P_['z1'])]
    for i in range(4):
        borde(esq[i], esq[(i + 1) % 4], PISO, PISO + 0.15, 0.4, 'piedra')
    # bolardos a lo largo del bordillo, menos en la boca de los caminos (mitad de cada lado y esquinas)
    for i in range(4):
        (x0, z0), (x1, z1) = esq[i], esq[(i + 1) % 4]
        l = math.hypot(x1 - x0, z1 - z0)
        for j in range(1, int(l / 2.6)):
            f = j * 2.6 / l
            if abs(f - 0.5) < 0.06 or f < 0.06 or f > 0.94:
                continue
            x, z = x0 + (x1 - x0) * f, z0 + (z1 - z0) * f
            cilindro(x, z, 0.1, 0.08, PISO + 0.15, PISO + 0.95, 'hierro', 6)
            elipsoide(x, PISO + 0.97, z, 0.09, 0.06, 0.09, 'hierro', 0)
    # veredas de piedra frente al palacio y la vereda ancha de los portales del Palacio Arzobispal
    caja(-X + CALLE, X - CALLE, PISO, PISO + 0.15, P_['z1'] + 8, FRENTE_PALACIO, 'piedra')
    caja(X_OESTE, P_['x0'] - 6.5, PISO, PISO + 0.15, ARZ_Z[0] - 2, ARZ_Z[1] + 2, 'piedra')


# ---- Catedral (este), mirando a la plaza: sobre un atrio de piedra, muro blanco con pilastras, techo de teja gris
# con buhardillas, estatuas en la cornisa, portada de piedra con dos arcos y cúpula de azulejo verde, escalinata
# redonda, cúpula grande atrás y campanario blanco en la esquina sur ----
def estatua(x, z, h, alto=1.1):
    caja(x - 0.22, x + 0.22, h, h + 0.35, z - 0.22, z + 0.22, 'marmol')
    cilindro(x, z, 0.2, 0.12, h + 0.35, h + 0.35 + alto * 0.8, 'marmol', 6)
    elipsoide(x, h + 0.35 + alto * 0.88, z, 0.1, 0.12, 0.1, 'marmol', 0)


def medio_disco(m, t, d, r, h0, h1, mat, lados=14):
    """Media rueda hacia la plaza (d negativo), para la escalinata redonda"""
    pts = [(t + r * math.cos(math.pi * k / lados), -r * math.sin(math.pi * k / lados)) for k in range(lados + 1)]
    ab = [V(*m.p(tt, h0, d + dd)) for tt, dd in pts]
    ar = [V(*m.p(tt, h1, d + dd)) for tt, dd in pts]
    cs = [cara(ab, mat), cara(ar, mat), cara([ab[-1], ab[0], ar[0], ar[-1]], mat)]
    cs += [cara([ab[k], ab[k + 1], ar[k + 1], ar[k]], mat) for k in range(lados)]
    bmesh.ops.recalc_face_normals(bm, faces=cs)


def cupula(x, z, h, r, mat='cupula-verde', linterna=True):
    elipsoide(x, h, z, r, r * 0.95, r, mat, 2)
    if linterna:
        cilindro(x, z, r * 0.22, r * 0.22, h + r * 0.85, h + r * 1.3, 'casa-blanca', 8)
        elipsoide(x, h + r * 1.32, z, r * 0.24, r * 0.2, r * 0.24, mat, 1)
        cilindro(x, z, 0.04, 0.04, h + r * 1.45, h + r * 1.85, 'hierro', 4)


def catedral(m, T0, T1):
    TA = 2.2  # atrio sobre la plaza
    base = PISO + TA
    H = base + 10
    F = 20  # fondo del cuerpo
    tp = T0 + 0.65 * (T1 - T0)  # portada (más cerca del palacio)
    tt0 = T1 - 7  # campanario
    # atrio con muro de piedra, baranda y la escalinata redonda frente a la portada
    m.caja(T0, T1, PISO, base, -6, F, 'piedra-oscura')
    for t0, t1 in ((T0, tp - 5.4), (tp + 5.4, T1)):
        n = int((t1 - t0) / 2.2)
        for i in range(n + 1):
            t = t0 + (t1 - t0) * i / n
            m.caja(t - 0.2, t + 0.2, base, base + 1.0, -6, -5.6, 'piedra-oscura')
            bola(*m.p(t, base + 1.15, -5.8), 0.17, 'piedra-oscura')
        m.caja(t0, t1, base + 0.75, base + 0.9, -5.95, -5.65, 'piedra-oscura')
    for k in range(8):
        medio_disco(m, tp, -6, 6.2 - k * 0.42, PISO, PISO + TA * (k + 1) / 8, 'piedra-oscura')
    # cuerpo blanco con zócalo oscuro, pilastras y ventanas altas
    m.caja(T0, tt0, base, H, 0, F, 'casa-blanca')
    m.caja(T0, tt0, base, base + 0.9, -0.08, 0.02, 'piedra-oscura')
    pil = [T0 + 0.6] + [t for t in [T0 + 4.5 + 5.2 * i for i in range(int((T1 - T0) / 5.2) + 1)] if t < tt0 - 1 and abs(t - tp) > 5.6] + [tt0 - 0.6]
    for t in pil:
        m.caja(t - 0.5, t + 0.5, base, H, -0.4, 0, 'casa-blanca')
        m.caja(t - 0.55, t + 0.55, base, base + 1.6, -0.48, 0, 'piedra-oscura')
    for a, b in zip(pil, pil[1:]):
        c = (a + b) / 2
        if abs(c - tp) < 5 or b - a < 2.5:
            continue
        m.caja(c - 0.6, c + 0.6, base + 4.8, base + 6.8, -0.04, 0.1, 'vidrio')
        m.caja(c - 0.8, c + 0.8, base + 6.8, base + 7.1, -0.12, 0.02, 'madera-verde')
        m.caja(c - 0.7, c + 0.7, base + 1.6, base + 3.2, -0.1, 0.02, 'sillar')  # lápida
    # cornisa, baranda verde entre pilares blancos y estatuas sobre cada pilastra
    m.caja(T0 - 0.1, tt0, H - 0.45, H, -0.6, F, 'casa-blanca')
    m.caja(T0, tt0, H, H + 0.75, -0.5, -0.38, 'madera-verde')
    m.caja(T0, tt0, H + 0.75, H + 0.9, -0.55, -0.3, 'casa-blanca')
    for t in pil:
        m.caja(t - 0.32, t + 0.32, H, H + 1.0, -0.6, -0.2, 'casa-blanca')
        x, _, z = m.p(t, 0, -0.4)
        estatua(x, z, H + 1.0)
    # techo de teja gris a dos aguas con buhardillas
    pend = math.tan(math.radians(25))
    cima = H + (F / 2 + 0.3) * pend
    m.faldon([(T0, H + 0.1, -0.3), (tt0, H + 0.1, -0.3), (tt0, cima, F / 2), (T0, cima, F / 2)], mat='tejas-gris')
    m.faldon([(tt0, H + 0.1, F + 0.3), (T0, H + 0.1, F + 0.3), (T0, cima, F / 2), (tt0, cima, F / 2)], mat='tejas-gris')
    cara([V(*m.p(T0, H, 0)), V(*m.p(T0, H, F)), V(*m.p(T0, cima, F / 2))], 'casa-blanca')
    for t in [T0 + 6 + 7.5 * i for i in range(int((T1 - T0) / 7.5))]:
        if t > tt0 - 3:
            break
        h0 = H + 0.4
        m.caja(t - 1.0, t + 1.0, h0, h0 + 2.2, 2.2, 4.6, 'casa-blanca')
        m.caja(t - 0.45, t + 0.45, h0 + 0.9, h0 + 1.9, 2.15, 2.3, 'vidrio')
        m.faldon([(t - 1.2, h0 + 2.2, 4.8), (t - 1.2, h0 + 2.2, 2.0), (t, h0 + 3.0, 2.0), (t, h0 + 3.0, 4.8)], mat='tejas-gris')
        m.faldon([(t + 1.2, h0 + 2.2, 2.0), (t + 1.2, h0 + 2.2, 4.8), (t, h0 + 3.0, 4.8), (t, h0 + 3.0, 2.0)], mat='tejas-gris')
        cara([V(*m.p(t - 1.0, h0 + 2.2, 2.2)), V(*m.p(t + 1.0, h0 + 2.2, 2.2)), V(*m.p(t, h0 + 2.95, 2.2))], 'casa-blanca')
    # portada de piedra con dos arcos, columnas, baranda y su cúpula de azulejo
    m.caja(tp - 5, tp + 5, base, H + 0.6, -2.0, 1, 'piedra-oscura')
    for c in (tp - 2.3, tp + 2.3):
        m.caja(c - 1.3, c + 1.3, base, base + 5.2, -2.05, -1.6, 'vidrio')
        ax, _, az = m.p(c, 0, -2.06)
        res = bmesh.ops.create_circle(bm, cap_ends=True, segments=16, radius=1.3)
        for v in res['verts']:  # medio punto del arco (la mitad de abajo queda tapada)
            # el círculo se para en el plano de la fachada (a lo largo de t)
            v.co = Vector((ax + m.u[0] * v.co.x, -az - m.u[1] * v.co.x, base + 5.2 + v.co.y))
        for f in {f for v in res['verts'] for f in v.link_faces}:
            f.material_index = indice['vidrio']
    for c in (tp - 4.6, tp - 3.9, tp - 0.35, tp + 0.35, tp + 3.9, tp + 4.6):
        x, _, z = m.p(c, 0, -2.3)
        cilindro(x, z, 0.3, 0.3, base, base + 0.8, 'piedra-oscura', 8)
        cilindro(x, z, 0.24, 0.22, base + 0.8, H - 0.5, 'piedra-oscura', 10)
        cilindro(x, z, 0.32, 0.32, H - 0.5, H, 'piedra-oscura', 8)
    m.caja(tp - 5.3, tp + 5.3, H, H + 0.6, -2.5, 1, 'piedra-oscura')
    m.caja(tp - 5.2, tp + 5.2, H + 0.6, H + 1.4, -2.4, -2.2, 'madera-verde')
    for c in (tp - 5, tp + 5):
        x, _, z = m.p(c, 0, -2.3)
        estatua(x, z, H + 0.6)
    x, _, z = m.p(tp, 0, -0.4)
    cilindro(x, z, 2.6, 2.6, H + 0.6, H + 1.8, 'casa-blanca', 16)
    cupula(x, z, H + 1.8, 2.6)
    # cúpula grande sobre el crucero y dos cúpulas pequeñas al norte
    x, _, z = m.p(T0 + 30, 0, 12)
    cilindro(x, z, 4.6, 4.6, H, cima + 2.5, 'casa-blanca', 20)
    cilindro(x, z, 4.8, 4.8, cima + 2.5, cima + 2.8, 'casa-blanca', 20)
    cupula(x, z, cima + 2.8, 4.4)
    for t, d, r in ((T0 + 4, 6, 2.0), (T0 + 7, 15, 2.4)):
        x, _, z = m.p(t, 0, d)
        cilindro(x, z, r, r, H, cima + 0.6, 'casa-blanca', 12)
        cupula(x, z, cima + 0.6, r)
    # campanario blanco: fuste, campanario con arcos, segundo cuerpo, linterna y cruz
    a, b = tt0, T1
    m.caja(a, b, base, base + 15, -1, 6, 'casa-blanca')
    m.caja(a, b, base, base + 0.9, -1.08, 6, 'piedra-oscura')
    m.caja(a - 0.25, b + 0.25, base + 15, base + 15.6, -1.25, 6.25, 'casa-blanca')
    m.caja(a + 0.4, b - 0.4, base + 15.6, base + 21, -0.6, 5.6, 'casa-blanca')
    for c in (a + 1.9, b - 1.9):
        m.caja(c - 0.8, c + 0.8, base + 16.6, base + 20, -0.65, -0.55, 'vidrio')
    m.caja(a + 0.1, b - 0.1, base + 21, base + 21.6, -0.9, 5.9, 'casa-blanca')
    m.caja(a + 1.2, b - 1.2, base + 21.6, base + 26, 0.2, 4.8, 'casa-blanca')
    m.caja((a + b) / 2 - 0.6, (a + b) / 2 + 0.6, base + 22.4, base + 25, 0.15, 0.25, 'vidrio')
    x, _, z = m.p((a + b) / 2, 0, 2.5)
    cilindro(x, z, 2.0, 2.0, base + 26, base + 26.5, 'casa-blanca', 12)
    cilindro(x, z, 1.6, 1.5, base + 26.5, base + 29, 'casa-blanca', 12)
    cupula(x, z, base + 29, 1.6, 'casa-blanca')
    caja(x - 0.05, x + 0.05, base + 31.5, base + 33, z - 0.05, z + 0.05, 'hierro')
    caja(x - 0.05, x + 0.05, base + 32.3, base + 32.4, z - 0.4, z + 0.4, 'hierro')
    for c in (a, b):  # estatuas en las esquinas del campanario
        x, _, z = m.p(c, 0, -1)
        estatua(x, z, base + 15.6, 0.9)



# ---- Palacio Arzobispal (oeste), a la derecha del Palacio de Carondelet: blanco, de dos pisos, con portales de
# arcos abajo, galería de columnas pareadas con balaustrada arriba, pabellones en los extremos con frontón ----
def arco_oscuro(m, t, h0, ancho, alto, d, mat='sombra'):
    """Vano de arco de medio punto (oscuro) pegado a la fachada"""
    m.caja(t - ancho / 2, t + ancho / 2, h0, h0 + alto - ancho / 2, d - 0.02, d + 0.05, mat)
    x, _, z = m.p(t, 0, d - 0.02)
    res = bmesh.ops.create_circle(bm, cap_ends=True, segments=16, radius=ancho / 2)
    for v in res['verts']:
        v.co = Vector((x + m.u[0] * v.co.x, -z - m.u[1] * v.co.x, h0 + alto - ancho / 2 + v.co.y))
    for f in {f for v in res['verts'] for f in v.link_faces}:
        f.material_index = indice[mat]


def arzobispal(m, T0, T1):
    b = PISO
    P1 = b + 5.4  # piso alto
    H = b + 10.8  # cornisa
    F = 14
    pab = 6.5  # ancho de cada pabellón
    m.caja(T0, T1, b, H, 0, F, 'casa-blanca')
    m.caja(T0, T1, b, b + 0.8, -0.06, 0.02, 'piedra-oscura')
    # planta baja: portales de arcos en todo el frente
    n = int((T1 - T0) / 3.6)
    for i in range(n):
        t = T0 + (T1 - T0) * (i + 0.5) / n
        arco_oscuro(m, t, b, 2.3, 4.2, 0)
    for i in range(n + 1):
        t = T0 + (T1 - T0) * i / n
        m.caja(t - 0.35, t + 0.35, b, b + 0.8, -0.18, 0, 'piedra-oscura')
    m.caja(T0, T1, P1 - 0.35, P1, -0.35, 0, 'casa-blanca')  # imposta
    # pabellones de los extremos: ventana con balcón, frontón
    for p0 in (T0, T1 - pab):
        c = p0 + pab / 2
        m.caja(p0, p0 + pab, b, H, -0.6, 0, 'casa-blanca')
        m.caja(c - 0.7, c + 0.7, P1 + 0.6, P1 + 3.2, -0.62, -0.5, 'vidrio')
        m.caja(c - 1.1, c + 1.1, P1 + 0.25, P1 + 0.35, -1.4, -0.6, 'marmol')
        m.caja(c - 1.1, c + 1.1, P1 + 0.35, P1 + 1.3, -1.4, -1.3, 'marmol')
        m.caja(c - 1.0, c + 1.0, P1 + 3.3, P1 + 3.6, -0.75, -0.6, 'marmol')
        top = H + 2.2
        cara([V(*m.p(p0 - 0.1, H, -0.7)), V(*m.p(p0 + pab + 0.1, H, -0.7)), V(*m.p(c, top, -0.7))], 'casa-blanca')
        for (ta, ha), (tb, hb) in (((p0 - 0.2, H), (c, top)), ((c, top), (p0 + pab + 0.2, H))):
            caja_mundo([m.p(ta, ha, -0.8), m.p(tb, hb, -0.8), m.p(tb, hb, 4), m.p(ta, ha, 4),
                        m.p(ta, ha + 0.25, -0.8), m.p(tb, hb + 0.25, -0.8), m.p(tb, hb + 0.25, 4), m.p(ta, ha + 0.25, 4)], 'casa-blanca')
        m.caja(p0 - 0.2, p0 + pab + 0.2, H - 0.4, H, -0.85, 0, 'casa-blanca')
    # planta alta: galería abierta con columnas pareadas y balaustrada (la pared va 2,6 m adentro)
    g0, g1 = T0 + pab, T1 - pab
    m.caja(g0, g1, P1, H - 1.1, -0.3, 2.6, 'sombra')
    m.caja(g0, g1, P1, H - 1.1, 2.55, 2.6, 'casa-blanca')
    k = int((g1 - g0) / 3.6)
    for i in range(k):
        t = g0 + (g1 - g0) * (i + 0.5) / k
        m.caja(t - 0.6, t + 0.6, P1 + 0.3, P1 + 3.0, 2.5, 2.56, 'vidrio')  # puertas al fondo
    for i in range(k + 1):
        t = g0 + (g1 - g0) * i / k
        for dt in (-0.33, 0.33):
            x, _, z = m.p(t + dt, 0, -0.15)
            cilindro(x, z, 0.24, 0.24, P1, P1 + 0.35, 'casa-blanca', 8)
            cilindro(x, z, 0.19, 0.17, P1 + 0.35, H - 1.45, 'casa-blanca', 10)
            cilindro(x, z, 0.26, 0.26, H - 1.45, H - 1.1, 'casa-blanca', 8)
    m.caja(g0, g1, H - 1.1, H, -0.45, 2.6, 'casa-blanca')  # entablamento
    m.caja(g0, g1, P1, P1 + 0.12, -0.35, 2.6, 'casa-blanca')
    m.caja(g0, g1, P1 + 0.95, P1 + 1.07, -0.3, -0.05, 'marmol')
    nb = int((g1 - g0) / 0.32)
    for i in range(nb + 1):
        t = g0 + (g1 - g0) * i / nb
        m.caja(t - 0.05, t + 0.05, P1 + 0.12, P1 + 0.95, -0.22, -0.12, 'marmol')
    for i in range(k):  # macetas con geranios en la baranda
        t = g0 + (g1 - g0) * (i + 0.5) / k
        bola(*m.p(t, P1 + 1.22, -0.17), 0.16, 'planta')
        bola(*m.p(t + 0.06, P1 + 1.34, -0.2), 0.07, 'flor')
    # pretil con jarrones y techo de teja gris
    m.caja(T0, T1, H, H + 0.8, -0.45, -0.25, 'casa-blanca')
    for i in range(int((T1 - T0) / 4) + 1):
        bola(*m.p(T0 + 4 * i, H + 1.0, -0.35), 0.2, 'casa-blanca')
    pend = math.tan(math.radians(22))
    cima = H + (F / 2) * pend
    m.faldon([(T0, H, 0), (T1, H, 0), (T1, cima, F / 2), (T0, cima, F / 2)], mat='tejas-gris')
    m.faldon([(T1, H, F), (T0, H, F), (T0, cima, F / 2), (T1, cima, F / 2)], mat='tejas-gris')
    # banderas en la galería: la del Ecuador y la del Vaticano (amarilla y blanca)
    for t, colores in ((T0 + 18, ('bandera-amarillo', 'bandera-azul', 'bandera-rojo')), (T0 + 30, ('bandera-amarillo', 'casa-blanca'))):
        x, _, z = m.p(t, 0, -0.9)
        cilindro(x, z, 0.03, 0.03, P1 + 1.2, H + 0.6, 'hierro', 4)
        h = H + 0.5
        partes = [0.5, 0.25, 0.25] if len(colores) == 3 else [0.5, 0.5]
        for mat, frac in zip(colores, partes):
            alto = 1.6 * frac
            if len(colores) == 2:  # la del Vaticano es vertical: dos franjas una al lado de la otra
                ta = t + 0.05 + (0 if mat == 'bandera-amarillo' else 1.2)
                m.caja(ta, ta + 1.2, H - 1.4, H + 0.5, -0.92, -0.88, mat)
            else:
                m.caja(t + 0.05, t + 2.4, h - alto, h, -0.92, -0.88, mat)
                h -= alto


# ---- Cafés con sombrillas frente al Palacio Arzobispal ----
def cafe(x, z):
    cilindro(x, z, 0.35, 0.35, PISO + 0.72, PISO + 0.76, 'marmol', 10)
    cilindro(x, z, 0.04, 0.04, PISO, PISO + 0.72, 'hierro', 6)
    for k in range(4):
        a = math.pi / 2 * k + 0.4
        sx, sz = x + math.cos(a) * 0.75, z + math.sin(a) * 0.75
        caja(sx - 0.2, sx + 0.2, PISO + 0.42, PISO + 0.47, sz - 0.2, sz + 0.2, 'madera-verde')
        caja(sx - 0.03, sx + 0.03, PISO, PISO + 0.42, sz - 0.03, sz + 0.03, 'hierro')
        bx, bz = x + math.cos(a) * 0.95, z + math.sin(a) * 0.95
        caja(bx - 0.18 * abs(math.sin(a)) - 0.03, bx + 0.18 * abs(math.sin(a)) + 0.03, PISO + 0.47, PISO + 0.9,
             bz - 0.18 * abs(math.cos(a)) - 0.03, bz + 0.18 * abs(math.cos(a)) + 0.03, 'madera-verde')
    cilindro(x, z, 0.03, 0.03, PISO + 0.76, PISO + 2.5, 'viga', 4)
    cilindro(x, z, 1.5, 0.05, PISO + 2.1, PISO + 2.6, 'lona', 8)
    cilindro(x, z, 1.5, 1.5, PISO + 2.0, PISO + 2.1, 'lona', 8)


carondelet()
POLIS = jardines()
calles()
# Casas detrás del museo (norte)
hilera(Marco(-X + CALLE, ZN, 1, 0), 0, 2 * X - 2 * CALLE)
# Oeste, mira al este: el Palacio Arzobispal frente a la plaza y casas junto al museo
OESTE = Marco(X_OESTE, ARZ_Z[1], 0, -1)  # t de sur a norte
arzobispal(OESTE, 0, ARZ_Z[1] - ARZ_Z[0])
hilera(OESTE, ARZ_Z[1] - ARZ_Z[0] + 7, ARZ_Z[1] - ZN - CALLE)
for x, z in CAFES:
    cafe(x, z)
# Este, mira al oeste: casas junto al museo y la Catedral frente a la plaza
hilera(Marco(-X_OESTE, ZN + CALLE, 0, 1), 0, CAT_Z[0] - 4 - ZN - CALLE)
catedral(Marco(X_CATEDRAL, 0, 0, 1), *CAT_Z)

# ---- Calle Venezuela hacia el Panecillo ----
# Como en la foto de la esquina: la calle sigue al este entre la Catedral (a la derecha, con la placa «Es gloria de
# Quito el descubrimiento del río Amazonas», que pone la app) y casas de dos pisos, y al fondo se ve el Panecillo con
# su Virgen (la Virgen es un modelo aparte: public/modelos/virgen-panecillo.glb, Calle.jsx).
VEN_Z = (24.0, 28.0)  # calzada de la calle (entre las veredas)
VEN_X1 = 170.0  # hasta dónde llegan las casas
hilera(Marco(52.0, VEN_Z[0] - 2, 1, 0), 0, VEN_X1 - 52)  # lado norte: miran al sur
hilera(Marco(VEN_X1, VEN_Z[1] + 2, -1, 0), 0, VEN_X1 - 67)  # lado sur, después de la Catedral: miran al norte
plano(X + 8 + 25, VEN_X1 + 20, VEN_Z[0] - 3, VEN_Z[1] + 3, PISO, 'empedrado')
plano(X, VEN_X1 + 20, VEN_Z[0], VEN_Z[1], PISO + 0.004, 'calzada')
# El Panecillo: una loma redonda con árboles, a unos 230 m (en Quito está más lejos y es más alto; aquí, a escala de
# la vista desde la calle)
PAN = dict(x=232.0, z=26.0, rx=80.0, rz=65.0, alto=44.0, hunde=10.0)
elipsoide(PAN['x'], PISO - PAN['hunde'], PAN['z'], PAN['rx'], PAN['alto'] + PAN['hunde'], PAN['rz'], 'monte', 3)


def alto_panecillo(x, z):
    q = 1 - ((x - PAN['x']) / PAN['rx']) ** 2 - ((z - PAN['z']) / PAN['rz']) ** 2
    return PISO - PAN['hunde'] + (PAN['alto'] + PAN['hunde']) * math.sqrt(max(q, 0))


for k in range(70):
    a, d = azar.uniform(0, 2 * math.pi), math.sqrt(azar.uniform(0.04, 0.8))
    x, z = PAN['x'] + d * PAN['rx'] * math.cos(a), PAN['z'] + d * PAN['rz'] * math.sin(a)
    r = azar.uniform(2.5, 4.5)
    elipsoide(x, alto_panecillo(x, z) + r * 0.4, z, r, r * 0.8, r, 'hoja', 1)

# Suelo: empedrado alrededor y campo más allá

M = 25  # ancho del borde empedrado fuera de la plaza
plano(-X - 8 - M, X + 8 + M, ZN - M, ZS + 22 + M, PISO, 'empedrado')
plano(-400, 400, -400, 400, PISO - 0.08, 'campo')

# Montañas a lo lejos: un anillo con cumbres; el Pichincha, más alto, al oeste
N = 72
anillo_ext, anillo_int = [], []
for k in range(N):
    a = 2 * math.pi * k / N
    oeste = max(0.0, -math.cos(a))  # 1 al oeste (x negativo)
    alto = 25 + 35 * (0.5 + 0.5 * math.sin(5 * a) * math.sin(3 * a + 1)) + 110 * oeste ** 3 + azar.uniform(0, 12)
    r = 260 + azar.uniform(-15, 15)
    anillo_int.append(V(r * math.cos(a), PISO - 0.1, r * math.sin(a)))
    anillo_ext.append(V((r + 90) * math.cos(a), PISO + alto, (r + 90) * math.sin(a)))
for k in range(N):
    j = (k + 1) % N
    f = cara([anillo_int[k], anillo_int[j], anillo_ext[j], anillo_ext[k]], 'monte')
    if f.normal.x * f.calc_center_median().x + f.normal.y * f.calc_center_median().y > 0:
        f.normal_flip()  # que mire al centro

# UV en metros (según hacia dónde mira cada cara); las tejas, a lo largo del alero
capa = bm.loops.layers.uv.new('uv')
for f in bm.faces:
    nx, ny, nz = (abs(c) for c in f.normal)
    for l in f.loops:
        x, y, z = l.vert.co
        l[capa].uv = (x, y) if nz >= nx and nz >= ny else (y, z) if nx >= ny else (x, z)
for f, e in techos:
    sube = f.normal.cross(e).normalized()
    for l in f.loops:
        l[capa].uv = (l.vert.co.dot(e), l.vert.co.dot(sube))

me = bpy.data.meshes.new('calle')
bm.to_mesh(me)
bm.free()
for n in MATERIALES:
    me.materials.append(bpy.data.materials.new(n))
ob = bpy.data.objects.new('calle', me)
bpy.context.scene.collection.objects.link(ob)
ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB', use_selection=True, export_normals=True, export_texcoords=True)
print('caras:', len(me.polygons), '→', salida)

# ---- Medidas para la app (src/data/plaza.json) ----
r = lambda v: round(v, 2)
tp = CAT_Z[0] + 0.65 * (CAT_Z[1] - CAT_Z[0])
q = Q_JARDIN + 2.2  # mitad del paseo de afuera
calle_x = (PLAZA['x0'] - 3.4, PLAZA['x1'] + 4.0)
calle_z = (PLAZA['z0'] - 4.5, PLAZA['z1'] + 4.5)
datos = {
    'nota': 'Lo escribe scripts/calle-museo.py (no editar a mano). Coordenadas de la planta: x al este, z al sur.',
    'piso': PISO,
    'plaza': PLAZA,
    'monumento': {'x': CX, 'z': MZ, 'radio': 8.0},
    'anillo': R_ANILLO - 2.0,
    'paseo': q,
    'caminar': {'x0': X_OESTE + 0.4, 'x1': X_CATEDRAL - 0.4, 'z0': ZN + 1.8, 'z1': FRENTE_PALACIO - 0.4},
    'jardines': [[[r(x), r(z)] for x, z in poli] for poli in POLIS],
    'fuentes': [list(f) for f in FUENTES.values()],
    'cafes': [[x, z] for x, z in CAFES],
    # árboles en los jardines: x, z, alto (m) y cuál de los modelos (0 roble, 1 carpe, 2 acacia); el piso es el césped
    'arboles': ARBOLES, 'cesped': PISO + 0.35,
    'faroles': FAROLES, 'alto_farol': PISO + 3.6,
    'catedral': {'portada': r(tp), 'atrio': X_CATEDRAL - 6, 'muro': X_CATEDRAL, 'z0': CAT_Z[0], 'z1': CAT_Z[1], 'alto': 2.2,
                 'radio': 6.2, 'gradas': 8, 'paso': 0.42},
    # frentes que no se atraviesan: casas del este junto al museo, Palacio Arzobispal y casas del oeste
    'frentes': [[-X_OESTE, ZN + CALLE, -X_OESTE, CAT_Z[0] - 4], [X_OESTE, ZN + CALLE, X_OESTE, ARZ_Z[1]]],
    # la loma del Panecillo y dónde va la Virgen (en la cima)
    'panecillo': {'x': PAN['x'], 'z': PAN['z'], 'cima': r(PISO + PAN['alto'])},
    # la esquina de la Catedral con la calle Venezuela, donde va la placa del río Amazonas
    'placa_amazonas': {'x': X_CATEDRAL + 4.0, 'z': CAT_Z[0], 'h': r(PISO + 2.2 + 3.4)},
    'calles': [[calle_x[0], calle_z[0]], [calle_x[1], calle_z[0]], [calle_x[1], calle_z[1]], [calle_x[0], calle_z[1]]],
}
ruta = os.path.join(os.path.dirname(os.path.abspath(entrada)), 'plaza.json')
with open(ruta, 'w', encoding='utf-8') as f:
    json.dump(datos, f, ensure_ascii=False, indent=1)
    f.write('\n')
print('medidas →', ruta)
