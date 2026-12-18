# Aguadores de la Plaza Grande, según la foto antigua y la lámina que pasó Wilmer: sombrero de paja de copa plana con
# cinta, poncho azul con franjas y flecos, camisa y pantalón blancos remangados, alpargatas, barril o pondo a la espalda
# y balde con correa; y una mujer con rebozo, pollera y pondo de barro.
# El cuerpo es «Man Rigged» (Casco, CC BY), que viene sin esqueleto útil: aquí se le pone uno con los huesos de Mixamo, se
# le hace la ropa (el poncho y el rebozo caen con la simulación de tela de Blender) y se le pasan las animaciones.
#
#   blender -b --factory-startup -P scripts/aguadores.py -- "recursos-fuente/modelos/plaza grande/man_rigged.glb" \
#     "recursos-fuente/modelos/calderonT/Standing Idle.fbx" recursos-fuente/modelos/calderonT/Walking.fbx public/modelos/aguadores.glb
#
# Sale un solo esqueleto con varias mallas; Aguadores.jsx elige cuáles se ven en cada persona:
#   hombre, poncho, mujer, rebozo, carga (barril a la espalda), carga-pondo, balde (con correa), cantaro (en las manos),
#   pondo (en la cadera)
#   y sueltos, sin huesos: suelto-barril, suelto-pondo, suelto-jarro, suelto-balde
# Animaciones: idle, walk, carga (camina con el barril), llena (saca agua y la echa al barril de su derecha), espera
import bpy, sys, math, re
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

hombre, f_idle, f_walk, salida = sys.argv[sys.argv.index('--') + 1:]
H = 1.64
PIEL = (0.80, 0.69, 0.61)  # se multiplica por la textura, que viene muy clara

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.fps = 30
bpy.ops.import_scene.gltf(filepath=hombre)

# ---- Cuerpo: medidas reales, pies en el suelo, mirando a -y ----
partes = {}
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
    clave = o.name.split('_')[0]
    if clave in ('Body', 'Hair', 'Eyes'):
        o.modifiers.clear()
        o.vertex_groups.clear()
        o.data.transform(o.matrix_world)
        partes[clave] = o
alto = max(v.co.z for v in partes['Hair'].data.vertices)
alto = max(alto, max(v.co.z for v in partes['Body'].data.vertices))
imagen = next(n.image for n in partes['Body'].data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE')
for o in partes.values():
    o.parent = None
    o.matrix_world = Matrix.Identity(4)
    o.data.transform(Matrix.Scale(H / alto, 4))
for o in list(bpy.data.objects):
    if o not in partes.values():
        bpy.data.objects.remove(o, do_unlink=True)

def activar(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o

def borrar_caras(o, cond):
    """Borra las caras cuyo centro cumple la condición"""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if cond(f.calc_center_median())], context='FACES')
    bm.to_mesh(o.data)
    bm.free()

def aligerar(o, caras):
    activar(o)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=0.0002)
    bpy.ops.object.mode_set(mode='OBJECT')
    if len(o.data.polygons) > caras:
        d = o.modifiers.new('d', 'DECIMATE')
        d.ratio = caras / len(o.data.polygons)
        bpy.ops.object.modifier_apply(modifier='d')

bpy.data.objects.remove(partes.pop('Hair'), do_unlink=True)  # rubio y con barbita: el pelo se hace abajo
aligerar(partes['Body'], 6000)
aligerar(partes['Eyes'], 500)
cuerpo = partes['Body']

# ---- Atlas: piel (1024) y una paleta para la ropa y los barriles ----
AN, AL = 1536, 1024
w0, h0 = imagen.size
px = np.array(imagen.pixels[:], dtype=np.float32).reshape(h0, w0, 4)
atlas = np.ones((AL, AN, 4), dtype=np.float32)
k = w0 // 2048
def afeitar(x0, x1, y0, y1, muestra):
    """Tapa la barba pintada (lo oscuro de ese recuadro, contado desde abajo) con piel de al lado"""
    caja = px[y0 * k:y1 * k, x0 * k:x1 * k, :3]
    oscuro = caja.mean(axis=2) < .56
    for _ in range(4 * k):
        q = oscuro.copy()
        q[1:] |= oscuro[:-1]; q[:-1] |= oscuro[1:]; q[:, 1:] |= oscuro[:, :-1]; q[:, :-1] |= oscuro[:, 1:]
        oscuro = q
    mx, my = muestra
    caja[oscuro] = px[(my - 4) * k:(my + 4) * k, (mx - 4) * k:(mx + 4) * k, :3].mean(axis=(0, 1))
afeitar(232, 290, 246, 296, (212, 270))
afeitar(206, 306, 196, 216, (256, 186))
atlas[:1024, :1024, :3] = px[:1024 * k:k, :1024 * k:k, :3] * np.array(PIEL)
ojos_px = px[:1024 * k:k, :1024 * k:k, :3]
atlas[0:200, 512:640, :3] = ojos_px[0:200, 512:640]  # los ojos no se tiñen
CELDAS = {}
def celda(nombre, color, i):
    x, y = 1024 + 64 * (i % 8), 512 + 64 * (i // 8)
    atlas[y:y + 64, x:x + 64, :3] = color
    CELDAS[nombre] = ((x + 32) / AN, (y + 32) / AL)
for i, (n, c) in enumerate({'paja': (.86, .78, .60), 'cinta': (.16, .13, .16), 'lienzo': (.86, .83, .76), 'camisa': (.80, .76, .68),
                            'hierro': (.20, .19, .19), 'barro': (.62, .33, .20), 'esmalte': (.88, .88, .85), 'pollera': (.20, .17, .30),
                            'soga': (.55, .45, .30), 'oscuro': (.07, .06, .05), 'ribete': (.62, .20, .26), 'cuero': (.36, .21, .13), 'pelo': (.07, .055, .05), 'esparto': (.66, .56, .40)}.items()):
    celda(n, c, i)
# duelas de madera para los barriles: 512 x 256
azar = np.random.default_rng(1809)
for j in range(16):
    tono = np.array((.46, .31, .19)) * (0.8 + 0.4 * azar.random())
    veta = 0.92 + 0.16 * azar.random((256, 1, 1)) * np.ones((1, 32, 1))
    atlas[768:, 1024 + j * 32:1056 + j * 32, :3] = tono * veta
    atlas[768:, 1024 + j * 32:1027 + j * 32, :3] *= 0.45
img = bpy.data.images.new('aguadores', AN, AL)
img.pixels = np.clip(atlas, 0, 1).ravel()
img.pack()

def material(nombre, textura=None, color=(1, 1, 1)):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = 0.9
    b.inputs['Base Color'].default_value = (*color, 1)
    if textura:
        t = m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image = textura
        m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    return m
M_ATLAS = material('atlas', img)
M_TELA = material('tela', None, (.35, .33, .5))  # las rayas las pone Aguadores.jsx (UV: u a lo ancho, v a lo largo)
M_TELA.use_backface_culling = False

def vestir(o, mat):
    o.data.materials.clear()
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.material_index = 0
        p.use_smooth = True

for o in partes.values():
    for d in o.data.uv_layers.active.data:
        d.uv = (d.uv[0] * 2048 / AN, d.uv[1] * 2)
    o.data.uv_layers.active.name = 'UV'
    vestir(o, M_ATLAS)

def pintar(o, donde):
    """UV de cada cara a una celda de la paleta: donde(centro) → nombre"""
    uv = (o.data.uv_layers.active or o.data.uv_layers.new(name='UV')).data
    for p in o.data.polygons:
        c = CELDAS[donde(p.center)]
        for l in p.loop_indices:
            uv[l].uv = c
    vestir(o, M_ATLAS)

# ---- Esqueleto con los nombres de Mixamo ----
P = lambda x, y, z: Vector((x * H, y * H, z * H))
HUESOS = {
    'Hips': (None, P(0, .005, .53), P(0, .008, .575)),
    'Spine': ('Hips', P(0, .008, .575), P(0, .008, .635)),
    'Spine1': ('Spine', P(0, .008, .635), P(0, .012, .70)),
    'Spine2': ('Spine1', P(0, .012, .70), P(0, .02, .825)),
    'Neck': ('Spine2', P(0, .02, .825), P(0, .0, .875)),
    'Head': ('Neck', P(0, .0, .875), P(0, -.01, 1.0)),
}
for lado, s in (('Left', 1), ('Right', -1)):  # mira a -y: su izquierda es +x
    HUESOS.update({
        f'{lado}Shoulder': ('Spine2', P(.02 * s, .025, .80), P(.105 * s, .032, .782)),
        f'{lado}Arm': (f'{lado}Shoulder', P(.105 * s, .032, .782), P(.262 * s, .040, .777)),
        f'{lado}ForeArm': (f'{lado}Arm', P(.262 * s, .040, .777), P(.405 * s, .028, .773)),
        f'{lado}Hand': (f'{lado}ForeArm', P(.405 * s, .028, .773), P(.50 * s, .028, .766)),
        f'{lado}UpLeg': ('Hips', P(.047 * s, .002, .51), P(.053 * s, .006, .275)),
        f'{lado}Leg': (f'{lado}UpLeg', P(.053 * s, .006, .275), P(.046 * s, .034, .045)),
        f'{lado}Foot': (f'{lado}Leg', P(.046 * s, .034, .045), P(.052 * s, -.035, .012)),
        f'{lado}ToeBase': (f'{lado}Foot', P(.052 * s, -.035, .012), P(.055 * s, -.085, .010)),
    })
arm = bpy.data.objects.new('esqueleto', bpy.data.armatures.new('esqueleto'))
sc.collection.objects.link(arm)
activar(arm)
bpy.ops.object.mode_set(mode='EDIT')
for n, (padre, a, b) in HUESOS.items():
    e = arm.data.edit_bones.new(n)
    e.head, e.tail = a, b
    if padre:
        e.parent = arm.data.edit_bones[padre]
e = arm.data.edit_bones.new('Cantaro')  # el cántaro se mueve solo y las manos lo siguen
e.head, e.tail = (0, 0, 0), (0, 0, .1)
bpy.ops.object.mode_set(mode='OBJECT')
arm.data.bones['Cantaro'].use_deform = False

def pesos_de(o):
    nombres = {g.index: g.name for g in o.vertex_groups}
    return [{nombres[g.group]: g.weight for g in v.groups if g.weight > 0.001} for v in o.data.vertices]

def poner_pesos(o, lista):
    o.vertex_groups.clear()
    grupos = {}
    for i, w in enumerate(lista):
        w = dict(sorted(w.items(), key=lambda x: -x[1])[:4])
        t = sum(w.values()) or 1
        for n, p in w.items():
            if n not in grupos:
                grupos[n] = o.vertex_groups.new(name=n)
            grupos[n].add([i], p / t, 'REPLACE')

def rigido(o, hueso):
    poner_pesos(o, [{hueso: 1}] * len(o.data.vertices))

rigido(partes['Eyes'], 'Head')

def pesos_por_lugar(c):
    """En pose T cada parte del cuerpo se reconoce por dónde está: pesos con paso suave en cada articulación"""
    x, y, z = abs(c.x) / H, c.y / H, c.z / H
    l = 'Left' if c.x > 0 else 'Right'
    paso = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (v - a) / (b - a))))
    w = {}
    if z < .56:  # piernas
        pierna = paso(-z, -.54, -.45)
        w['Hips'] = 1 - pierna
        rod, tob, dedo = paso(-z, -.30, -.25), paso(-z, -.062, -.035), paso(-y, .025, .05) * (z < .04)
        w[f'{l}UpLeg'] = pierna * (1 - rod)
        w[f'{l}Leg'] = pierna * rod * (1 - tob)
        w[f'{l}Foot'] = pierna * rod * tob * (1 - dedo)
        w[f'{l}ToeBase'] = pierna * rod * tob * dedo
        return w
    # tronco por alturas
    cortes = [('Hips', .575, .03), ('Spine', .635, .03), ('Spine1', .70, .03), ('Spine2', .833, .016), ('Neck', .868, .014), ('Head', 9, 1)]
    zc = z + max(0, -y - .04) * .9 * (z > .84)  # la barbilla va con la cabeza
    resto = 1
    for n, corte, d in cortes:
        sigue = paso(zc, corte - d, corte + d)
        w[n] = resto * (1 - sigue)
        resto *= sigue
    if z > .68:
        hom = .6 * paso(x, .03, .09) * paso(z, .74, .79) * (z < .84)
        brazo = paso(x, .080, .130) * paso(z, .69, .735)
        w = {n: g * (1 - hom) * (1 - brazo) for n, g in w.items()}
        w[f'{l}Shoulder'] = hom * (1 - brazo)
        cod, mun = paso(x, .240, .284), paso(x, .392, .416)
        w[f'{l}Arm'] = brazo * (1 - cod)
        w[f'{l}ForeArm'] = brazo * cod * (1 - mun)
        w[f'{l}Hand'] = brazo * cod * mun
    return w
poner_pesos(cuerpo, [pesos_por_lugar(v.co) for v in cuerpo.data.vertices])

# ---- Pantalón y camisa: copias del cuerpo, un poco más anchas y alisadas ----
def prenda(nombre, queda, holgura, alisar, color, cortes=()):
    o = cuerpo.copy()
    o.data = cuerpo.data.copy()
    o.name = nombre
    sc.collection.objects.link(o)
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    for punto, normal in cortes:  # ruedo recto: se corta en vez de borrar caras enteras
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=punto, plane_no=normal)
    bm.to_mesh(o.data)
    bm.free()
    borrar_caras(o, lambda c: not queda(c))
    activar(o)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.delete_loose()
    bpy.ops.object.mode_set(mode='OBJECT')
    for _ in range(alisar):  # alisa sin encoger: se vuelve a inflar al final
        me = o.data
        vec = [[] for _ in me.vertices]
        for e in me.edges:
            a, b = e.vertices
            vec[a].append(b)
            vec[b].append(a)
        co = [v.co.copy() for v in me.vertices]
        for i, v in enumerate(me.vertices):
            if vec[i]:
                v.co = co[i].lerp(sum((co[j] for j in vec[i]), Vector()) / len(vec[i]), 0.5)
    o.data.update()
    normales = [v.normal.copy() for v in o.data.vertices]
    for v, n in zip(o.data.vertices, normales):
        v.co += n * holgura(v.co)
    pintar(o, lambda c: color)
    return o

corte_z = lambda *zs: [((0, 0, z * H), (0, 0, 1)) for z in zs]
corte_x = lambda *xs: [((x * s * H, 0, 0), (1, 0, 0)) for x in xs for s in (1, -1)]
pierna = lambda a, b: lambda c: abs(c.x) < .13 * H and a * H < c.z < b * H
ancho = lambda z: .020 + .016 * max(0, min(1, (.42 * H - z) / (.2 * H)))
pantalon = prenda('pantalon', pierna(.225, .61), lambda c: ancho(c.z), 3, 'lienzo', corte_z(.225, .61))
vuelta_p = prenda('vuelta-p', pierna(.205, .245), lambda c: .048, 2, 'lienzo', corte_z(.205, .245))
torso = lambda c: (abs(c.x) < .115 * H and .50 * H < c.z < .835 * H) or (.10 * H < abs(c.x) < .285 * H and c.z > .70 * H)
camisa = prenda('camisa', torso, lambda c: .014 + .016 * max(0, min(1, (abs(c.x) - .16 * H) / (.1 * H))), 2, 'camisa', corte_x(.285) + corte_z(.50, .835))
vuelta_m = prenda('vuelta-m', lambda c: .268 * H < abs(c.x) < .298 * H and c.z > .68 * H, lambda c: .038, 2, 'camisa', corte_x(.268, .298))
alpargata = prenda('alpargata', lambda c: c.z < .030 * H and abs(c.x) < .13 * H, lambda c: .008, 2, 'esparto', corte_z(.030))
for v in alpargata.data.vertices:
    v.co.z = max(v.co.z, -.004)
pelo = prenda('pelo', lambda c: c.z > .80 * H and abs(c.x) < .1 * H and (c.z > .948 * H or (c.y > -.012 * H and c.z > .872 * H)), lambda c: .010, 1, 'pelo')
entero = cuerpo.copy()  # para la tela: cuerpo completo
entero.data = cuerpo.data.copy()
sc.collection.objects.link(entero)
# lo que la ropa tapa no se dibuja
borrar_caras(cuerpo, lambda c: (abs(c.x) < .14 * H and .225 * H < c.z < .80 * H) or (.09 * H < abs(c.x) < .272 * H and c.z > .68 * H))

# ---- Objetos de torno ----
def torno(nombre, perfil, lados=20, color=None, uv=None, centro=(0, 0, 0), cerrar=True):
    """perfil: [(radio, alto)] de abajo a arriba. uv(i_lado 0..1, alto 0..1) o color por tramo (lista o uno solo)"""
    vs, fs, tramo = [], [], []
    for r, z in perfil:
        for i in range(lados):
            a = 2 * math.pi * i / lados
            vs.append((centro[0] + r * math.cos(a), centro[1] + r * math.sin(a), centro[2] + z))
    for j in range(len(perfil) - 1):
        for i in range(lados):
            i2 = (i + 1) % lados
            fs.append((j * lados + i, j * lados + i2, (j + 1) * lados + i2, (j + 1) * lados + i))
            tramo.append((j, i))
    if cerrar:
        fs.append(tuple(range(lados))[::-1])
        tramo.append((0, None))
        n = (len(perfil) - 1) * lados
        fs.append(tuple(range(n, n + lados)))
        tramo.append((len(perfil) - 2, None))
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(vs, [], fs)
    me.validate()
    o = bpy.data.objects.new(nombre, me)
    sc.collection.objects.link(o)
    capa = me.uv_layers.new(name='UV').data
    for p, (j, i) in zip(me.polygons, tramo):
        c = color[j] if isinstance(color, (list, tuple)) else color
        if c == 'duela' and i is not None:
            esq = [(i / lados, j), ((i + 1) / lados, j), ((i + 1) / lados, j + 1), (i / lados, j + 1)]
            for l, (a, b) in zip(p.loop_indices, esq):
                capa[l].uv = ((1024 + 512 * a) / AN, (772 + 248 * min(1, perfil[b][1] / perfil[-1][1])) / AL)
        elif c == 'duela':  # tapas
            for l in p.loop_indices:
                v = me.vertices[me.loops[l].vertex_index].co
                capa[l].uv = ((1280 + (v.x - centro[0]) * 900) / AN, (890 + (v.y - centro[1]) * 500) / AL)
        else:
            for l in p.loop_indices:
                capa[l].uv = CELDAS[c]
    vestir(o, M_ATLAS)
    activar(o)
    bpy.ops.object.shade_smooth_by_angle(angle=0.7)
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    return o

def barril(nombre, centro=(0, 0, 0), A=.60, f=1.0):
    r = lambda z: f * (.155 + .05 * (1 - (2 * z - 1) ** 2))  # panza
    perfil, colores = [], []
    for z0, z1, aro in ((0, .05, 0), (.05, .12, 1), (.12, .27, 0), (.27, .33, 1), (.33, .5, 0), (.5, .67, 0), (.67, .73, 1), (.73, .88, 0), (.88, .95, 1), (.95, 1, 0)):
        g = .006 * aro
        perfil += [(r(z0) + g, z0 * A), (r(z1) + g, z1 * A)]
        colores += ['hierro' if aro else 'duela'] * 2
    perfil += [(r(1) - .02, A), (r(1) - .02, A - .025)]
    colores += ['duela', 'duela']
    return torno(nombre, perfil, 18, colores, centro=centro)

def pondo(nombre, e, color, centro=(0, 0, 0)):
    p = [(.05, 0), (.10, .04), (.145, .13), (.15, .20), (.12, .28), (.065, .33), (.055, .36), (.08, .40), (.07, .40), (.045, .36)]
    return torno(nombre, [(r * e, z * e) for r, z in p], 16, [color] * 8 + ['oscuro'], centro=centro)

# ---- Sombrero de paja con cinta, ladeado hacia atrás ----
def sombrero():
    p = [(.085, .0), (.19, -.012), (.212, -.002), (.213, .006), (.19, .0), (.104, .012), (.102, .045), (.097, .098), (.088, .108), (.02, .110)]
    c = ['oscuro', 'oscuro', 'paja', 'paja', 'paja', 'cinta', 'paja', 'paja', 'paja']
    o = torno('sombrero', p, 24, c)
    for v in o.data.vertices:  # la cabeza es más larga que ancha; el ala cae un poco adelante
        v.co.y *= 1.12
        v.co.z -= .25 * max(0, abs(v.co.y) - .1) ** 1.5
    o.data.transform(Matrix.Translation((0, -.015 * H, .952 * H)) @ Matrix.Rotation(math.radians(-5), 4, 'X'))
    rigido(o, 'Head')
    return o
gorro = sombrero()

# ---- Pollera: del talle a media pierna, con pliegues ----
def pollera():
    n, filas = 40, 9
    vs, fs = [], []
    for j in range(filas):
        t = j / (filas - 1)
        z = (.60 - .48 * t) * H
        for i in range(n):
            a = 2 * math.pi * i / n
            pl = 1 + .06 * t * math.cos(10 * a) + .02 * t * math.cos(23 * a + 1)
            vs.append(((.135 + .17 * t ** .8) * pl * math.cos(a), .01 + (.125 + .15 * t ** .8) * pl * math.sin(a), z))
    for j in range(filas - 1):
        for i in range(n):
            i2 = (i + 1) % n
            fs.append((j * n + i, (j + 1) * n + i, (j + 1) * n + i2, j * n + i2))
    me = bpy.data.meshes.new('pollera')
    me.from_pydata(vs, [], fs)
    o = bpy.data.objects.new('pollera', me)
    sc.collection.objects.link(o)
    pintar(o, lambda c: 'ribete' if c.z < (.12 + .06) * H else 'pollera')
    ws = []
    for v in me.vertices:
        t = max(0, min(1, (.56 * H - v.co.z) / (.4 * H)))
        s = max(0, min(1, v.co.x / .24 + .5))
        ws.append({'Hips': 1 - .6 * t, 'LeftUpLeg': .6 * t * s, 'RightUpLeg': .6 * t * (1 - s)})
    poner_pesos(o, ws)
    return o
falda = pollera()

# ---- Brazos caídos como pose de reposo: así la tela cae natural. WT guarda los giros de la pose T ----
orden = list(HUESOS)
WT = {n: arm.data.bones[n].matrix_local.to_quaternion() for n in orden}
con_huesos = [cuerpo, partes['Eyes'], pantalon, vuelta_p, camisa, vuelta_m, alpargata, pelo, entero, gorro, falda]
def atar(o):
    o.parent = arm
    o.modifiers.clear()
    m = o.modifiers.new('a', 'ARMATURE')
    m.object = arm
for s, lado in ((1, 'Left'), (-1, 'Right')):
    b = arm.pose.bones[f'{lado}Arm']
    b.rotation_mode = 'QUATERNION'
    q = Quaternion((0, 1, 0), math.radians(62 * s))  # en el mundo
    R = arm.data.bones[b.name].matrix_local.to_quaternion()
    b.rotation_quaternion = R.inverted() @ q @ R
for o in con_huesos:
    atar(o)
bpy.context.view_layer.update()
for o in con_huesos:
    activar(o)
    bpy.ops.object.modifier_apply(modifier='a')
activar(arm)
bpy.ops.object.mode_set(mode='POSE')
bpy.ops.pose.select_all(action='SELECT')
bpy.ops.pose.armature_apply(selected=False)
bpy.ops.object.mode_set(mode='OBJECT')
reposo = {n: arm.data.bones[n].matrix_local.copy() for n in orden}
print('MANO en reposo', [round(x, 2) for x in reposo['LeftHand'].translation])

# ---- Tela ----
choca = entero.copy()
choca.data = entero.data.copy()
choca.name = 'choca'
sc.collection.objects.link(choca)
choca.parent = None
choca.modifiers.clear()
c = choca.modifiers.new('c', 'COLLISION')
choca.collision.thickness_outer = 0.028
choca.collision.cloth_friction = 25

def tela(nombre, ancho, largo, nx, ny, centro, agujero=None, cuadros=70, fijo=None):
    vs, fs, uvs = [], [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            u, v = i / nx, j / ny
            vs.append((centro[0] + (u - .5) * ancho, centro[1] + (v - .5) * largo, centro[2]))
            uvs.append((u, v))
    for j in range(ny):
        for i in range(nx):
            x, y = ((i + .5) / nx - .5) * ancho, ((j + .5) / ny - .5) * largo
            if agujero and (x / agujero[0]) ** 2 + ((y - agujero[2]) / agujero[1]) ** 2 < 1:
                continue
            a = j * (nx + 1) + i
            fs.append((a, a + 1, a + nx + 2, a + nx + 1))
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(vs, [], fs)
    capa = me.uv_layers.new(name='UV').data
    for l in me.loops:
        capa[l.index].uv = uvs[l.vertex_index]
    o = bpy.data.objects.new(nombre, me)
    sc.collection.objects.link(o)
    activar(o)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.delete_loose()
    bpy.ops.object.mode_set(mode='OBJECT')
    m = o.modifiers.new('t', 'CLOTH')
    s = m.settings
    if fijo:  # un pedazo que no resbala
        g = o.vertex_groups.new(name='fijo')
        g.add([v.index for v in o.data.vertices if fijo(v.co)], 1, 'REPLACE')
        s.vertex_group_mass = 'fijo'
    s.quality = 10
    s.mass = 0.4
    s.tension_stiffness = s.compression_stiffness = 25
    s.shear_stiffness = 8
    s.bending_stiffness = 1.2
    s.air_damping = 2
    m.collision_settings.distance_min = 0.008
    m.collision_settings.collision_quality = 4
    m.point_cache.frame_end = cuadros + 1
    for f in range(1, cuadros + 1):
        sc.frame_set(f)
    bpy.ops.object.modifier_apply(modifier='t')
    sc.frame_set(1)
    # la simulación deja las orillas dentadas: se alisan a lo largo (las esquinas no)
    caras_de = {}
    for p in o.data.polygons:
        for e in p.edge_keys:
            caras_de[e] = caras_de.get(e, 0) + 1
    orilla = {}
    for (a, b), n in caras_de.items():
        if n == 1:
            orilla.setdefault(a, []).append(b)
            orilla.setdefault(b, []).append(a)
    cuantas = {}
    for p in o.data.polygons:
        for v in p.vertices:
            cuantas[v] = cuantas.get(v, 0) + 1
    for _ in range(6):
        co = {v: o.data.vertices[v].co.copy() for v in orilla}
        for v, vs_ in orilla.items():
            if len(vs_) == 2 and cuantas[v] > 1:
                o.data.vertices[v].co = co[v] * .5 + (co[vs_[0]] + co[vs_[1]]) * .25
    vestir(o, M_TELA)
    xs = [v.co for v in o.data.vertices]
    print('TELA', nombre, [[round(f(p[k] for p in xs), 2) for k in range(3)] for f in (min, max)])
    return o

arbol_pesos = pesos_de(entero)
arbol = BVHTree.FromPolygons([v.co[:] for v in entero.data.vertices], [p.vertices[:] for p in entero.data.polygons])
def heredar(o, cambia, pasadas=6):
    """Cada punto de la tela sigue al punto más cercano del cuerpo, suavizado con sus vecinos"""
    lista = []
    for v in o.data.vertices:
        loc, _, cara, _ = arbol.find_nearest(v.co)
        w = {}
        for i in entero.data.polygons[cara].vertices:
            p = 1 / (1e-4 + (entero.data.vertices[i].co - loc).length)
            for n, g in arbol_pesos[i].items():
                n = cambia(n)
                w[n] = w.get(n, 0) + g * p
        t = sum(w.values())
        lista.append({n: g / t for n, g in w.items()})
    vec = [[] for _ in lista]
    for e in o.data.edges:
        a, b = e.vertices
        vec[a].append(b)
        vec[b].append(a)
    for _ in range(pasadas):
        nueva = []
        for i, w in enumerate(lista):
            r = {n: g * .4 for n, g in w.items()}
            for j in vec[i]:
                for n, g in lista[j].items():
                    r[n] = r.get(n, 0) + g * .6 / len(vec[i])
            nueva.append(r)
        lista = nueva
    poner_pesos(o, lista)
def en_tronco(n):
    if n.endswith(('Hand', 'ForeArm')):
        return n[:-4 if n.endswith('Hand') else -7] + 'Arm'
    return 'Hips' if 'Leg' in n or 'Foot' in n or 'Toe' in n else n

rebozo = tela('rebozo', 1.05, 1.25, 32, 38, (0, .505, 1.022 * H), fijo=lambda c: math.hypot(c.x, c.y + .01) < .07)
for v in rebozo.data.vertices:  # abajo se abre un poco, para no meterse en la pollera
    f = 1 + .75 * max(0, min(1, (.64 * H - v.co.z) / (.3 * H)))
    v.co.x *= f
    v.co.y = .01 + (v.co.y - .01) * f
heredar(rebozo, en_tronco)
borrar_caras(choca, lambda c: c.z > .845 * H)  # la cabeza ya pasó por la abertura
poncho = tela('poncho', 1.04, 1.20, 30, 36, (0, .02, .862 * H), (.088, .10, -.02))

# flecos en las dos puntas
def flecos(o):
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    capa = bm.loops.layers.uv['UV']
    nuevos = []
    for e in [e for e in bm.edges if e.is_boundary]:
        uv = {v: next(l[capa].uv.copy() for l in e.link_loops[0].face.loops if l.vert == v) for v in e.verts}
        if not (all(u.y < .001 for u in uv.values()) or all(u.y > .999 for u in uv.values())):
            continue
        nuevos.append([(v.co.copy(), uv[v]) for v in e.verts])
    for (a, ua), (b, ub) in nuevos:
        for k in range(3):
            p, q = a.lerp(b, (k + .1) / 3), a.lerp(b, (k + .75) / 3)
            m = (p + q) / 2 + Vector((0, 0, -.05 - .012 * (k % 2)))
            f = bm.faces.new([bm.verts.new(c) for c in (p, q, m)])
            f.smooth = True
            for l in f.loops:
                l[capa].uv = ua.lerp(ub, .5)
    bm.to_mesh(o.data)
    bm.free()
heredar(poncho, en_tronco)
tejido = pesos_de(poncho)
sitios = [v.co.copy() for v in poncho.data.vertices]
flecos(poncho)
poner_pesos(poncho, tejido + [tejido[min(range(len(sitios)), key=lambda i: (sitios[i] - v.co).length_squared)]
                              for v in poncho.data.vertices[len(sitios):]])

# ---- Correas, por encima del poncho (se busca su superficie con rayos) ----
sup = BVHTree.FromPolygons([v.co[:] for v in poncho.data.vertices], [p.vertices[:] for p in poncho.data.polygons])
def correa(nombre, rayos, ancho, lado):
    """rayos: [(origen, dirección)] a lo largo de la correa; `lado`: hacia dónde se ensancha"""
    pts = []
    for o_, d in rayos:
        loc = sup.ray_cast(Vector(o_), Vector(d))[0]
        if loc is not None:
            pts.append(loc - Vector(d) * .012)
    for _ in range(3):
        pts = [pts[0]] + [(pts[i - 1] + pts[i] * 2 + pts[i + 1]) / 4 for i in range(1, len(pts) - 1)] + [pts[-1]]
    vs, fs = [], []
    for p in pts:
        vs += [p - Vector(lado) * ancho / 2, p + Vector(lado) * ancho / 2]
    for i in range(len(pts) - 1):
        fs.append((i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2))
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(vs, [], fs)
    o = bpy.data.objects.new(nombre, me)
    sc.collection.objects.link(o)
    pintar(o, lambda c: 'cuero')
    heredar(o, en_tronco, 2)
    return o
M_ATLAS.use_backface_culling = False  # correas y bordes de la ropa se ven por los dos lados
def linea(a, b, n, d):
    return [(Vector(a).lerp(Vector(b), i / n), d) for i in range(n + 1)]
# de la derecha del cuello a la cadera izquierda, por delante y por detrás, con el balde al final
CAD = Vector((.21, 0, .50 * H))
del_balde = [correa(f'bandolera{y}', linea((-.115, y, .80 * H), (CAD.x, y, CAD.z), 16, (0, -math.copysign(1, y), 0)), .035, (.85, 0, .5)) for y in (-1, 1)]
hombro = correa('hombro', linea((-.115, -.15, 2), (-.115, .19, 2), 14, (0, 0, -1)), .035, (1, 0, 0))
enganche = sup.ray_cast(Vector((CAD.x, -1, CAD.z)), Vector((0, 1, 0)))[0] or Vector((CAD.x, -.15, CAD.z))
def balde(nombre, centro):
    return torno(nombre, [(.068, 0), (.073, .03), (.077, .03), (.079, .05), (.075, .05), (.084, .13), (.088, .13), (.090, .15), (.086, .15), (.089, .18), (.078, .18), (.07, .06)],
                 14, ['duela', 'hierro', 'hierro', 'hierro', 'duela', 'hierro', 'hierro', 'hierro', 'duela', 'duela', 'oscuro'], centro=centro)
b_balde = balde('b-balde', (enganche.x + .02, enganche.y - .085, enganche.z - .19))
rigido(b_balde, 'Hips')
# carga a la espalda: barril o pondo, con dos tirantes
espalda = max(v.co.y for v in poncho.data.vertices if .62 * H < v.co.z < .80 * H and abs(v.co.x) < .12)
b_carga = barril('b', (0, espalda + .07, .585 * H), A=.44, f=.78)
p_carga = pondo('p', 1.02, 'barro', (0, espalda + .065, .585 * H))
tirantes = []
for s in (1, -1):
    x = .095 * s
    tirantes += [correa(f't1{s}', linea((x, -1, .80 * H), (x * 1.1, -1, .68 * H), 8, (0, 1, 0)) + linea((x * 1.2, -1, .665 * H), (.19 * s, -1, .625 * H), 4, (0, 1, 0)), .032, (1, 0, 0)),
                 correa(f't2{s}', linea((x, -.10, 2), (x, .15, 2), 8, (0, 0, -1)), .032, (1, 0, 0)),
                 correa(f't3{s}', linea((x, 1, .80 * H), (x * .9, 1, .70 * H), 5, (0, -1, 0)), .032, (1, 0, 0))]
frente = min(v.co.y for v in poncho.data.vertices if .68 * H < v.co.z < .74 * H and .06 < abs(v.co.x) < .14)
for o in (b_carga, p_carga):
    rigido(o, 'Spine2')
pondo_cadera = pondo('pondo', 1.0, 'barro', (.25, -.02, .555 * H))
rigido(pondo_cadera, 'Hips')
cantaro = pondo('cantaro', .72, 'barro', (0, 0, -.14))
rigido(cantaro, 'Cantaro')

def copia(o):
    n = o.copy()
    n.data = o.data.copy()
    sc.collection.objects.link(n)
    return n
def juntar(nombre, objetos):
    for o in objetos:
        for c in [c for c in o.data.uv_layers if c.name != 'UV']:
            o.data.uv_layers.remove(c)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objetos:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objetos[0]
    if len(objetos) > 1:
        bpy.ops.object.join()
    o = objetos[0]
    o.name = o.data.name = nombre
    for p in o.data.polygons:
        p.material_index = 0
    atar(o)
    return o
pies = copia(cuerpo)
juntar('mujer', [pies, copia(pelo), copia(partes['Eyes']), copia(camisa), copia(vuelta_m), copia(alpargata), falda])
for v in camisa.data.vertices:  # bajo el poncho, la camisa se mete para que no asome al agacharse
    if abs(v.co.x) < .11 * H and .50 * H < v.co.z < .80 * H:
        v.co.y = .012 + (v.co.y - .012) * .5
        v.co.x *= .85
juntar('hombre', [cuerpo, pelo, partes['Eyes'], pantalon, vuelta_p, camisa, vuelta_m, alpargata, gorro])
juntar('carga-pondo', [p_carga] + [copia(t) for t in tirantes])
juntar('carga', [b_carga] + tirantes)
juntar('balde', [b_balde, hombro] + del_balde)
for o, n in ((poncho, 'poncho'), (rebozo, 'rebozo'), (pondo_cadera, 'pondo'), (cantaro, 'cantaro')):
    juntar(n, [o])
for o in (entero, choca):
    bpy.data.objects.remove(o, do_unlink=True)
sueltos = [barril('suelto-barril'), pondo('suelto-pondo', 1.15, 'barro'), pondo('suelto-jarro', .7, 'esmalte'), balde('suelto-balde', (0, 0, 0))]

# ---- Animaciones: giros de cada hueso en el mundo respecto a la pose T ----
def leer(ruta):
    antes = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=ruta, automatic_bone_orientation=False)
    nuevos = [o for o in bpy.data.objects if o not in antes]
    s = next(o for o in nuevos if o.type == 'ARMATURE')
    Q = s.matrix_world.to_quaternion()
    r = {b.name.split(':')[-1]: (b.name, (Q @ b.matrix_local.to_quaternion()).inverted()) for b in s.data.bones}
    h = r['Hips'][0]
    h0 = s.matrix_world @ s.data.bones[h].head_local
    f0, f1 = (int(round(x)) for x in s.animation_data.action.frame_range)
    cuadros = []
    for f in range(f0, f1 + 1):
        sc.frame_set(f)
        cuadros.append(({k: (Q @ s.pose.bones[n].matrix.to_quaternion()) @ inv for k, (n, inv) in r.items() if k in HUESOS},
                        (s.matrix_world @ s.pose.bones[h].head - h0) / h0.z * reposo['Hips'].translation.z))
    for o in nuevos:
        bpy.data.objects.remove(o, do_unlink=True)
    return cuadros

def cinematica(giros, mov):
    """Dónde queda cada hueso (matriz) con esos giros y ese desplazamiento de la cadera"""
    M, Q = {}, {}
    for n in orden:
        padre = HUESOS[n][0]
        base = M[padre] @ reposo[padre].inverted() @ reposo[n] if padre else reposo[n].copy()
        q = base.to_quaternion().inverted() @ giros[n] @ WT[n] if n in giros else Quaternion()
        loc = base.to_quaternion().inverted() @ mov if not padre else Vector()
        M[n] = base @ Matrix.Translation(loc) @ q.to_matrix().to_4x4()
        Q[n] = (q, loc)
    return M, Q

LARGO = {n: (b - a).length for n, (_, a, b) in HUESOS.items()}
DIR = {n: (b - a).normalized() for n, (_, a, b) in HUESOS.items()}
def marco(d, polo):
    x = d.normalized()
    z = x.cross(polo).normalized()
    return Matrix((x, z.cross(x), z)).transposed()
def girar_a(n, d, polo0, polo):
    return (marco(d, polo) @ marco(DIR[n], polo0).transposed()).to_quaternion()
def alcanzar(giros, mov, lado, meta, polo, pierna=False):
    """Dobla el brazo (o la pierna) para que la muñeca (o el tobillo) llegue a `meta`; `polo`: hacia dónde va el codo (rodilla)"""
    a, b, c = (f'{lado}UpLeg', f'{lado}Leg', f'{lado}Foot') if pierna else (f'{lado}Arm', f'{lado}ForeArm', f'{lado}Hand')
    polo0 = Vector((0, -1, 0)) if pierna else Vector((0, 1, 0))
    M, _ = cinematica(giros, mov)
    h = M[a].translation
    d = Vector(meta) - h
    l1, l2 = LARGO[a], LARGO[b]
    D = max(abs(l1 - l2) + .01, min(d.length, (l1 + l2) * .998))
    u = d.normalized()
    p = (Vector(polo) - u * Vector(polo).dot(u)).normalized()
    x = (l1 * l1 - l2 * l2 + D * D) / (2 * D)
    codo = u * x + p * math.sqrt(max(0, l1 * l1 - x * x))
    giros[a] = girar_a(a, codo, polo0, p)
    giros[b] = girar_a(b, u * D - codo, polo0, p)
    giros[c] = Quaternion() if pierna else giros[b].copy()

ejeX = lambda g: Quaternion((1, 0, 0), math.radians(g))  # mira a -y: +x inclina adelante
ejeZ = lambda g: Quaternion((0, 0, 1), math.radians(g))  # - gira a su derecha
ESPALDA = {'Hips': .3, 'Spine': .5, 'Spine1': .75, 'Spine2': 1, 'Neck': .95, 'Head': .85}
def inclinar(giros, adelante, derecha=0, cabeza=0):
    for n, f in ESPALDA.items():
        g = adelante * f + (cabeza if n == 'Head' else cabeza / 2 if n == 'Neck' else 0)
        giros[n] = ejeZ(-derecha * f) @ ejeX(g) @ giros.get(n, Quaternion())
    for l in ('Left', 'Right'):
        giros[f'{l}Shoulder'] = ejeZ(-derecha) @ ejeX(adelante) @ giros.get(f'{l}Shoulder', Quaternion())

def escribir(nombre, cuadros):
    """cuadros: [(giros, mov, (posición, giro) del cántaro o None)]"""
    a = bpy.data.actions.new(nombre)
    arm.animation_data_create()
    arm.animation_data.action = a
    previo = {}
    for i, (giros, mov, jarro) in enumerate(cuadros):
        _, Q = cinematica(giros, mov)
        for n, (q, loc) in Q.items():
            if n in previo and q.dot(previo[n]) < 0:
                q.negate()
            previo[n] = q
            p = arm.pose.bones[n]
            p.rotation_mode = 'QUATERNION'
            p.rotation_quaternion = q
            p.keyframe_insert('rotation_quaternion', frame=i + 1)
            if n == 'Hips':
                p.location = loc
                p.keyframe_insert('location', frame=i + 1)
        if jarro:
            p = arm.pose.bones['Cantaro']
            p.rotation_mode = 'QUATERNION'
            R = arm.data.bones['Cantaro'].matrix_local.to_quaternion()
            p.location = R.inverted() @ jarro[0]
            p.rotation_quaternion = R.inverted() @ jarro[1] @ R
            p.keyframe_insert('location', frame=i + 1)
            p.keyframe_insert('rotation_quaternion', frame=i + 1)
    arm.animation_data.action = None
    tr = arm.animation_data.nla_tracks.new()
    tr.name = nombre
    st = tr.strips.new(nombre, 1, a)
    if hasattr(st, 'action_slot') and a.slots:
        st.action_slot = a.slots[0]
    print('ANIMACION', nombre, len(cuadros))

idle = leer(f_idle)[::1]
walk = leer(f_walk)
# el avance se quita aquí (lo pone la app) y se informa, para que los pies no patinen
avance = (walk[-1][1] - walk[0][1])
n = len(walk) - 1
walk = [(g, m - Vector((avance.x, avance.y, 0)) * (i / n)) for i, (g, m) in enumerate(walk)]
print('AVANCE por ciclo', round(avance.length, 3), 'm en', round(n / 30, 3), 's')
escribir('idle', [(g, m, None) for g, m in idle])
escribir('walk', [(g, m, None) for g, m in walk])

def con_carga(g, m):
    g = dict(g)
    inclinar(g, 15, cabeza=-9)
    M, _ = cinematica(g, m)
    for s, l in ((1, 'Left'), (-1, 'Right')):  # las manos sujetan los tirantes sobre el pecho
        meta = M['Spine2'] @ reposo['Spine2'].inverted() @ Vector((.10 * s, frente - .02, .70 * H))
        alcanzar(g, m, l, meta, (.8 * s, -.1, -1))
    return g, m, None
escribir('carga', [con_carga(g, m) for g, m in walk])

# saca agua de la pila (adelante) y la echa en el barril parado a su derecha (en x = -.60, y = -.16)
T = 6.0
CLAVES = [  # t, cántaro (x, y, z), inclinación del cántaro adelante, hacia la derecha, espalda adelante, derecha, cadera (y, z)
    (0.0, (0, -.56, .50), 75, 0, 68, 0, .17, -.13),
    (1.0, (0, -.56, .47), 40, 0, 70, 0, .17, -.15),
    (2.2, (-.02, -.40, .86), 0, 0, 16, 5, .03, -.02),
    (3.1, (-.36, -.27, .92), 0, 15, 14, 38, .02, -.02),
    (3.7, (-.43, -.22, .90), 0, 95, 18, 46, .02, -.03),
    (4.6, (-.43, -.22, .91), 0, 112, 18, 46, .02, -.03),
    (5.2, (-.22, -.40, .80), 10, 25, 24, 20, .05, -.03),
    (6.0, (0, -.56, .50), 75, 0, 68, 0, .17, -.13),
]
def entre(t):
    for a, b in zip(CLAVES, CLAVES[1:]):
        if t <= b[0]:
            s = (t - a[0]) / (b[0] - a[0])
            s = s * s * (3 - 2 * s)
            plano = lambda c: [*c[1], *c[2:]]
            return [x + (y - x) * s for x, y in zip(plano(a), plano(b))]
lleno = []
for i in range(int(T * 30) + 1):
    x, y, z, ad, der, esp, gira, cy, cz = entre(i / 30)
    g, m = {}, Vector((0, cy, cz))
    inclinar(g, esp, gira, cabeza=-8)
    giro = ejeZ(-gira) @ Quaternion((0, 1, 0), math.radians(-der)) @ ejeX(ad)
    pos = Vector((x, y, z))
    for s, l in ((1, 'Left'), (-1, 'Right')):
        alcanzar(g, m, l, (.15 * s, -.05 - .02 * s, .075), (.15 * s, -1, 0), pierna=True)
        mano = pos + giro @ Vector((.115 * s, .05, .0))
        alcanzar(g, m, l, mano, (.9 * s, .35, -.5))
    lleno.append((g, m, (pos, giro)))
escribir('llena', lleno)

def con_pondo(g, m):
    g = dict(g)
    M, _ = cinematica(g, m)
    cad_ = M['Hips'] @ reposo['Hips'].inverted()
    alcanzar(g, m, 'Left', cad_ @ Vector((.36, -.14, .70 * H)), (1, .5, -.4))
    alcanzar(g, m, 'Right', cad_ @ Vector((.10, -.20, .66 * H)), (-1, .1, -.6))
    return g, m, None
escribir('espera', [con_pondo(g, m) for g, m in idle])

for p in arm.pose.bones:
    p.matrix_basis = Matrix.Identity(4)
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
    o.data.name = o.name
    print('MALLA', o.name, 'caras', sum(len(p.vertices) - 2 for p in o.data.polygons))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB', use_selection=True, export_animations=True,
                          export_animation_mode='NLA_TRACKS', export_image_format='WEBP', export_image_quality=85)
