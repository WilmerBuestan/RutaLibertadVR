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
# con esto lo que movían los huesos de las piernas pasa a moverlo la cadera, y hacia el ruedo la falda sigue un poco a
# los muslos (VUELO), sin corte entre un lado y otro: al caminar se mece y las piernas no la atraviesan. Los zapatos
# dan pasos cortos (PIE), el más bajo siempre toca el piso y el avance de 'walk' es el de esos pasos (no patinan).
#
# --suave: la animación 'walk' queda más tranquila (menos braceo y menos vaivén de cadera y espalda; ver SUAVE).
import bpy, sys
import numpy as np
from mathutils import Quaternion, Vector

VUELO = 0.32  # cuánto sigue el ruedo a los muslos (0: falda rígida; 1: pegada a las piernas)
PIE = {'UpLeg': 0.45, 'Leg': 0.25}  # cuánto siguen los zapatos al muslo y a la pantorrilla; el resto, a la cadera
RUEDO, TOBILLO, RADIO = 0.125, 0.34, 0.15  # metros: bajo RUEDO todo es pie; hasta TOBILLO, lo que está a menos de RADIO
# Parte del movimiento que se conserva con --suave, por hueso (sin 'Left' / 'Right')
SUAVE = {'Hips': 0.6, 'Spine': 0.6, 'Spine1': 0.6, 'Spine2': 0.6, 'Shoulder': 0.5, 'Arm': 0.4, 'ForeArm': 0.4, 'Hand': 0.5}

args = sys.argv[sys.argv.index('--') + 1:]
falda = '--falda' in args
suave = '--suave' in args
args = [a for a in args if a not in ('--falda', '--suave')]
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
zapatos = {'Left': [], 'Right': []}
if falda:
    PIERNA = ('UpLeg', 'Leg', 'Foot', 'ToeBase', 'Toe_End')
    for m in mallas:
        cadera = next(g for g in m.vertex_groups if g.name.endswith('Hips'))
        piernas = [g for g in m.vertex_groups if g.name.split(':')[-1].replace('Left', '').replace('Right', '') in PIERNA]
        idx = {g.index for g in piernas}
        pierna = {l: next(g for g in piernas if g.name.endswith(l + 'Leg') and 'UpLeg' not in g.name) for l in ('Left', 'Right')}
        muslo = {l: next(g for g in piernas if g.name.endswith(l + 'UpLeg')) for l in ('Left', 'Right')}
        sumas = {}
        for v in m.data.vertices:
            suma = sum(e.weight for e in v.groups if e.group in idx)
            if suma > 0:
                sumas[v.index] = suma
        for g in piernas:
            g.remove(list(range(len(m.data.vertices))))
        # medidas en el mundo (z arriba, x de lado a lado): del ruedo a la cadera
        def suavizar(x):
            x = min(1, max(0, x))
            return x * x * (3 - 2 * x)
        pos = {i: m.matrix_world @ m.data.vertices[i].co for i in sumas}
        hueso = lambda n: arm.matrix_world @ next(b for b in arm.data.bones if b.name.endswith(n)).head_local
        izq, der = hueso('LeftUpLeg'), hueso('RightUpLeg')
        piso, alto = min(p.z for p in pos.values()), (izq.z + der.z) / 2
        medio, ancho = (izq.x + der.x) / 2, (izq.x - der.x) * 1.1
        for i, suma in sumas.items():
            p = pos[i]
            if p.z < RUEDO or (p.z < TOBILLO and p.xy.length < RADIO):
                l = 'Left' if p.x > medio else 'Right'
                muslo[l].add([i], suma * PIE['UpLeg'], 'ADD')
                pierna[l].add([i], suma * PIE['Leg'], 'ADD')
                cadera.add([i], suma * (1 - sum(PIE.values())), 'ADD')
                if p.z < RUEDO:
                    zapatos[l].append(i)
                continue
            vuelo = VUELO * suavizar((alto - p.z) / (alto - piso))
            lado = suavizar((p.x - medio) / ancho / 2 + 0.5)
            cadera.add([i], suma * (1 - vuelo), 'ADD')
            muslo['Left'].add([i], suma * vuelo * lado, 'ADD')
            muslo['Right'].add([i], suma * vuelo * (1 - lado), 'ADD')
        movidos = len(sumas)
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

def suavizar_andar(a):
    # acerca cada cuadro a la pose media de ese hueso
    curvas = {}
    for capa in a.layers:
        for tira in capa.strips:
            for bolsa in tira.channelbags:
                for fc in bolsa.fcurves:
                    if fc.data_path.endswith('rotation_quaternion'):
                        curvas.setdefault(fc.data_path, {})[fc.array_index] = fc
    hechos = 0
    for ruta, cs in curvas.items():
        hueso = ruta.split('"')[1].split(':')[-1].replace('Left', '').replace('Right', '')
        if hueso not in SUAVE or len(cs) < 4:
            continue
        n = min(len(cs[k].keyframe_points) for k in range(4))
        qs = [Quaternion([cs[k].keyframe_points[i].co.y for k in range(4)]) for i in range(n)]
        for q in qs:
            if q.dot(qs[0]) < 0:
                q.negate()
        media = Quaternion([sum(q[k] for q in qs) / n for k in range(4)]).normalized()
        for i, q in enumerate(qs):
            r = media.slerp(q.normalized(), SUAVE[hueso])
            for k in range(4):
                cs[k].keyframe_points[i].co.y = r[k]
        for k in range(4):
            cs[k].update()
        hechos += 1
    print('SUAVE', a.name, hechos, 'huesos')

if suave:
    for a in acciones:
        if a.name == 'walk':
            suavizar_andar(a)

def pisar(a):
    # sube o baja la cadera en cada cuadro para que el zapato más bajo toque el piso; en 'walk', además, ajusta el avance
    arm.animation_data_create()
    arm.animation_data.action = a
    if hasattr(arm.animation_data, 'action_slot') and a.slots:
        arm.animation_data.action_slot = a.slots[0]
    cad = next(b for b in arm.pose.bones if b.name.endswith('Hips'))
    fcs = {}
    for capa in a.layers:
        for tira in capa.strips:
            for bolsa in tira.channelbags:
                for fc in bolsa.fcurves:
                    if fc.data_path == f'pose.bones["{cad.name}"].location':
                        fcs[fc.array_index] = fc
    cuadros = [k.co.x for k in fcs[0].keyframe_points]
    assert all([k.co.x for k in fcs[e].keyframe_points] == cuadros for e in (1, 2)), 'claves distintas por eje'
    m = mallas[0]
    M = np.array(m.matrix_world)
    piso, frente, cads = [], {'Left': [], 'Right': []}, []
    bajo = {'Left': [], 'Right': []}
    for c in cuadros:
        bpy.context.scene.frame_set(int(c), subframe=c % 1)
        ev = m.evaluated_get(bpy.context.evaluated_depsgraph_get())
        v = np.empty(len(ev.data.vertices) * 3, np.float32)
        ev.data.vertices.foreach_get('co', v)
        v = v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
        cads.append(arm.matrix_world @ cad.matrix.translation)
        for l in zapatos:
            z = v[zapatos[l]]
            bajo[l].append(z[:, 2].min())
            frente[l].append(z[:, 1].mean() - cads[-1].y)  # el personaje mira hacia -y
        piso.append(min(bajo['Left'][-1], bajo['Right'][-1]))
    dy = [0.0] * len(cuadros)
    if a.name == 'walk':
        # lo que retrocede el pie apoyado respecto a la cadera es lo que avanza el cuerpo
        paso = []
        for i in range(1, len(cuadros)):
            l = min(zapatos, key=lambda l: bajo[l][i] + bajo[l][i - 1])
            paso.append(frente[l][i] - frente[l][i - 1])
        medio = sum(paso) / len(paso)
        dy = [cads[0].y - medio * i - cads[i].y for i in range(len(cuadros))]
        seg = (cuadros[-1] - cuadros[0]) / bpy.context.scene.render.fps
        print('PASOS', round(-(cads[-1].y - cads[0].y) / seg, 3), '->', round(medio * len(paso) / seg, 3), 'm/s')
    inv = (arm.matrix_world.to_3x3() @ cad.bone.matrix_local.to_3x3()).inverted()
    for i in range(len(cuadros)):
        d = inv @ Vector((0, dy[i], -piso[i]))
        for e in range(3):
            fcs[e].keyframe_points[i].co.y += d[e]
    for e in range(3):
        fcs[e].update()
    arm.animation_data.action = None
    print('PISO', a.name, 'zapatos entre', round(float(min(piso)), 3), 'y', round(float(max(piso)), 3), '-> 0')

if falda:
    for a in acciones:
        pisar(a)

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
