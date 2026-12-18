# Mayordomo de la entrada: «Indian Man in suit» (Pixel_Monster, CC BY) sin las gafas oscuras y con guantes blancos, en
# una sola malla, con las animaciones de Mixamo pasadas a su esqueleto (tiene otros huesos que los de Mixamo: se copia
# el giro de cada hueso en el mundo respecto a la pose T) y una reverencia hecha aquí.
#
#   blender -b --factory-startup -P scripts/mayordomo.py -- "recursos-fuente/modelos/plaza grande/indian_man_in_suit.glb" \
#     "recursos-fuente/modelos/calderonT/Standing Idle.fbx" recursos-fuente/modelos/calderonT/Talking.fbx public/modelos/mayordomo.glb
import bpy, sys, math, re
from mathutils import Matrix, Quaternion, Vector

hombre, f_idle, f_talk, salida = sys.argv[sys.argv.index('--') + 1:]
CARAS = 26000
REVERENCIA = {'Spine': 10, 'Spine1': 20, 'Spine2': 30, 'Neck': 34, 'Head': 40}  # grados hacia adelante, acumulados
DURA = 2.8  # segundos

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.fps = 30
bpy.ops.import_scene.gltf(filepath=hombre)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
arm.animation_data_clear()
for p in arm.pose.bones:
    p.matrix_basis = Matrix.Identity(4)
    p.rotation_mode = 'QUATERNION'
for a in list(bpy.data.actions):
    bpy.data.actions.remove(a)

# ---- Malla: fuera gafas, pestañas, córneas y dientes; guantes blancos ----
mallas = []
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
    mat = o.active_material.name if o.active_material else ''
    if not any(m.type == 'ARMATURE' for m in o.modifiers) or re.search('glasses|Eyelash|Cornea|Teeth', mat):
        bpy.data.objects.remove(o, do_unlink=True)
        continue
    if mat.startswith('AvatarBody'):  # del cuerpo solo se ven las manos
        g = bpy.data.materials.new('guantes')
        g.use_nodes = True
        b = next(n for n in g.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        b.inputs['Base Color'].default_value = (0.8, 0.79, 0.76, 1)
        b.inputs['Roughness'].default_value = 0.8
        o.data.materials.clear()
        o.data.materials.append(g)
    mallas.append(o)
for m in {m for o in mallas for m in o.data.materials}:  # solo color: el resto pesa y la app no lo usa
    b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    for e in ('Normal', 'Metallic', 'Roughness', 'Alpha'):
        for l in list(b.inputs[e].links):
            m.node_tree.links.remove(l)
    b.inputs['Metallic'].default_value = 0
    b.inputs['Alpha'].default_value = 1
total = sum(len(o.data.polygons) for o in mallas)
for o in mallas:
    bpy.context.view_layer.objects.active = o
    if len(o.data.polygons) > 3000:
        d = o.modifiers.new('d', 'DECIMATE')
        d.ratio = min(1, CARAS / total)
        bpy.ops.object.modifier_move_to_index(modifier='d', index=0)
        bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.object.select_all(action='DESELECT')
for o in mallas:
    o.select_set(True)
bpy.ops.object.join()
malla = bpy.context.view_layer.objects.active
for img in bpy.data.images:
    if img.size[0] > 1024:
        img.scale(1024, max(1, int(1024 * img.size[1] / img.size[0])))

# ---- Animaciones ----
corto = lambda n: re.sub(r'_0\d+$', '', n.split(':')[-1])
orden = []
def bajar(b):
    orden.append(b)
    for h in b.children:
        bajar(h)
for b in arm.data.bones:
    if not b.parent:
        bajar(b)
A = arm.matrix_world.to_quaternion()
esc = arm.matrix_world.to_scale()[0]
reposo = {b.name: b.matrix_local.copy() for b in orden}
WT = {b.name: A @ reposo[b.name].to_quaternion() for b in orden}
cad = next(b.name for b in orden if corto(b.name) == 'Hips')
alto_t = (arm.matrix_world @ reposo[cad].translation).z

def leer(ruta):
    """Por cuadro: giro de cada hueso respecto a la pose T (en el mundo) y cuánto se mueve la cadera / su alto"""
    antes = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=ruta, automatic_bone_orientation=False)
    nuevos = [o for o in bpy.data.objects if o not in antes]
    s = next(o for o in nuevos if o.type == 'ARMATURE')
    Q = s.matrix_world.to_quaternion()
    r = {corto(b.name): (b.name, (Q @ b.matrix_local.to_quaternion()).inverted()) for b in s.data.bones}
    h = r['Hips'][0]
    h0 = s.matrix_world @ s.data.bones[h].head_local
    f0, f1 = (int(round(x)) for x in s.animation_data.action.frame_range)
    cuadros = []
    for f in range(f0, f1 + 1):
        sc.frame_set(f)
        cuadros.append(({k: (Q @ s.pose.bones[n].matrix.to_quaternion()) @ inv for k, (n, inv) in r.items()},
                        (s.matrix_world @ s.pose.bones[h].head - h0) / h0.z))
    for o in nuevos:
        bpy.data.objects.remove(o, do_unlink=True)
    return cuadros

def escribir(nombre, cuadros):
    a = bpy.data.actions.new(nombre)
    arm.animation_data_create()
    arm.animation_data.action = a
    previo = {}
    for i, (giros, mov) in enumerate(cuadros):
        M = {}
        for b in orden:
            n = b.name
            base = M[b.parent.name] @ reposo[b.parent.name].inverted() @ reposo[n] if b.parent else reposo[n].copy()
            q = Quaternion()
            g = giros.get(corto(n))
            if g is not None:
                q = base.to_quaternion().inverted() @ A.inverted() @ g @ WT[n]
            if n in previo and q.dot(previo[n]) < 0:
                q.negate()
            previo[n] = q
            loc = Vector()
            if n == cad:
                loc = base.to_quaternion().inverted() @ A.inverted() @ (mov * alto_t / esc)
            M[n] = base @ Matrix.Translation(loc) @ q.to_matrix().to_4x4()
            if g is None:
                continue
            p = arm.pose.bones[n]
            p.rotation_quaternion = q
            p.keyframe_insert('rotation_quaternion', frame=i + 1)
            if n == cad:
                p.location = loc
                p.keyframe_insert('location', frame=i + 1)
    arm.animation_data.action = None
    tr = arm.animation_data.nla_tracks.new()
    tr.name = nombre
    st = tr.strips.new(nombre, 1, a)
    if hasattr(st, 'action_slot') and a.slots:
        st.action_slot = a.slots[0]
    print('ANIMACION', nombre, len(cuadros))

idle = leer(f_idle)
talk = leer(f_talk)
escribir('idle', idle)
escribir('talk', talk)
# reverencia: la espalda se inclina desde la cadera y vuelve; los brazos cuelgan a plomo
n = int(DURA * 30)
saludo = []
for i in range(n + 1):
    t = i / n
    s = min(1, t / 0.35, (1 - t) / 0.4)
    s = s * s * (3 - 2 * s)
    giros, mov = idle[i % len(idle)]
    giros = dict(giros)
    for h, g in REVERENCIA.items():
        giros[h] = Quaternion((1, 0, 0), math.radians(g * s)) @ giros[h]  # mira a -y: +x lo inclina adelante
    saludo.append((giros, mov + Vector((0, 0.05 * s, 0))))
escribir('saludo', saludo)

bpy.ops.object.select_all(action='DESELECT')
for o in [malla, arm] + [o for o in bpy.data.objects if o.type == 'EMPTY']:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB', use_selection=True, export_animations=True,
                          export_animation_mode='NLA_TRACKS', export_image_format='WEBP', export_image_quality=80)
print('MAYORDOMO caras', len(malla.data.polygons), 'alto', [round(x, 2) for x in malla.dimensions])
