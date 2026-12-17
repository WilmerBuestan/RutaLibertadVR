# La calle alrededor de la plaza del museo: casas coloniales quiteñas de uno y dos pisos, una iglesia con su torre,
# veredas de piedra, las calles que salen por las esquinas y las montañas a lo lejos (el Pichincha al oeste).
#
#   blender -b --factory-startup -P scripts/calle-museo.py -- src/data/planta.json public/modelos/calle.glb
#
# Sin luz horneada (sería mucha imagen): la app la ilumina con luces simples (Lambert, barato en las gafas).
# Los colores de las casas son materiales con nombre (casa-blanca, casa-ocre...): la app les pone la textura de cal
# teñida. UV en metros, como el edificio. Mismos ejes que la app: x al este, z al sur; en Blender y = -z.
import bpy, bmesh, json, math, random, sys
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
entrada, salida = args[:2]
P = json.load(open(entrada, encoding='utf-8'))
bpy.ops.wm.read_factory_settings(use_empty=True)
PISO = -P['gradas']['alto']  # la plaza está 60 cm bajo el piso del museo
azar = random.Random(1809)

MATERIALES = ['casa-blanca', 'casa-crema', 'casa-ocre', 'casa-azul', 'piedra', 'sillar', 'tejas', 'viga', 'madera-azul',
              'madera-verde', 'hierro', 'vidrio', 'planta', 'flor', 'empedrado', 'monte', 'campo']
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

    def faldon(self, pts, mat_abajo='viga'):
        arriba = cara([V(*self.p(*q)) for q in pts], 'tejas')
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


# La plaza (scripts/edificio-museo.py) va de x -40 a 40 y de z -30 a 50. Las casas quedan a su borde y dejan calles
# de 7 m en las esquinas. Fachadas: norte en z = -30, sur en z = 50, oeste en x = -40, este en x = 40.
X, ZN, ZS = 40, -30, 50
CALLE = 7
hilera(Marco(-X + CALLE, ZN, 1, 0), 0, 2 * X - 2 * CALLE, iglesia_en=(2 * X - 2 * CALLE) / 2 - 8)  # norte, mira al sur
hilera(Marco(X - CALLE, ZS, -1, 0), 0, 2 * X - 2 * CALLE)  # sur, mira al norte
hilera(Marco(-X, ZS - CALLE, 0, -1), 0, ZS - ZN - 2 * CALLE)  # oeste, mira al este
hilera(Marco(X, ZN + CALLE, 0, 1), 0, ZS - ZN - 2 * CALLE)  # este, mira al oeste

# Suelo: calles empedradas alrededor de la plaza y campo más allá
def plano(x0, x1, z0, z1, h, mat):
    f = cara([V(x0, h, z0), V(x0, h, z1), V(x1, h, z1), V(x1, h, z0)], mat)
    if f.normal.z < 0:
        f.normal_flip()


M = 25  # ancho del borde empedrado fuera de la plaza
plano(-X - M, X + M, ZN - M, ZN, PISO, 'empedrado')
plano(-X - M, X + M, ZS, ZS + M, PISO, 'empedrado')
plano(-X - M, -X, ZN, ZS, PISO, 'empedrado')
plano(X, X + M, ZN, ZS, PISO, 'empedrado')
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
