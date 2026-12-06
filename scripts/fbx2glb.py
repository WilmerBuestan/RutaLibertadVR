# Convierte un FBX de Mixamo en un .glb liviano para las gafas (texturas a 1024 px en WebP).
#
#   blender -b --factory-startup -P scripts/fbx2glb.py -- "recursos-fuente/modelos/Start Walking.fbx" public/modelos/asistente.glb caminar
#
# El tercer argumento es el nombre que tendrá la animación (la app busca palabras como
# "caminar", "idle" o "talk"). 58 MB del FBX quedan en unos 3 MB.
import bpy, sys

args = sys.argv[sys.argv.index('--') + 1:]
src, dst = args[0], args[1]
nombre = args[2] if len(args) > 2 else None

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=src, automatic_bone_orientation=False)

for img in bpy.data.images:
    if img.size[0] > 1024:
        print('Textura', img.name, tuple(img.size), '-> 1024')
        img.scale(1024, max(1, int(1024 * img.size[1] / img.size[0])))

if nombre:
    for i, a in enumerate(bpy.data.actions):
        a.name = nombre if i == 0 else f'{nombre}{i}'

bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_animations=True, export_yup=True,
                          export_image_format='WEBP', export_image_quality=80)
