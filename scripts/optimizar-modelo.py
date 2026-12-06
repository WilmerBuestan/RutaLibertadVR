# Optimiza un modelo estático (por ejemplo, uno hecho con IA) para las gafas:
#  - lo escala a 1,75 m de alto,
#  - une los vértices de las costuras y baja a ~60 mil caras (sin unirlos, salen huecos en la cara),
#  - reduce las texturas a 1024 px en WebP,
#  - exporta un .glb para la app y un .fbx para subir a Mixamo (esqueleto y animaciones automáticas).
#
#   blender -b --factory-startup -P scripts/optimizar-modelo.py -- entrada.glb public/modelos/salida.glb recursos-fuente/modelos/salida-para-mixamo.fbx
import bpy, sys, mathutils
src, glb, fbx = sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
obj = [o for o in bpy.data.objects if o.type=='MESH'][0]
print('Caras ANTES', len(obj.data.polygons))
bpy.context.view_layer.objects.active = obj; obj.select_set(True)
# Escala a 1,75 m y deja los pies en el piso
bpy.context.view_layer.update()
zs = [(obj.matrix_world @ mathutils.Vector(c)).z for c in obj.bound_box]
h = max(zs) - min(zs)  # alto real, ya con la rotación
f = 1.75 / h
obj.scale = obj.scale * f
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=0.00005); bpy.ops.object.mode_set(mode='OBJECT')
print('Vertices UNIDOS ->', len(obj.data.vertices))
m = obj.modifiers.new('dec', 'DECIMATE'); m.ratio = 60000 / len(obj.data.polygons)
bpy.ops.object.modifier_apply(modifier='dec')
print('Caras DESPUES', len(obj.data.polygons), 'ALTO', round(obj.dimensions.z,3))
for img in bpy.data.images:
    if img.size[0] > 1024:
        print('Textura', img.name, tuple(img.size)); img.scale(1024, 1024)
bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', export_image_format='WEBP', export_image_quality=80)
for img in bpy.data.images: img.pack()
bpy.ops.export_scene.fbx(filepath=fbx, path_mode='COPY', embed_textures=True)
