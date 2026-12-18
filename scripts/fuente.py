# Fuente de la Plaza Grande: de «fountain water simulation» (UJJWAL CHAUHAN, CC BY) se toma solo la piedra y se aligera.
# El agua del modelo son 100 mil caras con 60 formas cada una: demasiado para las gafas; la hace Fuente.jsx.
#
#   blender -b --factory-startup -P scripts/fuente.py -- "recursos-fuente/modelos/plaza grande/fountain_water_simulation.glb" public/modelos/fuente.glb
import bpy, sys
from mathutils import Matrix

entrada, salida = sys.argv[sys.argv.index('--') + 1:]
DIAMETRO = 4.0  # metros, la pila de abajo
CARAS = 9000

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=entrada)
ob = next(o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('h_1Shape'))
ob.animation_data_clear()
ob.shape_key_clear()
me = ob.data
me.transform(ob.matrix_world)
ob.parent = None
ob.matrix_world = Matrix.Identity(4)
for o in list(bpy.data.objects):
    if o != ob:
        bpy.data.objects.remove(o, do_unlink=True)
xs, ys, zs = ([v.co[k] for v in me.vertices] for k in range(3))
e = DIAMETRO / (max(xs) - min(xs))
me.transform(Matrix.Scale(e, 4) @ Matrix.Translation((-(max(xs) + min(xs)) / 2, -(max(ys) + min(ys)) / 2, -min(zs))))
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=0.0005)
bpy.ops.object.mode_set(mode='OBJECT')
d = ob.modifiers.new('d', 'DECIMATE')
d.ratio = min(1, CARAS / len(me.polygons))
bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.object.shade_smooth_by_angle(angle=0.7)
for img in bpy.data.images:
    if img.size[0] > 1024:
        img.scale(1024, max(1, int(1024 * img.size[1] / img.size[0])))
ob.name = me.name = 'fuente'
bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB', use_selection=True, export_animations=False,
                          export_image_format='WEBP', export_image_quality=80)
print('FUENTE caras', len(me.polygons), 'medidas', [round(x, 2) for x in ob.dimensions], 'escala', e)
