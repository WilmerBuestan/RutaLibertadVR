# Cordillera alrededor de la plaza, vista de lejos: el Pichincha, alto, al oeste y lomas más bajas en el resto.
# Del modelo que pasó Wilmer («MoosStock Mountain Peak», Shahriar Shahrabi, CC BY; 455 mil caras, 109 MB) se toman el
# relieve y las grietas de la roca, y con ellos se esculpe un anillo continuo. Los colores (bosque, pajonal, roca), la luz
# del atardecer y la bruma van pintados en la textura: en la app es una sola llamada de dibujo.
#
#   blender -b --factory-startup -P scripts/montanas.py -- "recursos-fuente/modelos/plaza grande/montanas.glb" src/data/ambiente.json public/modelos/montanas.glb
import bpy, sys, math, json, os, tempfile
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

entrada, ambiente, salida = sys.argv[sys.argv.index('--') + 1:]
PISO = -0.7
R0, R1 = 250.0, 440.0  # desde dónde y hasta dónde va el anillo (metros desde el museo)
# cumbres: ángulo (0 = este, 90 = sur, 180 = oeste), distancia, alto, ancho, giro del modelo
CUMBRES = [
    (176, 372, 168, 330, 20), (203, 366, 140, 290, 140), (152, 362, 122, 270, 250), (226, 356, 96, 230, 60), (129, 356, 92, 230, 320),
    (106, 356, 72, 210, 110), (82, 360, 84, 230, 200), (58, 356, 62, 200, 30), (33, 366, 70, 220, 290), (8, 388, 58, 220, 80),
    (-18, 366, 72, 220, 170), (-44, 358, 60, 200, 350), (-68, 360, 78, 220, 230), (-92, 356, 62, 210, 45), (-114, 356, 84, 230, 120),
]
NA, NR = 360, 22  # malla
TA, TR = 4096, 512  # textura

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=entrada)
sc = bpy.context.scene
mallas = []
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
    if 'moosstock' in o.name:
        mallas.append(o)
    else:
        bpy.data.objects.remove(o, do_unlink=True)  # la esfera con la foto del cielo

# ---- Relieve y color de la cumbre, vistos desde arriba ----
pts, caras = [], []
for o in mallas:
    n, m = len(pts), o.matrix_world
    pts += [m @ v.co for v in o.data.vertices]
    caras += [[n + i for i in p.vertices] for p in o.data.polygons]
P = np.array(pts)
mn, mx = P.min(0), P.max(0)
lado = max(mx[0] - mn[0], mx[1] - mn[1])
cx, cy = (mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2
G = 384
arbol = BVHTree.FromPolygons(pts, caras)
alt = np.full((G, G), np.nan)
for j in range(G):
    for i in range(G):
        r = arbol.ray_cast(Vector((cx + ((i + .5) / G - .5) * lado, cy + ((j + .5) / G - .5) * lado, mx[2] + 1)), Vector((0, 0, -1)))[0]
        if r:
            alt[j, i] = (r.z - mn[2]) / (mx[2] - mn[2])
hay = ~np.isnan(alt)
# fuera del escaneo la ladera sigue bajando
paso = 1 / G
for _ in range(2 * G):
    falta = np.isnan(alt)
    if not falta.any():
        break
    q = np.pad(alt, 1, constant_values=np.nan)
    vec = np.stack([q[:-2, 1:-1], q[2:, 1:-1], q[1:-1, :-2], q[1:-1, 2:], q[:-2, :-2], q[2:, 2:], q[:-2, 2:], q[2:, :-2]])
    cuenta = (~np.isnan(vec)).sum(0)
    media = np.where(cuenta > 0, np.nansum(vec, 0) / np.maximum(cuenta, 1), np.nan)
    alt = np.where(falta, media - 1.3 * paso, alt)

def suave(a, n, veces=3):
    """Promedio de n×n, repetido (parecido a un desenfoque gaussiano); los bordes se repiten"""
    for _ in range(veces):
        for eje in (0, 1):
            q = np.pad(a, [(n, n) if e == eje else (0, 0) for e in (0, 1)], mode='edge')
            c = np.cumsum(q, axis=eje)
            a = (np.take(c, range(2 * n, q.shape[eje]), eje) - np.take(c, range(0, q.shape[eje] - 2 * n), eje)) / (2 * n)
    return a
orilla = suave(hay.astype(float), 8)
alt = np.where(hay, alt, suave(alt, 4)) * 1.0
cam = bpy.data.cameras.new('c')
cam.type, cam.ortho_scale = 'ORTHO', lado
co = bpy.data.objects.new('c', cam)
co.location = (cx, cy, mx[2] + 5)
sc.collection.objects.link(co)
sc.camera = co
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.color_type, sc.display.shading.light = 'TEXTURE', 'FLAT'
sc.render.resolution_x = sc.render.resolution_y = 1024
sc.render.film_transparent = True
sc.render.filepath = os.path.join(tempfile.mkdtemp(), 'arriba.png')
bpy.ops.render.render(write_still=True)
im = bpy.data.images.load(sc.render.filepath)
foto = np.array(im.pixels[:]).reshape(1024, 1024, 4)
gris = np.where(foto[..., 3] > .5, foto[..., :3].mean(2), np.nan)
gris = np.where(np.isnan(gris), np.nanmean(gris), gris)
grieta = np.clip(gris / (suave(gris, 24) + .02), .4, 1.7)  # solo el dibujo: un lado venía azul y a la sombra

def leer(a, u, v):
    """Muestra con interpolación; fuera del cuadro repite el borde"""
    h, w = a.shape
    x, y = np.clip(u * w - .5, 0, w - 1.001), np.clip(v * h - .5, 0, h - 1.001)
    i, j = x.astype(int), y.astype(int)
    fx, fy = x - i, y - j
    return (a[j, i] * (1 - fx) + a[j, i + 1] * fx) * (1 - fy) + (a[j + 1, i] * (1 - fx) + a[j + 1, i + 1] * fx) * fy

azar = np.random.default_rng(1822)
ruidos = [azar.random((64, 64)) for _ in range(4)]
def ruido(x, z, metros, k):
    """Manchas suaves del tamaño pedido (se repiten cada 64)"""
    a = ruidos[k]
    u, v = x / metros, z / metros
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    s = lambda t: t * t * (3 - 2 * t)
    fx, fy = s(u - i), s(v - j)
    q = lambda b, c: a[c % 64, b % 64]
    return (q(i, j) * (1 - fx) + q(i + 1, j) * fx) * (1 - fy) + (q(i, j + 1) * (1 - fx) + q(i + 1, j + 1) * fx) * fy

def terreno(x, z):
    """Alto del suelo y dibujo de la roca en cada punto"""
    alto = 10 + 16 * ruido(x, z, 60, 0) + 7 * ruido(x, z, 22, 1)
    dib = .8 + .4 * ruido(x, z, 5, 2)
    for ang, r, h, ancho, giro in CUMBRES:
        a, g = math.radians(ang), math.radians(giro)
        dx, dz = (x - r * math.cos(a)) / ancho, (z - r * math.sin(a)) / ancho
        u, v = dx * math.cos(g) - dz * math.sin(g) + .5, dx * math.sin(g) + dz * math.cos(g) + .5
        fuera = np.maximum(np.maximum(-u, u - 1), np.maximum(-v, v - 1)).clip(0)
        m = (leer(alt, u, v) - 1.3 * fuera) * h
        k = np.clip((m - alto) / 10 + .5, 0, 1)  # unión suave entre laderas
        alto = alto * (1 - k) + m * k + 2.5 * k * (1 - k)
        dib = dib * (1 - k) + leer(grieta, u, v) * k
    r = np.hypot(x, z)
    t = np.clip((r - R0) / 55, 0, 1)
    return alto * t * t * (3 - 2 * t), dib

# ---- Textura: ángulo a lo ancho, distancia a lo alto ----
A = (np.arange(TA) + .5) / TA * 2 * math.pi
R = R0 + (np.arange(TR) + .5) / TR * (R1 - R0)
aa, rr = np.meshgrid(A, R)
x, z = rr * np.cos(aa), rr * np.sin(aa)
alto, dib = terreno(x, z)
e = .8
hx, hz = (terreno(x + e, z)[0] - alto) / e, (terreno(x, z + e)[0] - alto) / e
n = np.stack([-hx, np.ones_like(hx), -hz], -1)
n /= np.linalg.norm(n, axis=-1, keepdims=True)
amb = json.load(open(ambiente))
sol = np.array(amb['sol']) + np.array([0, .22, 0])  # un poco más alto, para que dibuje las laderas
sol /= np.linalg.norm(sol)
luz = np.clip((n * sol).sum(-1), 0, 1)
hexa = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
S = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))[..., None]
mancha = ruido(x, z, 26, 3) * .6 + ruido(x, z, 9, 1) * .4
bosque, pasto, pajonal, roca = (np.array(c) for c in ((.19, .25, .15), (.36, .42, .21), (.50, .45, .27), (.45, .40, .37)))
c = bosque + (pasto - bosque) * S(mancha, .42, .60)
c = c + (pajonal - c) * S(alto + 34 * (mancha - .5), 42, 72)
empinado = np.hypot(hx, hz)
c = c + (roca - c) * np.maximum(S(alto + 40 * (mancha - .5), 96, 128), S(empinado, 1.0, 1.7) * S(alto, 45, 80))
c = c * np.clip(1 + (dib - 1) * .75, .5, 1.4)[..., None]
c = c * (np.array([.62, .60, .74]) + 1.15 * np.array([1.0, .70, .48]) * luz[..., None])
# bruma: más espesa en el valle y a lo lejos
bruma = hexa(amb['app']['bruma'])
f = .20 + .22 * (rr - R0) / (R1 - R0) + .34 * np.exp(-alto / 22)
c = c * (1 - f[..., None]) + bruma * .92 * f[..., None]
img = bpy.data.images.new('montanas', TA, TR)
img.pixels = np.concatenate([np.clip(c, 0, 1), np.ones((TR, TA, 1))], -1).astype(np.float32).ravel()
img.pack()

# ---- Malla (z de la planta al sur: en Blender va en -y) ----
vs, fs, uv = [], [], []
Ag = np.arange(NA + 1) / NA * 2 * math.pi
Rg = R0 + np.arange(NR + 1) / NR * (R1 - R0)
ga, gr = np.meshgrid(Ag, Rg)
gx, gz = gr * np.cos(ga), gr * np.sin(ga)
h, _ = terreno(gx, gz)
for j in range(NR + 1):
    for i in range(NA + 1):
        vs.append((gx[j, i], -gz[j, i], PISO + h[j, i]))
        uv.append((i / NA, min(max(j / NR, .5 / TR), 1 - .5 / TR)))
w = NA + 1
for j in range(NR):
    for i in range(NA):
        q = j * w + i
        fs.append((q, q + w, q + w + 1, q + 1))
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
me = bpy.data.meshes.new('montanas')
me.from_pydata(vs, [], fs)
capa = me.uv_layers.new(name='UV').data
for l in me.loops:
    capa[l.index].uv = uv[l.vertex_index]
if me.polygons[0].normal.z < 0:
    me.flip_normals()
mat = bpy.data.materials.new('montanas')
mat.use_nodes = True
t = mat.node_tree.nodes.new('ShaderNodeTexImage')
t.image = img
mat.node_tree.links.new(t.outputs['Color'], next(q for q in mat.node_tree.nodes if q.type == 'BSDF_PRINCIPLED').inputs['Base Color'])
me.materials.append(mat)
o = bpy.data.objects.new('montanas', me)
sc.collection.objects.link(o)
bpy.context.view_layer.objects.active = o
o.select_set(True)
bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB', use_selection=True, export_normals=False, export_image_format='WEBP', export_image_quality=85)
print('MONTANAS caras', len(me.polygons) * 2, 'alto máximo', round(float(h.max()), 1))
