# Cuerpo del visitante en las gafas, recortado del modelo de Calderón (uniforme patriota):
#  - cuerpo.glb: torso y piernas, sin cabeza ni brazos (al mirar abajo ves tu casaca y tus botas);
#  - mano-izq.glb y mano-der.glb: antebrazo con la manga y la mano, para ponerlos en los controles.
#
#   blender -b --factory-startup -P scripts/cuerpo-jugador.py -- public/modelos/abdon-calderon.glb public/modelos/jugador
#
# Usa la pose de reposo (pose T) del esqueleto de Mixamo. Cada vértice va a la parte del hueso que más lo mueve.
# Las manos salen orientadas como el "grip" de WebXR: dedos hacia -Z, pulgar hacia +Y, palma hacia el centro, y el
# origen en la palma. Los dedos se doblan un poco, como quien sostiene el control.
import bpy, bmesh, sys, math, os, mathutils

src, carpeta = sys.argv[sys.argv.index('--') + 1:]
os.makedirs(carpeta, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
malla = next(o for o in bpy.data.objects if o.type == 'MESH' and o.vertex_groups)
for o in list(bpy.data.objects):
    if o not in (arm, malla):
        bpy.data.objects.remove(o, do_unlink=True)
arm.animation_data_clear()

# Pose T de reposo, con los dedos algo doblados
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='POSE')
for pb in arm.pose.bones:
    pb.rotation_mode = 'XYZ'
    pb.rotation_euler = (0, 0, 0)
    pb.location = (0, 0, 0)
    corto = pb.name.split(':')[-1]
    if any(d in corto for d in ('Index', 'Middle', 'Ring', 'Pinky')) and corto[-1] in '123':
        # en Mixamo los dedos se doblan alrededor de su eje Z local; el signo cambia de lado
        pb.rotation_euler = (0, 0, math.radians(35 if 'Left' in corto else -35))
bpy.ops.object.mode_set(mode='OBJECT')
bpy.context.view_layer.update()

def hueso(n):
    return arm.matrix_world @ arm.pose.bones['mixamorig:' + n].head

# Malla deformada, en coordenadas del mundo
dg = bpy.context.evaluated_depsgraph_get()
base = bpy.data.meshes.new_from_object(malla.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
base.transform(malla.matrix_world)
nombres = {g.index: g.name.split(':')[-1] for g in malla.vertex_groups}
dominante = []
for v in malla.data.vertices:
    g = max(v.groups, key=lambda e: e.weight, default=None)
    dominante.append(nombres[g.group] if g else '')

def parte(nombre, quedarse):
    me = base.copy()
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    fuera = [v for v in bm.verts if not quedarse(v.index, v.co)]
    bmesh.ops.delete(bm, geom=fuera, context='VERTS')
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(ob)
    print('PARTE', nombre, len(me.vertices), 'vértices')
    return ob

BRAZO = ('Arm', 'ForeArm', 'Hand')
def es_brazo(n):
    n = n.replace('Left', '').replace('Right', '')
    return n in BRAZO or n.startswith('Hand')

# Sin cabeza, cuello, hombros ni brazos, y nada por encima del pecho (1,36 m): al mirar abajo, los hombros vistos
# desde arriba tapaban todo lo demás
cuerpo = parte('cuerpo', lambda i, co: co.z < 1.36 and dominante[i] not in ('Head', 'HeadTop_End', 'Neck') and
               'Shoulder' not in dominante[i] and not es_brazo(dominante[i]))

def mano(lado):
    L = 'Left' if lado == 'izq' else 'Right'
    s = 1 if lado == 'izq' else -1  # en pose T la mano izquierda apunta a +X
    muneca = hueso(L + 'Hand')
    # mano entera y el antebrazo hasta 18 cm antes de la muñeca
    ob = parte('mano-' + lado, lambda i, co: dominante[i].startswith(L + 'Hand') or
               (dominante[i] == L + 'ForeArm' and (co.x - muneca.x) * s > -0.18))
    # origen en la palma (8 cm después de la muñeca), luego girar: dedos a +Y de Blender (-Z del glTF), pulgar
    # arriba y palma hacia el centro
    palma = muneca + mathutils.Vector((0.08 * s, 0, 0))
    m = (mathutils.Matrix.Rotation(math.radians(-90 * s), 4, 'Y') @
         mathutils.Matrix.Rotation(math.radians(90 * s), 4, 'Z') @
         mathutils.Matrix.Translation(-palma))
    ob.data.transform(m)
    return ob

manos = [mano('izq'), mano('der')]
print('CUELLO', [round(x, 3) for x in hueso('Neck')], 'CABEZA', [round(x, 3) for x in hueso('Head')])

for o in (arm, malla):
    bpy.data.objects.remove(o, do_unlink=True)
for img in bpy.data.images:
    if img.size[0] > 1024:
        img.scale(1024, max(1, int(1024 * img.size[1] / img.size[0])))
for ob in [cuerpo] + manos:
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(carpeta, ob.name + '.glb'), export_format='GLB',
                              use_selection=True, export_image_format='WEBP', export_image_quality=80)
