# Prepara el cráneo de Sucre (modelo hecho con IA, 1,5 millones de caras) para la vitrina del museo.
#
#   blender -b --factory-startup -P scripts/craneo-sucre.py -- recursos-fuente/modelos/CraneoSucre.glb public/modelos/craneo-sucre.glb
#
# Queda de tamaño real (21 cm de largo, con la mandíbula), 40 mil caras, centrado y apoyado en y = 0 (three.js).
# La cara mira a +X.
import bpy, sys, mathutils

src, out = sys.argv[sys.argv.index('--') + 1:]
LARGO = 0.21
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
ob = next(o for o in bpy.data.objects if o.type == 'MESH')
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
# sin unir los vértices de las costuras, al reducir salen huecos
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=0.00005)
bpy.ops.object.mode_set(mode='OBJECT')
m = ob.modifiers.new('dec', 'DECIMATE')
m.ratio = 40000 / len(ob.data.polygons)
bpy.ops.object.modifier_apply(modifier='dec')
co = [v.co for v in ob.data.vertices]
mn = [min(c[k] for c in co) for k in range(3)]
mx = [max(c[k] for c in co) for k in range(3)]
centro = mathutils.Vector(((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mn[2]))
ob.data.transform(mathutils.Matrix.Scale(LARGO / (mx[0] - mn[0]), 4) @ mathutils.Matrix.Translation(-centro))
ob.name = 'craneo'
print('CARAS', len(ob.data.polygons), 'ALTO', round((mx[2] - mn[2]) * LARGO / (mx[0] - mn[0]), 3))
for img in bpy.data.images:
    if img.size[0] > 2048:
        img.scale(2048, 2048)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='WEBP', export_image_quality=85)
