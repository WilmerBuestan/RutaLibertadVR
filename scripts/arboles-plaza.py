# Saca del paquete de árboles (recursos-fuente, «Gravel rally tree pack», juego de verano) los que van en los jardines de
# la Plaza Grande y los deja centrados, apoyados en el piso y con texturas pequeñas, cada uno como un nodo con su nombre.
#   blender -b --factory-startup -P scripts/arboles-plaza.py -- entrada.glb public/modelos/arboles.glb
import bpy, sys
from mathutils import Vector

entrada, salida = sys.argv[sys.argv.index('--') + 1:]
ELEGIDOS = {'Oak (summer)': 'roble', 'Hornbeam (summer)': 'carpe', 'Locust (summer)': 'acacia', 'Hazel (summer)': 'arbusto'}
TEXTURA = 512
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=entrada)
guardar = set()
for nombre, nuevo in ELEGIDOS.items():
    raiz = bpy.data.objects[nombre]
    mallas = [o for o in [raiz] + list(raiz.children_recursive) if o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in mallas:
        o.select_set(True)
    bpy.context.view_layer.objects.active = mallas[0]
    if len(mallas) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    mw = ob.matrix_world.copy()
    ob.parent = None
    ob.matrix_world = mw
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    vs = [v.co for v in ob.data.vertices]
    mn = Vector([min(v[i] for v in vs) for i in range(3)])
    mx = Vector([max(v[i] for v in vs) for i in range(3)])
    centro = Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
    for v in ob.data.vertices:
        v.co -= centro
    ob.name = nuevo
    guardar.add(ob.name)
    print('ARBOL', nuevo, len(ob.data.polygons), 'caras', tuple(round(c, 1) for c in mx - mn))
for o in list(bpy.data.objects):
    if o.name not in guardar:
        bpy.data.objects.remove(o)
for img in bpy.data.images:
    if img.size[0] > TEXTURA:
        img.scale(TEXTURA, TEXTURA)
bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB', export_image_format='AUTO', use_selection=False,
                          export_vertex_color='ACTIVE')  # el color de las hojas y la corteza viene de los vértices
