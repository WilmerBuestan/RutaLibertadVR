# Sala de armas del museo: «The Armoury» (museo Hallwyl de Estocolmo, CC BY; escaneo de un millón de caras) puesta en el ala de
# la armería. Se endereza, se lleva a escala, se le quitan las tapas de afuera y se abren dos puertas: las dobles, que dan
# al arco de la rotonda, y la del fondo, que da a la sala de la espada. Escribe también src/data/armeria.json: los
# muebles que no se atraviesan y el tabique que tapa el revés del escaneo.
#
# Antes, para aligerarla (como el salón de época, ver scripts/salon.py):
#   cd ~/.cache/ruta-libertad-gltf && E=".../the_armoury.glb"
#   npx gltf-transform join "$E" t.glb && npx gltf-transform weld t.glb t.glb  (viene en trozos que no se dejan aligerar)
#   npx gltf-transform simplify t.glb t.glb --ratio 0.2 --error 0.002 --lock-border
#   npx gltf-transform resize t.glb t.glb --width 4096 --height 4096 && npx gltf-transform jpeg t.glb t.glb --quality 82
#   npx gltf-transform prune t.glb sala.glb
# y después: npx gltf-transform quantize salida.glb public/modelos/sala-armas.glb
#
#   blender -b --factory-startup -P scripts/sala-armas.py -- sala.glb src/data/planta.json salida.glb src/data/armeria.json
import bpy, bmesh, json, math, sys
from mathutils import Matrix, Vector

entrada, planta, salida, datos = sys.argv[sys.argv.index('--') + 1:]
GIRO = math.radians(-40.5)  # el escaneo viene en diagonal
ESCALA = 2.5  # a tamaño real: las puertas quedan de 2,2 m
PUERTA = dict(x0=-.22, x1=.37, alto=1.16)  # puertas dobles (pared sur del escaneo)
FONDO = dict(x0=.735, x1=1.17, alto=1.0)  # puerta del fondo, a la derecha de las armaduras
CENTRO = .075  # x de las puertas dobles: queda en el eje del arco

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=entrada)
mallas = [o for o in bpy.data.objects if o.type == 'MESH' and 'Icosphere' not in o.name]
for o in mallas:
    o.data.transform(Matrix.Rotation(GIRO, 4, 'Z') @ o.matrix_world)
    o.parent = None
    o.matrix_world = Matrix.Identity(4)
for o in list(bpy.data.objects):
    if o not in mallas:
        bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.object.select_all(action='SELECT')
bpy.context.view_layer.objects.active = mallas[0]
bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
me = ob.data
co = [v.co for v in me.vertices]
mn = Vector([min(c[k] for c in co) for k in range(3)])
mx = Vector([max(c[k] for c in co) for k in range(3)])
zs = sorted(p.center.z for p in me.polygons if p.normal.z > .95 and -.8 < p.center.x < .9 and -.9 < p.center.y < .8 and p.center.z < .2)
piso = zs[len(zs) // 2]
print('CAJA', [round(c, 2) for c in mn], [round(c, 2) for c in mx], 'piso', round(piso, 3))

bm = bmesh.new()
bm.from_mesh(me)
def cortar(p, y0, y1):
    """Bordes rectos: parte las caras por los lados y el dintel de la puerta"""
    for punto, normal in (((p['x0'], 0, 0), (1, 0, 0)), ((p['x1'], 0, 0), (1, 0, 0)), ((0, 0, piso + p['alto']), (0, 0, 1))):
        cerca = [f for f in bm.faces if y0 < f.calc_center_median().y < y1 and p['x0'] - .15 < f.calc_center_median().x < p['x1'] + .15]
        g = set(cerca) | {e for f in cerca for e in f.edges} | {v for f in cerca for v in f.verts}
        bmesh.ops.bisect_plane(bm, geom=list(g), plane_co=punto, plane_no=normal)
cortar(PUERTA, -1.3, -1.0)
cortar(FONDO, .9, 1.2)
def sobra(f):
    c, n = f.calc_center_median(), f.normal
    for k in range(3):  # tapas planas de afuera
        if (c[k] < mn[k] + .05 and n[k] < -.6) or (c[k] > mx[k] - .05 and n[k] > .6):
            return True
    h = c.z - piso
    if h > .012 and PUERTA['x0'] < c.x < PUERTA['x1'] and h < PUERTA['alto'] and c.y < -1.06:
        return True
    return h > .012 and FONDO['x0'] < c.x < FONDO['x1'] and h < FONDO['alto'] and c.y > .93
fuera = [f for f in bm.faces if sobra(f)]
print('QUITADAS', len(fuera), 'de', len(bm.faces))
bmesh.ops.delete(bm, geom=fuera, context='FACES')
bm.to_mesh(me)
bm.free()

# A la planta del museo: el norte del escaneo (armaduras) mira al este; x de la planta = y, z de la planta = x
AR = json.load(open(planta))['armeria']
X0 = AR['x0'] + .12  # detrás de la portada que llena el arco
SUR = -1.17
ax = lambda y: X0 + (y - SUR) * ESCALA
az = lambda x: (x - CENTRO) * ESCALA
# en Blender la planta (x, z) es (x, -z)
M = Matrix(((0, ESCALA, 0, X0 - SUR * ESCALA), (-ESCALA, 0, 0, CENTRO * ESCALA), (0, 0, ESCALA, .012 - piso * ESCALA), (0, 0, 0, 1)))
me.transform(M)
me.update()
# pedazos sueltos que quedarían asomados en la sala de la espada, del otro lado del tabique
bm = bmesh.new()
bm.from_mesh(me)
asoma = [f for f in bm.faces if any(v.co.x > ax(1.06) + .08 and -v.co.y > az(.32) + .02 for v in f.verts)]
bmesh.ops.delete(bm, geom=asoma, context='FACES')
bm.to_mesh(me)
bm.free()
print('ASOMADAS', len(asoma))

# Muebles: una grilla; donde el rayo de arriba choca algo más alto que el piso, no se pasa
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
PASO = .25
obst = []
fin = ax(1.06)
x = X0 - .05
while x < fin:
    z = az(-1.25)
    while z < az(1.45):
        ok, loc, *_ = ob.evaluated_get(dg).ray_cast(Vector((x, -z, 1.95)), Vector((0, 0, -1)))
        libre = az(FONDO['x0']) + .1 < z < az(FONDO['x1']) - .1 and x > ax(.9) or az(PUERTA['x0']) + .1 < z < az(PUERTA['x1']) - .1 and x < ax(-1.05)
        if not libre and (not ok or loc.z > .15):
            obst.append([round(x, 2), round(z, 2)])
        z += PASO
    x += PASO
r = lambda v: round(v, 3)
json.dump({
    'nota': 'Lo escribe scripts/sala-armas.py (no editar a mano). Coordenadas de la planta: x al este, z al sur.',
    'paso': PASO,
    'puerta': {'x': r(X0), 'z0': r(az(PUERTA['x0'])), 'z1': r(az(PUERTA['x1'])), 'alto': r(PUERTA['alto'] * ESCALA)},
    'fondo': {'x': r(ax(1.06)), 'z0': r(az(FONDO['x0'])), 'z1': r(az(FONDO['x1'])), 'alto': r(FONDO['alto'] * ESCALA)},
    'escalera': {'x1': r(ax(mx.y)), 'z0': r(az(-1.06)), 'z1': r(az(.32))},
    'obstaculos': obst,
}, open(datos, 'w'), ensure_ascii=False)
for m in me.materials:
    m.use_backface_culling = True
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB', use_selection=True, export_normals=False)
print('SALA caras', len(me.polygons), 'obstáculos', len(obst), {k: v for k, v in json.load(open(datos)).items() if k in ('puerta', 'fondo', 'escalera')})
