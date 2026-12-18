# Optimiza un modelo estático grande (glb, fbx u obj; por ejemplo, hecho con IA o escaneado) para ponerlo en la plaza o el museo:
#  - lo escala a una medida real (alto o ancho, en metros) y lo deja apoyado en el piso, centrado,
#  - une las costuras y baja las caras con Decimate,
#  - reduce las texturas (JPEG/WebP del glTF) al tamaño pedido.
#
#   blender -b --factory-startup -P scripts/optimizar-decorado.py -- entrada.glb salida.glb CARAS TEXTURA MEDIDA
#   MEDIDA: alto=23 o ancho=15 (metros)
# Ejemplo (Monumento a la Independencia, 15 m de gradas):
#   blender -b --factory-startup -P scripts/optimizar-decorado.py -- "recursos-fuente/modelos/plaza grande/monumento liberta.glb" \
#     public/modelos/monumento.glb 90000 1024 ancho=15
# Pistola del guardia (fbx de 250 mil caras):
#   ... -- "recursos-fuente/modelos/plaza grande/pistola/ViS.fbx" public/modelos/pistola.glb 4000 512 ancho=0.22
import bpy, sys
from mathutils import Vector

entrada, salida, caras, textura, medida = sys.argv[sys.argv.index('--') + 1:]
caras, textura = int(caras), int(textura)
eje, valor = medida.split('=')
bpy.ops.wm.read_factory_settings(use_empty=True)
if entrada.lower().endswith('.fbx'):
    bpy.ops.import_scene.fbx(filepath=entrada)
elif entrada.lower().endswith('.obj'):
    bpy.ops.wm.obj_import(filepath=entrada)
else:
    bpy.ops.import_scene.gltf(filepath=entrada)
mallas = [o for o in bpy.data.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in mallas:
    o.select_set(True)
bpy.context.view_layer.objects.active = mallas[0]
if len(mallas) > 1:
    bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
ob.parent = None
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
antes = len(ob.data.polygons)

# medida real
mn = Vector([min(v.co[i] for v in ob.data.vertices) for i in range(3)])
mx = Vector([max(v.co[i] for v in ob.data.vertices) for i in range(3)])
tam = mx - mn
f = float(valor) / (tam.z if eje == 'alto' else max(tam.x, tam.y))
centro = Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
for v in ob.data.vertices:
    v.co = (v.co - centro) * f

bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=0.00002 * float(valor))
bpy.ops.object.mode_set(mode='OBJECT')
if len(ob.data.polygons) > caras:
    m = ob.modifiers.new('dec', 'DECIMATE')
    m.ratio = caras / len(ob.data.polygons)
    bpy.ops.object.modifier_apply(modifier='dec')
for img in bpy.data.images:
    if img.size[0] > textura:
        img.scale(textura, textura)
print('caras', antes, '→', len(ob.data.polygons), '· medida', tuple(round(c * f, 2) for c in tam))
bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=85,
                          use_selection=False, export_apply=True)
