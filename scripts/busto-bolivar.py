# Busto de Simón Bolívar (escaneo «Day#63: Simon Bolivar» de JuanG3D, CC BY) para el centro de las Galerías.
# Quita la losa empedrada de la base (era de la calle) y la pieza sin textura, deja el pie en z = 0 y el frente
# mirando a -Y de Blender (+Z en la app).
#   blender -b --factory-startup -P scripts/busto-bolivar.py -- day63_simon_bolivar.glb salida.glb
# Después: gltf-transform simplify (con --lock-border) y resize a 1024 px (ver docs/MODELOS.md).
import bpy, bmesh, sys
from mathutils import Vector

entrada, salida = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=entrada)
for o in list(bpy.context.scene.objects):
    if o.type == 'MESH' and (not o.data.materials or o.data.materials[0].name == 'Untextured'):
        bpy.data.objects.remove(o)
mallas = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in mallas:
    o.data.transform(o.matrix_world)
    o.parent = None
    o.matrix_world.identity()
for o in [o for o in bpy.context.scene.objects if o.type != 'MESH']:
    bpy.data.objects.remove(o)
zs = [v.co.z for o in mallas for v in o.data.vertices]
z0, z1 = min(zs), max(zs)
xs = [v.co.x for o in mallas for v in o.data.vertices]
ys = [v.co.y for o in mallas for v in o.data.vertices]
# el pedestal: lo que está por encima de la losa (8 % de abajo) y cerca del eje del busto
CORTE = z0 + 0.085 * (z1 - z0)
cx = sum(xs) / len(xs)
cy = sum(ys) / len(ys)
for o in mallas:
    bm = bmesh.new()
    bm.from_mesh(o.data)
    fuera = [f for f in bm.faces if f.calc_center_median().z < CORTE]
    bmesh.ops.delete(bm, geom=fuera, context='FACES')
    bm.to_mesh(o.data)
    bm.free()
zs = [v.co.z for o in mallas for v in o.data.vertices]
base = min(zs)
for o in mallas:
    o.data.transform(__import__('mathutils').Matrix.Translation((-cx, -cy, -base)))
print('alto', max(zs) - base, 'caras', sum(len(o.data.polygons) for o in mallas))
for o in mallas:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB', use_selection=True, export_image_format='JPEG')
