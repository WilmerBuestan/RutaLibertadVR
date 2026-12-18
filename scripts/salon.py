# Salón de época (escaneo del salón de Caspar Herman Storm, Ladegården; Tidvis, CC BY 4.0).
# Mide el salón ya optimizado (public/modelos/salon.glb) con rayos y escribe src/data/salon.json:
#  - el giro del modelo, dónde aparece el visitante (en el medio del lado sur, mirando al salón) y el corrimiento,
#  - el rectángulo donde se camina,
#  - los muebles como obstáculos: una grilla de 40 cm; donde el rayo desde arriba choca algo más alto que el piso
#    (mesas, sillas, sofá, estufa) o no hay piso, no se pasa.
#
# Antes, para optimizar el escaneo (862 mil → 324 mil triángulos, textura de 8192 → 4096 px). Sin «weld» y con
# --lock-border: si no, el Decimate (de Blender o de meshopt) junta caras de islas distintas del atlas y aparecen
# astillas negras por todo el techo y el piso.
#   cd ~/.cache/ruta-libertad-gltf && E=".../caspar_herman_storms_salong_-_ladegarden.glb"
#   npx gltf-transform simplify "$E" t.glb --ratio 0.22 --error 0.001 --lock-border
#   npx gltf-transform resize t.glb t.glb --width 4096 --height 4096 && npx gltf-transform jpeg t.glb t.glb --quality 82
#   npx gltf-transform prune t.glb public/modelos/salon.glb
#
#   blender -b --factory-startup -P scripts/salon.py -- public/modelos/salon.glb src/data/salon.json
import bpy, json, math, sys
from mathutils import Matrix, Vector

entrada, salida = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=entrada)
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.name.startswith('Icosphere') and not o.material_slots:
        bpy.data.objects.remove(o)
# el salón viene girado 45° (las paredes van en diagonal): se endereza para que la caja de caminar calce
GIRO = math.radians(45)
R = Matrix.Rotation(GIRO, 4, 'Z')
for o in bpy.data.objects:
    if o.parent is None:
        o.matrix_world = R @ o.matrix_world
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
sc = bpy.context.scene


def rayo(o, d):
    ok, loc, *_ = sc.ray_cast(dg, Vector(o), Vector(d))
    return loc if ok else None


# paredes y piso desde puntos libres del medio (coordenadas de Blender: z arriba); de cada pared, la mediana de
# varios rayos (una puerta o un nicho dan un rayo más largo)
C = Vector((0.35, 0.86, 2.6))
piso = rayo(C, (0, 0, -1)).z
med = lambda l: sorted(l)[len(l) // 2]
x0 = med([rayo(C + Vector((0, d, 0)), (-1, 0, 0)).x for d in (-3, -1.5, 0, 1.5, 3)])
x1 = med([rayo(C + Vector((0, d, 0)), (1, 0, 0)).x for d in (-3, -1.5, 0, 1.5, 3)])
y0 = med([rayo(C + Vector((d, 0, 0)), (0, -1, 0)).y for d in (-2.5, -1, 0, 1, 2.5)])
y1 = med([rayo(C + Vector((d, 0, 0)), (0, 1, 0)).y for d in (-2.5, -1, 0, 1, 2.5)])
techo = max((h.z for h in [rayo(Vector((x, y, 2.0)), (0, 0, 1)) for x in (x0 + 1, x1 - 1) for y in (y0 + 1, y1 - 1)] if h), default=5)
# el visitante aparece cerca de la pared sur (y0 de Blender = +z de la app), mirando al norte
LLEGADA = Vector(((x0 + x1) / 2, y0 + 1.2))
PASO = 0.4
obst = []
y = y0 + 0.3
while y < y1 - 0.2:
    x = x0 + 0.3
    while x < x1 - 0.2:
        h = rayo(Vector((x, y, 2.2)), (0, 0, -1))
        if h is None or h.z > piso + 0.12:
            obst.append([round(x - LLEGADA.x, 2), round(-(y - LLEGADA.y), 2)])
        x += PASO
    y += PASO
# de Blender (x, y) a la app (x, -y), con el visitante en el origen
datos = {
    'nota': 'Lo escribe scripts/salon.py (no editar a mano). Coordenadas de la app con el visitante en el origen.',
    'giro': round(GIRO, 4),
    'modelo': [round(-LLEGADA.x, 3), round(-piso, 3), round(LLEGADA.y, 3)],
    'caja': {'x0': round(x0 - LLEGADA.x + 0.45, 2), 'x1': round(x1 - LLEGADA.x - 0.45, 2),
             'z0': round(-(y1 - LLEGADA.y) + 0.45, 2), 'z1': round(-(y0 - LLEGADA.y) - 0.45, 2)},
    'alto': round(techo - piso, 2),
    'paso': PASO,
    'obstaculos': obst,
}
with open(salida, 'w', encoding='utf-8') as f:
    json.dump(datos, f, ensure_ascii=False)
    f.write('\n')
print('SALON', {k: v for k, v in datos.items() if k != 'obstaculos'}, len(obst), 'obstáculos')
