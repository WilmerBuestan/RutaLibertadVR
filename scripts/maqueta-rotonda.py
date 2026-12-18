# Maqueta del Hemiciclo de la Rotonda de Guayaquil (modelo de Jzero_95, CC BY) para el vestíbulo del museo.
# Deja solo el monumento (sin el malecón, las gradas ni la pérgola), a escala de maqueta: 1,05 m de ancho, centrado,
# con el piso de la plaza en 0 y el frente hacia +Z de la app. Lo que queda bajo 0 lo tapa el pedestal.
#   blender -b --factory-startup -P scripts/maqueta-rotonda.py -- roundabout_monument.glb salida.glb
# Después: gltf-transform resize a 512 px, jpeg y prune (ver docs/MODELOS.md).
# Las caras se bajan aquí y no con gltf-transform: cada cara trae sus normales y allá no se juntaban.
import bpy, bmesh, math, sys
from mathutils import Matrix, Vector

entrada, salida = sys.argv[sys.argv.index('--') + 1:][:2]
X, Y = (195, 497), (255, 600)  # el monumento dentro del modelo
PISO, ANCHO = 48, 1.05
REPETIDAS = ('Material2.022',)  # las mismas palmeras con las caras al revés: basta una, de dos lados
# el mármol: se disuelven solo las caras planas; juntando vértices se torcían las gradas y las cornisas
MARMOL = ('Material2.010', 'Material2.033', 'Material3.002', 'Material2.003')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=entrada)
quedan = []
for o in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
    p = [o.matrix_world @ v.co for v in o.data.vertices]
    cabe = o.data.polygons and all(X[0] <= q.x <= X[1] and Y[0] <= q.y <= Y[1] for q in p)
    if cabe and o.name not in REPETIDAS:
        quedan.append(o)
e = ANCHO / (X[1] - X[0])
centro = Vector((sum(X) / 2, sum(Y) / 2, PISO))
m = Matrix.Rotation(3.141592653589793, 4, 'Z') @ Matrix.Scale(e, 4) @ Matrix.Translation(-centro)
for o in quedan:
    if o.data.users > 1:
        o.data = o.data.copy()
    o.data.transform(m @ o.matrix_world)
    o.parent = None
    o.matrix_world = Matrix.Identity(4)
for o in list(bpy.context.scene.objects):
    if o not in quedan:
        bpy.data.objects.remove(o)
for o in quedan:
    o.select_set(True)
MAXIMO = 6000  # caras por pieza
for o in quedan:
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0002)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    if 'custom_normal' in o.data.attributes:
        o.data.attributes.remove(o.data.attributes['custom_normal'])
    n = len(o.data.polygons)
    if o.name in MARMOL:
        d = o.modifiers.new('bajar', 'DECIMATE')
        d.decimate_type = 'DISSOLVE'
        d.angle_limit = math.radians(6)
        d.delimit = {'MATERIAL', 'UV'}
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier='bajar')
    elif n > MAXIMO:
        d = o.modifiers.new('bajar', 'DECIMATE')
        d.ratio = MAXIMO / n
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier='bajar')
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
for o in quedan:
    o.select_set(True)
    for m in o.data.materials:
        m.use_backface_culling = False
print('piezas', len(quedan), 'caras', sum(len(p.vertices) - 2 for o in quedan for p in o.data.polygons))
bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB', use_selection=True)
