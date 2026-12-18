# Modelo del edificio del museo a partir de src/data/planta.json (scripts/planta-museo.py), con la luz horneada.
#
#   blender -b --factory-startup -P scripts/edificio-museo.py -- src/data/planta.json public/modelos/edificio.glb \
#       public/modelos/edificio-luz.png [muestras]
#
# Etapa 2 (materiales coloniales):
#  - muros de cal con zócalo almagre, arcos de medio punto en pasos, portón y ventanas, ventanas con reja de hierro;
#  - piso de barro cocido en la rotonda, el vestíbulo y los pasos; de madera en las alas;
#  - techos de tablas con vigas; cúpula con nervios, cornisa y linterna; columnas de piedra con basa y capitel;
#  - el edificio sobre una plataforma de piedra, con gradas, en una plaza empedrada.
# Cada material tiene nombre; la app le pone su textura (public/texturas/museo/). Las UV de la textura van en metros.
#
# Luz horneada: Cycles calcula una vez la luz del sol, el cielo, la linterna y las lámparas del plano eléctrico (con
# rebotes y sombras) y la guarda en una imagen (segunda capa de UV, "luz"). En las gafas no se calcula ninguna luz:
# solo se pinta, así que se ve real y corre liviano.
#
# Ejes: la planta usa los de la app (x al este, z al sur). En Blender, y = -z y la altura es z; al exportar a glTF
# vuelve a quedar como en la app.
import bpy, bmesh, json, math, os, sys
import numpy as np
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index('--') + 1:]
entrada, salida, salida_luz = args[:3]
MUESTRAS = int(args[3]) if len(args) > 3 else 96
P = json.load(open(entrada, encoding='utf-8'))
AMB = json.load(open(os.path.join(os.path.dirname(entrada), 'ambiente.json'), encoding='utf-8'))
bpy.ops.wm.read_factory_settings(use_empty=True)

PLATAFORMA = P['gradas']['alto']  # el piso del museo está 60 cm sobre la plaza

# Color medio de cada textura (para que los rebotes de luz tengan el color correcto al hornear)
COLORES = {
    'cal': (0.80, 0.77, 0.70),
    'almagre': (0.42, 0.15, 0.10),
    'sillar': (0.62, 0.56, 0.46),
    'barro': (0.42, 0.18, 0.11),
    'madera': (0.40, 0.26, 0.15),
    'viga': (0.16, 0.12, 0.08),
    'cupula': (0.86, 0.83, 0.76),
    'hierro': (0.05, 0.05, 0.05),
    'cielo': (0.75, 0.86, 0.95),
    # etapa 4: el exterior
    'piedra': (0.50, 0.47, 0.42),
    'tejas': (0.48, 0.22, 0.13),
    'planta': (0.20, 0.36, 0.12),
    'flor': (0.75, 0.15, 0.20),
    # las Galerías con el estilo del Salón de época (texturas de scripts/estilo-salon-texturas.py)
    'salon-pared': (0.62, 0.60, 0.52),
    'salon-piso': (0.60, 0.56, 0.50),
    'salon-techo': (0.90, 0.88, 0.84),
}
MATS = {}
for n, c in COLORES.items():
    m = bpy.data.materials.new(n)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*c, 1)
    bsdf.inputs['Roughness'].default_value = 0.9
    if n == 'cielo':
        # la luz que entra por la linterna: la del cielo a esa hora
        bsdf.inputs['Emission Color'].default_value = (*AMB['colorCielo'], 1)
        bsdf.inputs['Emission Strength'].default_value = 6.0 * AMB['fuerzaCielo'] / 0.8
    MATS[n] = m
indice = {n: i for i, n in enumerate(MATS)}

bm = bmesh.new()
V = lambda x, z, h: bm.verts.new((x, -z, h))  # app (x, alto, z) -> Blender (x, -z, alto)


def cara(vs, mat):
    f = bm.faces.new(vs)
    f.material_index = indice[mat]
    f.normal_update()  # una cara nueva no trae su normal calculada
    return f


def solido(caras):
    """Normales hacia afuera en un sólido cerrado"""
    bmesh.ops.recalc_face_normals(bm, faces=caras)


def prisma(perfil, origen, u, n, grosor, mat):
    """Extruye un polígono (t, h) del plano de un muro: origen + u·t + altura h, con grosor a lo largo de n"""
    g = grosor / 2
    def p(t, h, s):
        return V(origen[0] + u[0] * t + n[0] * s, origen[1] + u[1] * t + n[1] * s, h)
    a = [p(t, h, g) for t, h in perfil]
    b = [p(t, h, -g) for t, h in perfil]
    cs = [cara(a, mat), cara(list(reversed(b)), mat)]
    k = len(perfil)
    for i in range(k):
        j = (i + 1) % k
        cs.append(cara([a[i], b[i], b[j], a[j]], mat))
    solido(cs)


def barra(p0, p1, ancho, alto, mat):
    """Bloque entre dos puntos 3D de la app (x, alto, z)"""
    a, b = Vector((p0[0], -p0[2], p0[1])), Vector((p1[0], -p1[2], p1[1]))
    d = (b - a).normalized()
    lado = d.cross(Vector((0, 0, 1)))
    if lado.length < 1e-3:
        lado = Vector((1, 0, 0))
    lado.normalize()
    arriba = lado.cross(d).normalized()
    esq = []
    for q in (a, b):
        for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            esq.append(bm.verts.new(q + lado * sx * ancho / 2 + arriba * sy * alto / 2))
    cs = [cara(esq[0:4], mat), cara(esq[4:8], mat)]
    for i in range(4):
        j = (i + 1) % 4
        cs.append(cara([esq[i], esq[j], esq[4 + j], esq[4 + i]], mat))
    solido(cs)


def cilindro(x, z, r, h0, h1, mat, lados=16, r1=None):
    r1 = r if r1 is None else r1
    abajo = [V(x + r * math.cos(2 * math.pi * k / lados), z + r * math.sin(2 * math.pi * k / lados), h0) for k in range(lados)]
    arriba = [V(x + r1 * math.cos(2 * math.pi * k / lados), z + r1 * math.sin(2 * math.pi * k / lados), h1) for k in range(lados)]
    cs = [cara(abajo, mat), cara(arriba, mat)]
    for k in range(lados):
        j = (k + 1) % lados
        cs.append(cara([abajo[k], abajo[j], arriba[j], arriba[k]], mat))
    solido(cs)


# ---- Muros: trozos llenos, lo de abajo y arriba de cada vano (con arco de medio punto) y zócalo almagre ----
ZOCALO = 0.9
for m in P['muros']:
    (x0, z0), (x1, z1) = m['de'], m['a']
    L = math.hypot(x1 - x0, z1 - z0)
    u = ((x1 - x0) / L, (z1 - z0) / L)
    n = (-u[1], u[0])
    G = m['grosor']
    tope = m['alto']
    def lleno(t0, t1, h0, h1, zocalo=True):
        if t1 - t0 < 1e-3 or h1 - h0 < 1e-3:
            return
        # lo de bajo el piso va aparte: si fuera una sola cara, su oscuridad se correría hacia arriba en la luz horneada
        for c0, c1 in ((h0, min(h1, 0)), (max(h0, 0), h1)):
            if c1 - c0 > 1e-3:
                prisma([(t0, c0), (t1, c0), (t1, c1), (t0, c1)], (x0, z0), u, n, G, 'cal')
        if zocalo and h0 < ZOCALO:
            # zócalo pintado: una lámina un poco más gruesa que el muro, hasta 90 cm
            # 1,5 cm más largo por cada punta: si terminara donde el muro, las dos puntas quedarían en el mismo plano
            e0, e1 = t0 - 0.015, t1 + 0.015
            prisma([(e0, max(h0, 0)), (e1, max(h0, 0)), (e1, min(h1, ZOCALO)), (e0, min(h1, ZOCALO))], (x0, z0), u, n,
                   G + 0.03, 'almagre')
    corte = 0.0
    for v in sorted(m['vanos'], key=lambda v: v['d']):
        a, b = v['d'] - v['ancho'] / 2, v['d'] + v['ancho'] / 2
        lleno(corte, a, -PLATAFORMA, tope)
        desde = v.get('desde', 0)
        lleno(a, b, -PLATAFORMA, desde, zocalo=desde > 0)
        if v.get('arco'):
            r = v['ancho'] / 2
            arranque = v['alto'] - r
            arco = [(a + r - r * math.cos(math.pi * k / 16), arranque + r * math.sin(math.pi * k / 16)) for k in range(17)]
            prisma([(a, tope), (a, arranque)] + arco[1:-1] + [(b, arranque), (b, tope)], (x0, z0), u, n, G, 'cal')
        else:
            lleno(a, b, v['alto'], tope, zocalo=False)
        if desde > 0:
            # alféizar de piedra y reja de hierro, en medio del muro
            punto = lambda t, h, s=0: [x0 + u[0] * t + n[0] * s, h, z0 + u[1] * t + n[1] * s]
            prisma([(a - 0.08, desde - 0.08), (b + 0.08, desde - 0.08), (b + 0.08, desde), (a - 0.08, desde)], (x0, z0), u, n,
                   G + 0.16, 'sillar')
            fin = v['alto'] - (v['ancho'] / 2 if v.get('arco') else 0)
            barrotes = max(3, int(v['ancho'] / 0.16))
            for k in range(1, barrotes):
                t = a + v['ancho'] * k / barrotes
                barra(punto(t, desde), punto(t, fin + 0.05), 0.025, 0.025, 'hierro')
            for h in (desde + (fin - desde) * 0.33, desde + (fin - desde) * 0.66):
                barra(punto(a, h), punto(b, h), 0.02, 0.04, 'hierro')
        corte = b
    lleno(corte, L, -PLATAFORMA, tope)

# ---- Pisos, techos y vigas ----
PISO = {'rotonda': 'barro', 'vestibulo': 'barro', 'galerias': 'salon-piso', 'armeria': 'madera'}
TECHO = {'galerias': 'salon-techo'}  # las Galerías llevan techo liso y claro, como el salón; las otras, tablas y vigas
for s in P['salas']:
    piso = cara([V(x, z, 0) for x, z in s['puntos']], PISO.get(s['nombre'], 'barro'))
    if piso.normal.z < 0:
        piso.normal_flip()
    if s['techo']:
        t = cara([V(x, z, s['techo']) for x, z in s['puntos']], TECHO.get(s['nombre'], 'viga'))
        if t.normal.z > 0:
            t.normal_flip()
        if s['nombre'] in ('vestibulo', 'armeria'):
            xs = [p[0] for p in s['puntos']]
            zs = [p[1] for p in s['puntos']]
            z = min(zs) + 0.5
            while z < max(zs) - 0.3:
                barra([min(xs), s['techo'] - 0.14, z], [max(xs), s['techo'] - 0.14, z], 0.2, 0.28, 'viga')
                z += 1.0

# ---- Rotonda: cúpula con nervios, cornisa, linterna; columnas y pedestal ----
R = P['rotonda']
r0 = R['apotema'] / math.cos(math.pi / 8)
H, RL, base = R['cupula'], R['linterna'], R['tambor']
fin = math.acos(RL / r0)
ang = lambda k: -math.pi / 2 + math.pi / 8 + k * math.pi / 4
anillos = []
N = 12
for i in range(N + 1):
    phi = fin * i / N
    r = r0 * math.cos(phi)
    h = base + H * math.sin(phi) / math.sin(fin)
    anillos.append([(r * math.cos(ang(k)), h, r * math.sin(ang(k))) for k in range(8)])
cupula = []
for i in range(N):
    for k in range(8):
        j = (k + 1) % 8
        vs = [V(p[0], p[2], p[1]) for p in (anillos[i][k], anillos[i][j], anillos[i + 1][j], anillos[i + 1][k])]
        cupula.append(cara(vs, 'cupula'))
for f in cupula:  # que se vea desde adentro
    c = f.calc_center_median()
    if f.normal.x * c.x + f.normal.y * c.y + f.normal.z * (c.z - base) > 0:
        f.normal_flip()
# por fuera: la misma cúpula un poco más grande, mirando afuera
afuera = []
for i in range(N):
    for k in range(8):
        j = (k + 1) % 8
        e = lambda p: V(p[0] * 1.04, p[2] * 1.04, p[1] + 0.2)
        afuera.append(cara([e(p) for p in (anillos[i][k], anillos[i][j], anillos[i + 1][j], anillos[i + 1][k])], 'cupula'))
for f in afuera:
    c = f.calc_center_median()
    if f.normal.x * c.x + f.normal.y * c.y + f.normal.z * (c.z - base) < 0:
        f.normal_flip()
# nervios en las aristas
for k in range(8):
    for i in range(N):
        a, b = anillos[i][k], anillos[i + 1][k]
        e = lambda p: [p[0] * 0.985, p[1], p[2] * 0.985]
        barra(e(a), e(b), 0.22, 0.12, 'sillar')
# cornisa en el arranque de la cúpula
for k in range(8):
    j = (k + 1) % 8
    a = [anillos[0][k][0] * 0.985, base - 0.15, anillos[0][k][2] * 0.985]
    b = [anillos[0][j][0] * 0.985, base - 0.15, anillos[0][j][2] * 0.985]
    barra(a, b, 0.35, 0.3, 'sillar')
# linterna: ocho ventanas de cielo y una tapa
techo_cupula = base + H
alto_linterna = 2.2
for k in range(8):
    j = (k + 1) % 8
    p, q = anillos[-1][k], anillos[-1][j]
    f = cara([V(p[0], p[2], techo_cupula), V(q[0], q[2], techo_cupula), V(q[0], q[2], techo_cupula + alto_linterna),
              V(p[0], p[2], techo_cupula + alto_linterna)], 'cielo')
    c = f.calc_center_median()
    if f.normal.x * c.x + f.normal.y * c.y > 0:
        f.normal_flip()
    barra([p[0], techo_cupula, p[2]], [p[0], techo_cupula + alto_linterna, p[2]], 0.18, 0.18, 'sillar')
tapa = cara([V(p[0], p[2], techo_cupula + alto_linterna) for p in anillos[-1]], 'cupula')
if tapa.normal.z > 0:
    tapa.normal_flip()
cilindro(0, 0, RL * 1.1, techo_cupula + alto_linterna + 0.01, techo_cupula + alto_linterna + 0.9, 'cupula', 8, 0.05)

for x, z in P['columnas']['puntos']:
    rc = P['columnas']['radio']
    cilindro(x, z, rc + 0.14, 0, 0.35, 'sillar')  # basa
    cilindro(x, z, rc, 0.35, base - 0.5, 'sillar')  # fuste
    cilindro(x, z, rc, base - 0.5, base - 0.2, 'sillar', 16, rc + 0.18)  # capitel
    barra([x - 0.55, base - 0.1, z], [x + 0.55, base - 0.1, z], 1.1, 0.2, 'sillar')  # ábaco
pd = P['pedestal']
cilindro(pd['x'], pd['z'], pd['radio'] + 0.35, 0, 0.18, 'sillar', 8)
cilindro(pd['x'], pd['z'], pd['radio'], 0.18, 1.0, 'sillar', 8)

# ---- Plataforma y gradas ----
g = P['gradas']
escalones = 4
# cada escalón es un bloque desde la plataforma: el de arriba es el más corto, así no se tapan entre ellos
for i in range(escalones):
    z0, z1 = g['z0'] - 0.05, g['z0'] + (g['z1'] - g['z0']) * (i + 1) / escalones
    h = -PLATAFORMA * i / escalones
    a = [V(g['x0'], z0, -PLATAFORMA), V(g['x1'], z0, -PLATAFORMA), V(g['x1'], z1, -PLATAFORMA), V(g['x0'], z1, -PLATAFORMA)]
    b = [V(g['x0'], z0, h), V(g['x1'], z0, h), V(g['x1'], z1, h), V(g['x0'], z1, h)]
    cs = [cara(a, 'sillar'), cara(b, 'sillar')] + [cara([a[i2], a[(i2 + 1) % 4], b[(i2 + 1) % 4], b[i2]], 'sillar') for i2 in range(4)]
    solido(cs)

# ---- Exterior (etapa 4): fachada de piedra, tejados de teja, balcón, macetas y el portón abierto ----
def punto_en(x, z, pts):
    """¿(x, z) está dentro del polígono pts?"""
    adentro = False
    for i in range(len(pts)):
        (x0, z0), (x1, z1) = pts[i - 1], pts[i]
        if (z0 > z) != (z1 > z) and x < x0 + (z - z0) * (x1 - x0) / (z1 - z0):
            adentro = not adentro
    return adentro


def dentro(x, z, h):
    """¿El punto (ejes de la app) está dentro de alguna sala y bajo su techo?"""
    for sala in P['salas']:
        if sala['techo'] and h > sala['techo'] + 0.01:
            continue
        if punto_en(x, z, sala['puntos']):
            return True
    return False


def bola(x, h, z, r, mat, sub=1):
    res = bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r, matrix=Matrix.Translation((x, -z, h)))
    for f in {f for v in res['verts'] for f in v.link_faces}:
        f.material_index = indice[mat]
        f.normal_update()


def maceta(x, h, z, ux, uz, largo, k=0):
    """Jardinera de barro con matas y flores, a lo largo de (ux, uz)"""
    barra([x - ux * largo / 2, h + 0.1, z - uz * largo / 2], [x + ux * largo / 2, h + 0.1, z + uz * largo / 2], 0.24, 0.2, 'barro')
    n = max(2, int(largo / 0.32))
    for i in range(n):
        t = (i + 0.5) / n - 0.5
        px, pz = x + ux * largo * t, z + uz * largo * t
        bola(px, h + 0.3, pz, 0.15 + 0.03 * ((i + k) % 2), 'planta')
        bola(px + 0.05, h + 0.42, pz - 0.04, 0.05, 'flor', 0)


# Tejados: cada faldón es una cara de tejas arriba y otra de madera abajo (el alero). Se guardan para darles UV
# a lo largo del alero, así las hileras de tejas quedan horizontales.
faldones = []
ALERO = 0.6
GROSOR_TEJADO = 0.12


def faldon(pts):
    """pts: esquinas (x, h, z) de la cara de arriba, en orden; la primera arista es el alero"""
    arriba = cara([V(x, z, h) for x, h, z in pts], 'tejas')
    if arriba.normal.z < 0:
        arriba.normal_flip()
    abajo = cara([V(x, z, h - GROSOR_TEJADO) for x, h, z in pts], 'viga')
    if abajo.normal.z > 0:
        abajo.normal_flip()
    (ax, _, az), (bx, _, bz) = pts[0], pts[1]
    e = Vector((bx - ax, -(bz - az), 0)).normalized()
    faldones.append((arriba, e))


def tejado_a_cuatro_aguas(x0, x1, z0, z1, alero_h, pendiente):
    x0, x1, z0, z1 = x0 - ALERO, x1 + ALERO, z0 - ALERO, z1 + ALERO
    w, d = x1 - x0, z1 - z0
    t = math.tan(math.radians(pendiente))
    if w >= d:
        m = d / 2
        cima = alero_h + m * t
        r1, r2 = (x0 + m, cima, z0 + m), (x1 - m, cima, z0 + m)
        faldon([(x0, alero_h, z0), (x1, alero_h, z0), r2, r1])
        faldon([(x1, alero_h, z1), (x0, alero_h, z1), r1, r2])
        faldon([(x0, alero_h, z1), (x0, alero_h, z0), r1])
        faldon([(x1, alero_h, z0), (x1, alero_h, z1), r2])
    else:
        m = w / 2
        cima = alero_h + m * t
        r1, r2 = (x0 + m, cima, z0 + m), (x0 + m, cima, z1 - m)
        faldon([(x1, alero_h, z0), (x1, alero_h, z1), r2, r1])
        faldon([(x0, alero_h, z1), (x0, alero_h, z0), r1, r2])
        faldon([(x0, alero_h, z0), (x1, alero_h, z0), r1])
        faldon([(x1, alero_h, z1), (x0, alero_h, z1), r2])


ALTO = P['altoSala']
for k in ('galerias', 'armeria'):
    b = P[k]
    tejado_a_cuatro_aguas(b['x0'] - 0.6, b['x1'] + 0.6, b['z0'] - 0.3, b['z1'] + 0.3, ALTO - 0.05, 20)
# Vestíbulo: a dos aguas, con la cumbrera de norte a sur. Al sur se esconde tras la fachada alta; al norte, en el tambor
vb = P['vestibulo']
xa, xb = vb['x0'] - 0.6 - ALERO, vb['x1'] + 0.6 + ALERO
xc = (xa + xb) / 2
cima = ALTO - 0.05 + (xc - xa) * math.tan(math.radians(22))
zn, zs = P['rotonda']['apotema'] + 0.4, vb['z1']
faldon([(xa, ALTO - 0.05, zs), (xa, ALTO - 0.05, zn), (xc, cima, zn), (xc, cima, zs)])
faldon([(xb, ALTO - 0.05, zn), (xb, ALTO - 0.05, zs), (xc, cima, zs), (xc, cima, zn)])

# Fachada principal (muro sur del vestíbulo): sube hasta 7,6 m, con tres puertas balconeras y un balcón corrido de madera
FACHADA = 7.6
fz = vb['z1'] + P['grosor'] / 2  # eje del muro
cara_fuera = vb['z1'] + P['grosor']
prisma([(vb['x0'] - 0.6, ALTO), (vb['x1'] + 0.6, ALTO), (vb['x1'] + 0.6, FACHADA), (vb['x0'] - 0.6, FACHADA)],
       (0, fz), (1, 0), (0, 1), P['grosor'], 'cal')
barra([vb['x0'] - 0.85, FACHADA, cara_fuera - 0.3], [vb['x1'] + 0.85, FACHADA, cara_fuera - 0.3], 1.0, 0.3, 'sillar')  # cornisa
barra([vb['x0'] - 0.75, ALTO - 0.1, cara_fuera], [vb['x1'] + 0.75, ALTO - 0.1, cara_fuera], 0.2, 0.18, 'sillar')  # imposta
PISO_BALCON = 5.0
for x in (-3.2, 0, 3.2):
    barra([x, PISO_BALCON, cara_fuera + 0.03], [x, PISO_BALCON + 2.1, cara_fuera + 0.03], 1.1, 0.06, 'viga')  # puerta
    barra([x - 0.65, PISO_BALCON, cara_fuera + 0.05], [x - 0.65, PISO_BALCON + 2.3, cara_fuera + 0.05], 0.2, 0.1, 'sillar')
    barra([x + 0.65, PISO_BALCON, cara_fuera + 0.05], [x + 0.65, PISO_BALCON + 2.3, cara_fuera + 0.05], 0.2, 0.1, 'sillar')
    barra([x - 0.75, PISO_BALCON + 2.35, cara_fuera + 0.06], [x + 0.75, PISO_BALCON + 2.35, cara_fuera + 0.06], 0.14, 0.12, 'sillar')
bx0, bx1, fondo = -4.6, 4.6, 0.9
zb = cara_fuera + fondo
barra([bx0, PISO_BALCON - 0.06, cara_fuera + fondo / 2], [bx1, PISO_BALCON - 0.06, cara_fuera + fondo / 2], fondo, 0.12, 'viga')
x = bx0 + 0.3
while x < bx1:
    barra([x, PISO_BALCON - 0.3, cara_fuera], [x, PISO_BALCON - 0.3, zb - 0.05], 0.14, 0.22, 'viga')  # canes
    x += 1.0
for p0, p1 in (([bx0, 0, zb], [bx1, 0, zb]), ([bx0, 0, cara_fuera], [bx0, 0, zb]), ([bx1, 0, cara_fuera], [bx1, 0, zb])):
    barra([p0[0], PISO_BALCON + 0.95, p0[2]], [p1[0], PISO_BALCON + 0.95, p1[2]], 0.1, 0.08, 'viga')  # pasamanos
    barra([p0[0], PISO_BALCON + 0.08, p0[2]], [p1[0], PISO_BALCON + 0.08, p1[2]], 0.08, 0.06, 'viga')
    L = math.hypot(p1[0] - p0[0], p1[2] - p0[2])
    n = int(L / 0.16)
    for i in range(1, n):
        t = i / n
        q = [p0[0] + (p1[0] - p0[0]) * t, 0, p0[2] + (p1[2] - p0[2]) * t]
        barra([q[0], PISO_BALCON + 0.1, q[2]], [q[0], PISO_BALCON + 0.92, q[2]], 0.04, 0.04, 'viga')  # balaustres
for x in (-1.6, 1.6):
    maceta(x, PISO_BALCON, zb - 0.25, 1, 0, 0.9, 1)

# Jardineras en el alféizar de afuera de cada ventana
for m in P['muros']:
    (x0, z0), (x1, z1) = m['de'], m['a']
    L = math.hypot(x1 - x0, z1 - z0)
    u = ((x1 - x0) / L, (z1 - z0) / L)
    n = (-u[1], u[0])
    for i, v in enumerate(m['vanos']):
        if v.get('desde', 0) <= 0:
            continue
        cx, cz = x0 + u[0] * v['d'], z0 + u[1] * v['d']
        h = v['desde'] + 0.5
        lado = -1 if dentro(cx + n[0], cz + n[1], h) else 1
        if dentro(cx + n[0] * lado, cz + n[1] * lado, h):
            continue
        off = m['grosor'] / 2 + 0.16
        maceta(cx + n[0] * lado * off, v['desde'], cz + n[1] * lado * off, u[0], u[1], v['ancho'] + 0.1, i)

# Portón: dos hojas de madera abiertas hacia adentro, contra el muro
pz = vb['z1'] - 0.08
for sg in (-1, 1):
    barra([sg * 1.25, 1.5, pz], [sg * 2.45, 1.5, pz], 0.08, 3.0, 'viga')

# Los muros de afuera son de piedra: cada cara de cal o almagre que no da a una sala pasa a 'piedra'
for f in bm.faces:
    if f.material_index not in (indice['cal'], indice['almagre']):
        continue
    c = f.calc_center_median()
    if abs(f.normal.z) < 0.5:
        q = c + f.normal * 0.05
        if not dentro(q.x, -q.y, q.z):
            f.material_index = indice['piedra']
    elif f.normal.z > 0.5 and c.z > 3.0:
        f.material_index = indice['piedra']

# Las paredes de las Galerías llevan los paneles celestes con marcos dorados del salón (friso, seda y zócalo)
G = P['galerias']
for f in bm.faces:
    if f.material_index not in (indice['cal'], indice['almagre']):
        continue
    c = f.calc_center_median()
    if f.normal.z < -0.5:
        continue
    q = c + f.normal * 0.05
    if G['x0'] < q.x < G['x1'] and G['z0'] < -q.y < G['z1'] and -0.01 < c.z < P['altoSala'] + 0.01:
        f.material_index = indice['salon-pared']

# ---- UV de las texturas, en metros (proyección según hacia dónde mira cada cara) ----
capa_uv = bm.loops.layers.uv.new('uv')
for f in bm.faces:
    nx, ny, nz = (abs(c) for c in f.normal)
    for l in f.loops:
        x, y, z = l.vert.co
        if nz >= nx and nz >= ny:
            l[capa_uv].uv = (x, y)
        elif nx >= ny:
            l[capa_uv].uv = (y, z)
        else:
            l[capa_uv].uv = (x, z)
# Tejas: u a lo largo del alero, v hacia arriba por el faldón
for f, e in faldones:
    sube = f.normal.cross(e).normalized()
    for l in f.loops:
        l[capa_uv].uv = (l.vert.co.dot(e), l.vert.co.dot(sube))

me = bpy.data.meshes.new('edificio')
bm.to_mesh(me)
bm.free()
for m in MATS.values():
    me.materials.append(m)
ob = bpy.data.objects.new('edificio', me)
bpy.context.scene.collection.objects.link(ob)

# ---- Plaza empedrada (sin luz horneada: es muy grande; la app la aclara sola) ----
bp = bmesh.new()
cs = [bp.verts.new(p) for p in ((-40, 30, -PLATAFORMA), (40, 30, -PLATAFORMA), (40, -50, -PLATAFORMA), (-40, -50, -PLATAFORMA))]
fs = bp.faces.new(cs)
fs.normal_update()
if fs.normal.z < 0:
    fs.normal_flip()
uvp = bp.loops.layers.uv.new('uv')
for l in fs.loops:
    l[uvp].uv = (l.vert.co.x, l.vert.co.y)
mp = bpy.data.meshes.new('plaza')
bp.to_mesh(mp)
bp.free()
mat_plaza = bpy.data.materials.new('empedrado')
mp.materials.append(mat_plaza)
plaza = bpy.data.objects.new('plaza', mp)
bpy.context.scene.collection.objects.link(plaza)

# ---- Segunda capa de UV para la luz, y horneado ----
me.uv_layers.new(name='luz')
me.uv_layers.active = me.uv_layers['luz']
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
# Lightmap Pack: cada cara es una isla, casi sin huecos (smart_project solo usaba ~20 % de la imagen)
bpy.ops.uv.lightmap_pack(PREF_CONTEXT='ALL_FACES', PREF_PACK_IN_ONE=True, PREF_NEW_UVLAYER=False, PREF_BOX_DIV=48,
                         PREF_MARGIN_DIV=0.3)
bpy.ops.object.mode_set(mode='OBJECT')
def _uso():
    t = 0
    for p in me.polygons:
        q = [me.uv_layers['luz'].data[i].uv for i in p.loop_indices]
        t += abs(sum(q[i].x * q[i - 1].y - q[i - 1].x * q[i].y for i in range(len(q)))) / 2
    return t
print('uso de la imagen de luz:', round(_uso(), 3), flush=True)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.object.mode_set(mode='OBJECT')
# El horneado escribe en la capa activa de render: durante el horneado es 'luz'
me.uv_layers['luz'].active_render = True

LADO = 2048
img = bpy.data.images.new('luz', LADO, LADO, float_buffer=True)
for m in MATS.values():
    nodo = m.node_tree.nodes.new('ShaderNodeTexImage')
    nodo.image = img
    uvn = m.node_tree.nodes.new('ShaderNodeUVMap')
    uvn.uv_map = 'luz'
    m.node_tree.links.new(uvn.outputs['UV'], nodo.inputs['Vector'])
    m.node_tree.nodes.active = nodo

# Luces: sol de la mañana de Quito, cielo, y las lámparas del plano eléctrico
# El sol y el cielo salen de src/data/ambiente.json (AMB, la misma hora que usa la app)
sol = bpy.data.lights.new('sol', 'SUN')
sol.energy = AMB['fuerzaSol']
sol.color = AMB['colorSol']
sol.angle = math.radians(2)
so = bpy.data.objects.new('sol', sol)
sx, sy, sz = AMB['sol']  # hacia el sol, en ejes de la app
so.rotation_euler = Vector((sx, -sz, sy)).normalized().to_track_quat('Z', 'Y').to_euler()
bpy.context.scene.collection.objects.link(so)
for i, (x, h, z) in enumerate(P['lamparas']):
    lu = bpy.data.lights.new(f'lampara{i}', 'POINT')
    lu.energy = 260 if h > 5 else 180
    lu.color = (1.0, 0.85, 0.65)
    lu.shadow_soft_size = 0.3
    lo = bpy.data.objects.new(f'lampara{i}', lu)
    lo.location = (x, -z, h)
    bpy.context.scene.collection.objects.link(lo)
mundo = bpy.data.worlds.new('cielo')
mundo.use_nodes = True
mundo.node_tree.nodes['Background'].inputs['Color'].default_value = (*AMB['colorCielo'], 1)
mundo.node_tree.nodes['Background'].inputs['Strength'].default_value = AMB['fuerzaCielo']
bpy.context.scene.world = mundo

esc = bpy.context.scene
esc.render.engine = 'CYCLES'
esc.cycles.device = 'CPU'
esc.cycles.samples = MUESTRAS
esc.cycles.max_bounces = 4
esc.render.bake.margin = 6
plaza.select_set(False)
ob.select_set(True)
bpy.context.view_layer.objects.active = ob
print('horneando la luz…', flush=True)
bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=6, use_clear=True)

# Se guarda a la mitad (para que las partes muy iluminadas no se saturen): la app multiplica por 2
px = np.empty(LADO * LADO * 4, dtype=np.float32)
img.pixels.foreach_get(px)
px = px.reshape(-1, 4)
px[:, :3] *= 0.5
img.pixels.foreach_set(px.ravel())
esc.view_settings.view_transform = 'Standard'
esc.render.image_settings.file_format = 'PNG'
esc.render.image_settings.color_mode = 'RGB'
img.save_render(salida_luz, scene=esc)

me.uv_layers.active = me.uv_layers['uv']
me.uv_layers['uv'].active_render = True

# Sin los nodos de horneado ni las luces en el .glb
for m in MATS.values():
    for nd in [nd for nd in m.node_tree.nodes if nd.type in ('TEX_IMAGE', 'UVMAP')]:
        m.node_tree.nodes.remove(nd)
bpy.ops.object.select_all(action='DESELECT')
ob.select_set(True)
plaza.select_set(True)
bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB', use_selection=True, export_apply=True,
                          export_texcoords=True, export_normals=True)
print('caras:', len(me.polygons), '→', salida, '+', salida_luz)
