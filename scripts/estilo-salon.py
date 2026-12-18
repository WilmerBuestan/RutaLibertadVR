# Saca del escaneo del Salón de época (Caspar Herman Storm, Ladegården; Tidvis, CC BY 4.0) lo que viste las Galerías:
#  1. fotos de frente (ortogonales, 300 px por metro) de las cuatro paredes y del piso, sin los muebles de adelante
#     (la cámara solo ve los últimos centímetros): con ellas scripts/estilo-salon-texturas.py arma las texturas;
#  2. la lámpara de cristal (araña) que cuelga del medio del techo, recortada del escaneo, con su textura propia
#     horneada (UV nuevas; su pedazo del atlas está repartido por todo el atlas) → public/modelos/arana-salon.glb.
#
#   blender -b --factory-startup -P scripts/estilo-salon.py -- caspar_herman_storms_salong_-_ladegarden.glb CARPETA
#   (CARPETA: donde quedan las fotos, por ejemplo recursos-fuente/salon/)
import bpy, bmesh, math, os, sys
from mathutils import Matrix, Vector

entrada, carpeta = sys.argv[sys.argv.index('--') + 1:]
os.makedirs(carpeta, exist_ok=True)
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=entrada)
for o in list(bpy.data.objects):
    if o.type == 'MESH' and not o.material_slots:
        bpy.data.objects.remove(o)
# enderezar (viene girado 45°, como en scripts/salon.py)
R = Matrix.Rotation(math.radians(45), 4, 'Z')
for o in bpy.data.objects:
    if o.parent is None:
        o.matrix_world = R @ o.matrix_world
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
sc = bpy.context.scene


def rayo(o, d):
    ok, loc, *_ = sc.ray_cast(dg, Vector(o), Vector(d))
    return loc if ok else None


C = Vector((0.35, 0.86, 2.6))
med = lambda l: sorted(l)[len(l) // 2]
piso = rayo(C, (0, 0, -1)).z
x0 = med([rayo(C + Vector((0, d, 0)), (-1, 0, 0)).x for d in (-3, -1.5, 0, 1.5, 3)])
x1 = med([rayo(C + Vector((0, d, 0)), (1, 0, 0)).x for d in (-3, -1.5, 0, 1.5, 3)])
y0 = med([rayo(C + Vector((d, 0, 0)), (0, -1, 0)).y for d in (-2.5, -1, 0, 1, 2.5)])
y1 = med([rayo(C + Vector((d, 0, 0)), (0, 1, 0)).y for d in (-2.5, -1, 0, 1, 2.5)])
techo = rayo(Vector((x0 + 1, y0 + 1, 2.5)), (0, 0, 1)).z
print('MEDIDAS', [round(v, 2) for v in (x0, x1, y0, y1, piso, techo)])

# ---- 1. Fotos de frente ----
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.light = 'FLAT'
sc.display.shading.color_type = 'TEXTURE'
sc.view_settings.view_transform = 'Standard'
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
sc.collection.objects.link(cam)
sc.camera = cam
cam.data.type = 'ORTHO'
PXM = 300
H = techo - piso


def foto(nombre, pos, rot, ancho, alto, cerca, lejos):
    cam.location, cam.rotation_euler = pos, rot
    cam.data.ortho_scale = max(ancho, alto)
    cam.data.clip_start, cam.data.clip_end = cerca, lejos
    sc.render.resolution_x, sc.render.resolution_y = int(ancho * PXM), int(alto * PXM)
    sc.render.filepath = os.path.join(carpeta, nombre + '.png')
    bpy.ops.render.render(write_still=True)


zc, d = piso + H / 2, 0.45
foto('pared-norte', ((x0 + x1) / 2, y1 - d, zc), (math.radians(90), 0, 0), x1 - x0, H, 0.01, 0.8)
foto('pared-sur', ((x0 + x1) / 2, y0 + d, zc), (math.radians(90), 0, math.pi), x1 - x0, H, 0.01, 0.8)
foto('pared-este', (x1 - d, (y0 + y1) / 2, zc), (math.radians(90), 0, -math.pi / 2), y1 - y0, H, 0.01, 0.8)
foto('pared-oeste', (x0 + d, (y0 + y1) / 2, zc), (math.radians(90), 0, math.pi / 2), y1 - y0, H, 0.01, 0.8)
foto('piso', ((x0 + x1) / 2, (y0 + y1) / 2, piso + 0.12), (0, 0, 0), x1 - x0, y1 - y0, 0.01, 0.25)

# ---- 2. La araña de cristal ----
# dónde cuelga: los rayos hacia arriba desde el medio que chocan algo bastante más abajo del techo
golpes = []
for i in range(-15, 16):
    for j in range(-15, 16):
        p = Vector(((x0 + x1) / 2 + i * 0.1, (y0 + y1) / 2 + j * 0.1, 1.8))
        h = rayo(p, (0, 0, 1))
        if h and h.z < techo - 0.5:
            golpes.append(h)
cx = sum(h.x for h in golpes) / len(golpes)
cy = sum(h.y for h in golpes) / len(golpes)
abajo = min(h.z for h in golpes)
print('ARANA', round(cx, 2), round(cy, 2), 'desde', round(abajo, 2), len(golpes))
mallas = [o for o in bpy.data.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in mallas:
    o.select_set(True)
bpy.context.view_layer.objects.active = mallas[0]
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bm = bmesh.new()
bm.from_mesh(ob.data)
RADIO, TOPE = 0.75, techo - 0.12
fuera = [f for f in bm.faces
         if not (math.hypot(f.calc_center_median().x - cx, f.calc_center_median().y - cy) < RADIO
                 and abajo - 0.15 < f.calc_center_median().z < TOPE)]
bmesh.ops.delete(bm, geom=fuera, context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
me = bpy.data.meshes.new('arana')
bm.to_mesh(me)
bm.free()
atlas = next(n for n in ob.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE').image
arana = bpy.data.objects.new('arana', me)
sc.collection.objects.link(arana)
for o in list(bpy.data.objects):
    if o is not arana and o.type == 'MESH':
        bpy.data.objects.remove(o)
# su pedazo de textura está repartido por todo el atlas: se hornea a una textura propia con UV nuevas
me.uv_layers[0].name = 'atlas'
me.uv_layers.new(name='propia')
me.uv_layers.active = me.uv_layers['propia']
bpy.context.view_layer.objects.active = arana
arana.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.003)
bpy.ops.object.mode_set(mode='OBJECT')
LADO = 1024
textura = bpy.data.images.new('arana', LADO, LADO)
mat = bpy.data.materials.new('arana')
mat.use_nodes = True
N, L = mat.node_tree.nodes, mat.node_tree.links
for n in list(N):
    N.remove(n)
uv_atlas = N.new('ShaderNodeUVMap'); uv_atlas.uv_map = 'atlas'
t_atlas = N.new('ShaderNodeTexImage'); t_atlas.image = atlas
emi = N.new('ShaderNodeEmission')
sal = N.new('ShaderNodeOutputMaterial')
L.new(uv_atlas.outputs['UV'], t_atlas.inputs['Vector'])
L.new(t_atlas.outputs['Color'], emi.inputs['Color'])
L.new(emi.outputs['Emission'], sal.inputs['Surface'])
destino = N.new('ShaderNodeTexImage'); destino.image = textura
N.active = destino
me.materials.clear()
me.materials.append(mat)
sc.render.engine = 'CYCLES'
sc.cycles.samples = 1
sc.render.bake.margin = 4
bpy.ops.object.bake(type='EMIT', margin=4, use_clear=True)
# el material final: la textura horneada con las UV propias
for n in list(N):
    N.remove(n)
bsdf = N.new('ShaderNodeBsdfPrincipled')
t = N.new('ShaderNodeTexImage'); t.image = textura
sal = N.new('ShaderNodeOutputMaterial')
L.new(t.outputs['Color'], bsdf.inputs['Base Color'])
L.new(bsdf.outputs['BSDF'], sal.inputs['Surface'])
me.uv_layers.remove(me.uv_layers['atlas'])
# el punto de colgar arriba, en el origen
for v in me.vertices:
    v.co -= Vector((cx, cy, TOPE))
textura.pack()
print('ARANA', len(me.polygons), 'caras · alto', round(TOPE - abajo, 2), 'm')
bpy.ops.export_scene.gltf(filepath=os.path.join(RAIZ, 'public/modelos/arana-salon.glb'), export_format='GLB',
                          export_image_format='JPEG', export_jpeg_quality=88, export_normals=False)
