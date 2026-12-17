# Modelo del edificio del museo a partir de src/data/planta.json (scripts/planta-museo.py).
#
#   blender -b --factory-startup -P scripts/edificio-museo.py -- src/data/planta.json public/modelos/edificio.glb
#
# Etapa 1 (bloques): muros con sus vanos, pisos, techos, la cúpula octogonal con su linterna, columnas, pedestal,
# gradas de la entrada y el suelo de afuera. Materiales con nombre (cal, piedra, piso, techo, cupula, cielo, suelo):
# la app puede cambiarlos. Todo va en una sola malla, una parte por material (pocas llamadas de dibujo en las gafas).
# El mismo .glb sirve si algún día se pasa a Unity.
#
# Ejes: la planta usa los de la app (x al este, z al sur). En Blender, y = -z y la altura es z; al exportar a glTF
# vuelve a quedar como en la app.
import bpy, bmesh, json, math, sys

entrada, salida = sys.argv[sys.argv.index('--') + 1:]
P = json.load(open(entrada, encoding='utf-8'))
bpy.ops.wm.read_factory_settings(use_empty=True)

COLORES = {
    'cal': (0.86, 0.82, 0.74),
    'piedra': (0.55, 0.5, 0.44),
    'piso': (0.45, 0.32, 0.2),
    'techo': (0.36, 0.25, 0.16),
    'cupula': (0.9, 0.87, 0.8),
    'cielo': (0.75, 0.86, 0.95),
    'suelo': (0.42, 0.4, 0.36),
}
MATS = {}
for n, c in COLORES.items():
    m = bpy.data.materials.new(n)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*c, 1)
    bsdf.inputs['Roughness'].default_value = 0.9
    if n == 'cielo':
        bsdf.inputs['Emission Color'].default_value = (*c, 1)
        bsdf.inputs['Emission Strength'].default_value = 1.0
    MATS[n] = m

bm = bmesh.new()
indice = {n: i for i, n in enumerate(MATS)}
V = lambda x, z, h: bm.verts.new((x, -z, h))  # app (x, alto, z) -> Blender (x, -z, alto)


def cara(vs, mat, invertir=False):
    if invertir:
        vs = list(reversed(vs))
    f = bm.faces.new(vs)
    f.material_index = indice[mat]
    return f


def caja(p0, p1, grosor, h0, h1, mat):
    """Bloque a lo largo de p0 -> p1 (en el piso), con su grosor y de la altura h0 a h1"""
    dx, dz = p1[0] - p0[0], p1[1] - p0[1]
    L = math.hypot(dx, dz)
    if L < 1e-3 or h1 - h0 < 1e-3:
        return
    nx, nz = -dz / L * grosor / 2, dx / L * grosor / 2
    esq = [(p0[0] + nx, p0[1] + nz), (p1[0] + nx, p1[1] + nz), (p1[0] - nx, p1[1] - nz), (p0[0] - nx, p0[1] - nz)]
    abajo = [V(x, z, h0) for x, z in esq]
    arriba = [V(x, z, h1) for x, z in esq]
    cara(abajo, mat, True)
    cara(arriba, mat)
    for i in range(4):
        j = (i + 1) % 4
        cara([abajo[i], abajo[j], arriba[j], arriba[i]], mat)


# ---- Muros: trozos sólidos entre los vanos, y el dintel encima de cada vano ----
for m in P['muros']:
    (x0, z0), (x1, z1) = m['de'], m['a']
    L = math.hypot(x1 - x0, z1 - z0)
    ux, uz = (x1 - x0) / L, (z1 - z0) / L
    punto = lambda d: (x0 + ux * d, z0 + uz * d)
    corte = 0.0
    for v in sorted(m['vanos'], key=lambda v: v['d']):
        a, b = v['d'] - v['ancho'] / 2, v['d'] + v['ancho'] / 2
        caja(punto(corte), punto(a), m['grosor'], 0, m['alto'], 'cal')
        caja(punto(a), punto(b), m['grosor'], v['alto'], m['alto'], 'cal')
        corte = b
    caja(punto(corte), punto(L), m['grosor'], 0, m['alto'], 'cal')

# ---- Pisos y techos de cada sala ----
for s in P['salas']:
    piso = cara([V(x, z, 0) for x, z in s['puntos']], 'piso')
    if piso.normal.z < 0:
        piso.normal_flip()
    if s['techo']:
        t = cara([V(x, z, s['techo']) for x, z in s['puntos']], 'techo')
        if t.normal.z > 0:
            t.normal_flip()

# ---- Cúpula octogonal sobre el tambor de la rotonda, abierta arriba para la linterna ----
R = P['rotonda']
r0 = R['apotema'] / math.cos(math.pi / 8)  # a los vértices interiores del octógono
H, RL, base = R['cupula'], R['linterna'], R['tambor']
fin = math.acos(RL / r0)  # el anillo de arriba tiene el radio de la linterna
anillos = []
N = 10
for i in range(N + 1):
    phi = fin * i / N
    r = r0 * math.cos(phi)
    h = base + H * math.sin(phi) / math.sin(fin)
    anillos.append([V(r * math.cos(-math.pi / 2 + math.pi / 8 + k * math.pi / 4),
                      r * math.sin(-math.pi / 2 + math.pi / 8 + k * math.pi / 4), h) for k in range(8)])
for i in range(N):
    for k in range(8):
        j = (k + 1) % 8
        # se ve desde adentro: normales hacia el centro
        f = cara([anillos[i][k], anillos[i][j], anillos[i + 1][j], anillos[i + 1][k]], 'cupula')
cupula_caras = [f for f in bm.faces if f.material_index == indice['cupula']]
bmesh.ops.recalc_face_normals(bm, faces=cupula_caras)
for f in cupula_caras:
    c = f.calc_center_median()
    if f.normal.x * c.x + f.normal.y * c.y > 0:  # que miren adentro
        f.normal_flip()
# Linterna: un cilindro de 8 lados con cielo (luz) adentro y tapa
techo_cupula = base + H
alto_linterna = 2.2
lin_abajo = anillos[-1]
lin_arriba = [V(v.co.x, -v.co.y, techo_cupula + alto_linterna) for v in lin_abajo]
for k in range(8):
    j = (k + 1) % 8
    f = cara([lin_abajo[k], lin_abajo[j], lin_arriba[j], lin_arriba[k]], 'cielo')
tapa = cara(lin_arriba, 'cupula')
if tapa.normal.z > 0:
    tapa.normal_flip()
lin_caras = [f for f in bm.faces if f.material_index == indice['cielo']]
for f in lin_caras:
    c = f.calc_center_median()
    if f.normal.x * c.x + f.normal.y * c.y > 0:
        f.normal_flip()
# Por fuera la cúpula también se ve: una copia con las normales hacia afuera, un poco más grande
copia = bmesh.ops.duplicate(bm, geom=cupula_caras)['geom']
caras_copia = [g for g in copia if isinstance(g, bmesh.types.BMFace)]
verts_copia = {v for f in caras_copia for v in f.verts}
for v in verts_copia:
    v.co.x *= 1.03
    v.co.y *= 1.03
    v.co.z += 0.15
for f in caras_copia:
    f.normal_flip()
    f.material_index = indice['piedra']

# ---- Columnas, pedestal, gradas y suelo de afuera ----
def cilindro(x, z, r, h0, h1, mat, lados=16):
    abajo = [V(x + r * math.cos(2 * math.pi * k / lados), z + r * math.sin(2 * math.pi * k / lados), h0) for k in range(lados)]
    arriba = [V(x + r * math.cos(2 * math.pi * k / lados), z + r * math.sin(2 * math.pi * k / lados), h1) for k in range(lados)]
    for k in range(lados):
        j = (k + 1) % lados
        f = cara([abajo[k], abajo[j], arriba[j], arriba[k]], mat)
        c = f.calc_center_median()
        if f.normal.x * (c.x - x) + f.normal.y * (c.y + z) < 0:
            f.normal_flip()
    t = cara(arriba, mat)
    if t.normal.z < 0:
        t.normal_flip()

for x, z in P['columnas']['puntos']:
    cilindro(x, z, P['columnas']['radio'], 0, R['tambor'], 'piedra')
pd = P['pedestal']
cilindro(pd['x'], pd['z'], pd['radio'], 0, 1.0, 'piedra', 32)

g = P['gradas']
escalones = 4
for i in range(escalones):
    z0 = g['z0'] + (g['z1'] - g['z0']) * i / escalones
    h = -g['alto'] * (i + 1) / escalones
    caja((g['x0'], (z0 + g['z1']) / 2), (g['x1'], (z0 + g['z1']) / 2), g['z1'] - z0, h - 0.4, h + g['alto'] / escalones, 'piedra')
# el edificio está sobre una plataforma: el suelo de la calle queda más abajo
caja((-30, 8), (30, 8), 64, -g['alto'] - 0.5, -g['alto'], 'suelo')

me = bpy.data.meshes.new('edificio')
bm.to_mesh(me)
bm.free()
for m in MATS.values():
    me.materials.append(m)
ob = bpy.data.objects.new('edificio', me)
bpy.context.scene.collection.objects.link(ob)
bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB', export_apply=True)
print('caras:', len(me.polygons), '→', salida)
