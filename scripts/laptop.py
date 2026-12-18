# Laptop del mostrador de la entrada (modelo low-poly de 161 caras, recursos-fuente/modelos/plaza grande/laptop).
# El .mtl apunta a texturas con otro nombre (rutas de Windows): aquí se ponen las que vienen en textures/.
#   blender -b --factory-startup -P scripts/laptop.py -- "recursos-fuente/modelos/plaza grande/laptop" public/modelos/laptop.glb
import bpy, os, sys
from mathutils import Vector

carpeta, salida = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.obj_import(filepath=os.path.join(carpeta, 'Lowpoly_Notebook_2.obj'))
ob = [o for o in bpy.data.objects if o.type == 'MESH'][0]
imagen = {'Lowpoly_Body': 'Lowpoly_Laptop_1.jpg', 'Lowpoly_Screen': 'Lowpoly_Laptop_2.jpg'}
for m in ob.data.materials:
    nombre = next((k for k in imagen if m.name.startswith(k)), None)
    if not nombre:
        continue
    m.use_nodes = True
    n = m.node_tree.nodes
    bsdf = n.get('Principled BSDF')
    for x in list(n):
        if x.type == 'TEX_IMAGE' or x.type == 'NORMAL_MAP' or x.type == 'BUMP':
            n.remove(x)
    tex = n.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(os.path.join(carpeta, 'textures', imagen[nombre]))
    m.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
# 34 cm de ancho, apoyada en el piso y centrada
bpy.context.view_layer.update()
mn = Vector([min((ob.matrix_world @ v.co)[i] for v in ob.data.vertices) for i in range(3)])
mx = Vector([max((ob.matrix_world @ v.co)[i] for v in ob.data.vertices) for i in range(3)])
f = 0.34 / max(mx.x - mn.x, mx.y - mn.y)
ob.location -= Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for v in ob.data.vertices:
    v.co *= f
print('laptop', tuple(round((b - a) * f, 3) for a, b in zip(mn, mx)))
bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=85)
