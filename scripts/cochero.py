# Carretero sentado, con las riendas en las manos: el hombre de los aguadores en otra pose, quieto y sin huesos (la carreta
# lo lleva y Carretas.jsx lo mece). El poncho cae sobre las piernas con la simulación de tela de Blender.
# El origen queda en el banco, donde se sienta; mira hacia +z de la app. Mallas: 'cochero' y 'cochero-poncho'.
#
#   blender -b --factory-startup -P scripts/cochero.py -- public/modelos/aguadores.glb public/modelos/cochero.glb
import bpy, bmesh, sys
from mathutils import Matrix, Vector

entrada, salida = sys.argv[sys.argv.index('--') + 1:]
ASIENTO = Vector((0, 0.02, 0.80))  # del cuerpo parado: la parte de abajo de la cadera
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=entrada)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
hombre, poncho = bpy.data.objects['hombre'], bpy.data.objects['poncho']
for o in list(bpy.data.objects):
    if o not in (arm, hombre, poncho):
        bpy.data.objects.remove(o)
arm.animation_data_clear()
for b in arm.pose.bones:
    b.matrix_basis = Matrix()
    b.rotation_mode = 'QUATERNION'

def soldar(o, flecos):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.0004)
    if flecos:  # los flecos son triángulos sueltos: la tela cae mejor sin ellos
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(e.is_boundary for e in f.edges)], context='FACES')
    bm.to_mesh(o.data)
    bm.free()
soldar(poncho, True)

# ---- Pose: del cuadro 1 (parado) al 40 (sentado) ----
def apuntar(hueso, direccion):
    """Gira el hueso para que su punta (la junta siguiente) quede en esa dirección"""
    b = arm.pose.bones[hueso]
    sig = {'UpLeg': 'Leg', 'Leg': 'Foot', 'Arm': 'ForeArm', 'ForeArm': 'Hand'}
    lado = 'Left' if hueso.startswith('Left') else 'Right'
    otro = arm.pose.bones[lado + sig[hueso[len(lado):]]]
    bpy.context.view_layer.update()
    de = (otro.matrix.translation - b.matrix.translation).normalized()
    R = de.rotation_difference(Vector(direccion).normalized()).to_matrix().to_4x4()
    t = b.matrix.translation.copy()
    b.matrix = Matrix.Translation(t) @ R @ Matrix.Translation(-t) @ b.matrix
    bpy.context.view_layer.update()
def clave(f):
    for b in arm.pose.bones:
        b.keyframe_insert('rotation_quaternion', frame=f)
        b.keyframe_insert('location', frame=f)
clave(1)
for lado, s in (('Left', 1), ('Right', -1)):
    apuntar(lado + 'UpLeg', (s * .22, -1, -.06))
    apuntar(lado + 'Leg', (s * .03, -.22, -1))
    pie = arm.pose.bones[lado + 'Foot']  # la planta sigue en el piso
    reposo = arm.data.bones[lado + 'Foot'].matrix_local.to_3x3().to_4x4()
    pie.matrix = Matrix.Translation(pie.matrix.translation) @ reposo
    apuntar(lado + 'Arm', (s * .28, -.42, -1))
    apuntar(lado + 'ForeArm', (-s * .22, -1, .02))
clave(40)

# ---- Tela: cae sobre el cuerpo que se sienta ----
choca = hombre.copy()
choca.data = hombre.data.copy()
sc.collection.objects.link(choca)
bm = bmesh.new()
bm.from_mesh(choca.data)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z > 1.40], context='FACES')  # sin cabeza: engancha la tela
bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.0004)
bm.to_mesh(choca.data)
bm.free()
choca.modifiers.new('c', 'COLLISION')
choca.collision.thickness_outer = .016
choca.collision.cloth_friction = 20
poncho.modifiers.clear()
poncho.vertex_groups.clear()
fijo = poncho.vertex_groups.new(name='fijo')
fijo.add([v.index for v in poncho.data.vertices if v.co.z > 1.31], 1, 'REPLACE')
m = poncho.modifiers.new('t', 'CLOTH')
m.settings.quality = 10
m.settings.mass = .4
m.settings.tension_stiffness = m.settings.compression_stiffness = 25
m.settings.bending_stiffness = .6
m.settings.vertex_group_mass = 'fijo'
m.collision_settings.distance_min = .008
m.collision_settings.collision_quality = 4
m.point_cache.frame_start, m.point_cache.frame_end = 1, 90
sc.frame_start, sc.frame_end = 1, 90
for f in range(1, 91):
    sc.frame_set(f)

dg = bpy.context.evaluated_depsgraph_get()
manos = [arm.matrix_world @ arm.pose.bones[l + 'Hand'].matrix.translation - ASIENTO for l in ('Left', 'Right')]
print('MANOS (x, y, z de la app)', [[round(v, 3) for v in (p.x, p.z, -p.y)] for p in manos])
hechos = []
for o, nombre in ((hombre, 'cochero'), (poncho, 'cochero-poncho')):
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
    me.transform(Matrix.Translation(-ASIENTO) @ o.evaluated_get(dg).matrix_world)
    for p in me.polygons:
        p.use_smooth = True
    n = bpy.data.objects.new(nombre, me)
    sc.collection.objects.link(n)
    if nombre == 'cochero':  # se ve de lejos
        d = n.modifiers.new('d', 'DECIMATE')
        d.ratio = .4
        bpy.context.view_layer.objects.active = n
        bpy.ops.object.modifier_apply(modifier='d')
    z = [v.co.z for v in me.vertices]
    y = [v.co.y for v in me.vertices]
    print(nombre, len(me.polygons), 'caras; alto', round(min(z), 2), round(max(z), 2), 'adelante', round(-min(y), 2), 'atrás', round(-max(y), 2))
    assert max(z) < 1 and min(z) > -.6, 'la tela se disparó o la pose salió mal'
    hechos.append(n)
bpy.ops.object.select_all(action='DESELECT')
for o in hechos:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB', use_selection=True, export_animations=False, export_vertex_color='NONE')
print('COCHERO', salida)
