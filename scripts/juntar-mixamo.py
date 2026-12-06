# Junta en un solo .glb un personaje de Mixamo, sus animaciones y las texturas del modelo original.
# Mixamo suele devolver el personaje en gris (no lee las texturas de Blender), pero conserva el mapa UV,
# así que se le vuelve a poner el material del modelo original.
#
#   blender -b --factory-startup -P scripts/juntar-mixamo.py -- salida.glb original.glb personaje.fbx:walk idle.fbx:idle talk.fbx:talk
#
# El primer FBX debe traer el personaje ("With Skin"); los demás solo la animación ("Without Skin").
# Lo que va después de ":" es el nombre de la animación (la app busca 'walk', 'idle' y 'talk').
#
# --falda: para personajes con vestido largo (Mariana). Mixamo hace que las piernas arrastren la falda y la deforma;
# con esto todo lo que movían los huesos de las piernas pasa a moverlo la cadera: la falda y los zapatos van
# rígidos con la cadera. Sirve con animaciones que casi no mueven las piernas (parada, hablando, saludando).
import bpy, sys

args = sys.argv[sys.argv.index('--') + 1:]
falda = '--falda' in args
args = [a for a in args if a != '--falda']
salida, original, piezas = args[0], args[1], [a.rsplit(':', 1) for a in args[2:]]

bpy.ops.wm.read_factory_settings(use_empty=True)

def importar_fbx(ruta):
    antes = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=ruta, automatic_bone_orientation=False)
    return [o for o in bpy.data.objects if o not in antes]

# 1. Personaje con esqueleto (primer FBX)
nuevos = importar_fbx(piezas[0][0])
arm = next(o for o in nuevos if o.type == 'ARMATURE')
mallas = [o for o in nuevos if o.type == 'MESH']
if falda:
    PIERNA = ('UpLeg', 'Leg', 'Foot', 'ToeBase', 'Toe_End')
    for m in mallas:
        cadera = next(g for g in m.vertex_groups if g.name.endswith('Hips'))
        piernas = [g for g in m.vertex_groups if g.name.split(':')[-1].replace('Left', '').replace('Right', '') in PIERNA]
        idx = {g.index for g in piernas}
        movidos = 0
        for v in m.data.vertices:
            suma = sum(e.weight for e in v.groups if e.group in idx)
            if suma > 0:
                cadera.add([v.index], suma, 'ADD')
                movidos += 1
        for g in piernas:
            g.remove(list(range(len(m.data.vertices))))
        print('FALDA', m.name, movidos, 'vértices pasan de las piernas a la cadera')

acciones = []
def tomar_accion(objs, nombre):
    a = next((o.animation_data.action for o in objs if o.type == 'ARMATURE' and o.animation_data and o.animation_data.action), None)
    if a:
        a.name = nombre
        a.use_fake_user = True
        acciones.append(a)
    return a
tomar_accion([arm], piezas[0][1])

# 2. Animaciones sueltas: se toma su acción y se borra su esqueleto
for ruta, nombre in piezas[1:]:
    objs = importar_fbx(ruta)
    tomar_accion(objs, nombre)
    for o in objs:
        bpy.data.objects.remove(o, do_unlink=True)

# Cada acción como pista NLA del esqueleto principal, para que el exportador las saque todas
arm.animation_data_create()
for a in acciones:
    tr = arm.animation_data.nla_tracks.new()
    tr.name = a.name
    st = tr.strips.new(a.name, int(a.frame_range[0]), a)
    if hasattr(st, 'action_slot') and a.slots:
        st.action_slot = a.slots[0]
arm.animation_data.action = None
print('ANIMACIONES', [(a.name, tuple(a.frame_range)) for a in acciones])

# 3. Material del original (mismo mapa UV)
antes = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=original)
orig = [o for o in bpy.data.objects if o not in antes]
mat = next(o.active_material for o in orig if o.type == 'MESH' and o.active_material)
for m in mallas:
    m.data.materials.clear()
    m.data.materials.append(mat)
for o in orig:
    bpy.data.objects.remove(o, do_unlink=True)
for img in bpy.data.images:
    if img.size[0] > 1024:
        img.scale(1024, max(1, int(1024 * img.size[1] / img.size[0])))
print('MALLAS', [(m.name, len(m.data.polygons), [uv.name for uv in m.data.uv_layers]) for m in mallas])

bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB', export_animations=True,
                          export_animation_mode='NLA_TRACKS', export_image_format='WEBP', export_image_quality=80)
