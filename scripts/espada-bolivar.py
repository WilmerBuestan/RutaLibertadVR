# Prepara la espada de Bolívar y su estante (modelos hechos con IA, 1,5 millones de caras cada uno) para las gafas.
#
#   blender -b --factory-startup -P scripts/espada-bolivar.py -- recursos-fuente/modelos/espadaBolivar.glb \
#       recursos-fuente/modelos/estanteDEespada.glb public/modelos/espada-bolivar.glb public/modelos/estante-espada.glb
#
# Espada: el modelo trae la espada y la vaina lado a lado; se separan en dos objetos ('espada' y 'vaina') del mismo
# .glb. La espada mide 0,95 m, con el origen en el centro de la empuñadura (ahí la agarra la mano) y la punta hacia
# arriba (+Y en three.js). Es la pieza que se ve de cerca: 100 mil caras y texturas de 2048 px.
# Estante: 1,5 m de ancho, base en el piso y frente hacia +Z (three.js). El modelo no trae vidrio (los huecos del
# marco están abiertos): el vidrio lo pone la app. Imprime las medidas del marco para ponerlo (MARCO ...).
import bpy, bmesh, sys, mathutils

esp_src, est_src, esp_glb, est_glb = sys.argv[sys.argv.index('--') + 1:]
LARGO_ESPADA = 0.95
ANCHO_ESTANTE = 1.5


def importar(src):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src)
    ob = next(o for o in bpy.data.objects if o.type == 'MESH')
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    # sin unir los vértices de las costuras, al reducir salen huecos
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=0.00005)
    bpy.ops.object.mode_set(mode='OBJECT')
    return ob


def reducir(ob, caras):
    m = ob.modifiers.new('dec', 'DECIMATE')
    m.ratio = min(1, caras / len(ob.data.polygons))
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier='dec')
    print('CARAS', ob.name, len(ob.data.polygons))


def texturas(px):
    for img in bpy.data.images:
        if img.size[0] > px:
            img.scale(px, px)


def exportar(ruta):
    bpy.ops.export_scene.gltf(filepath=ruta, export_format='GLB', export_image_format='WEBP', export_image_quality=85)


# ---------- Espada ----------
ob = importar(esp_src)
# separar espada y vaina: las piezas sueltas con centro a la derecha (x > 0,04) son la vaina
bm = bmesh.new()
bm.from_mesh(ob.data)
bm.verts.ensure_lookup_table()
visto = set()
de_vaina = set()
for v in bm.verts:
    if v.index in visto:
        continue
    pila, pieza = [v], []
    visto.add(v.index)
    while pila:
        a = pila.pop()
        pieza.append(a)
        for e in a.link_edges:
            b = e.other_vert(a)
            if b.index not in visto:
                visto.add(b.index)
                pila.append(b)
    xs = [p.co.x for p in pieza]
    if (min(xs) + max(xs)) / 2 > 0.04:
        de_vaina.update(p.index for p in pieza)
bm.free()
for p in ob.data.polygons:
    p.select = all(i in de_vaina for i in p.vertices)
for e in ob.data.edges:
    e.select = all(i in de_vaina for i in e.vertices)
for v in ob.data.vertices:
    v.select = v.index in de_vaina
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_mode(type='VERT')
bpy.ops.mesh.separate(type='SELECTED')
bpy.ops.object.mode_set(mode='OBJECT')
espada = ob
vaina = next(o for o in bpy.data.objects if o.type == 'MESH' and o is not espada)
espada.name, vaina.name = 'espada', 'vaina'
print('VERTICES espada', len(espada.data.vertices), 'vaina', len(vaina.data.vertices))

# escala: la espada (sin vaina) mide LARGO_ESPADA de pomo a punta
zs = [v.co.z for v in espada.data.vertices]
f = LARGO_ESPADA / (max(zs) - min(zs))
for o in (espada, vaina):
    o.data.transform(mathutils.Matrix.Scale(f, 4))

# centro de la empuñadura: entre el pomo y la cruz (la parte más ancha del cuarto de abajo)
co = [v.co.copy() for v in espada.data.vertices]
z0 = min(c.z for c in co)
bins = {}
for c in co:
    if c.z - z0 < 0.3 * LARGO_ESPADA:
        k = int((c.z - z0) / 0.01)
        lo, hi = bins.get(k, (1e9, -1e9))
        bins[k] = (min(lo, c.x), max(hi, c.x))
cruz = max(bins, key=lambda k: bins[k][1] - bins[k][0]) * 0.01 + 0.005
# la hoja: centro en x e y de la parte de arriba
arriba = [c for c in co if c.z - z0 > 0.6 * LARGO_ESPADA]
cx = sum(c.x for c in arriba) / len(arriba)
cy = sum(c.y for c in arriba) / len(arriba)
agarre = mathutils.Vector((cx, cy, z0 + cruz * 0.5))
print('CRUZ a', round(cruz, 3), 'm del pomo; EMPUNADURA', [round(x, 3) for x in agarre])
espada.data.transform(mathutils.Matrix.Translation(-agarre))
# vaina con el origen en su centro
vc = sum((v.co for v in vaina.data.vertices), mathutils.Vector()) / len(vaina.data.vertices)
vaina.data.transform(mathutils.Matrix.Translation(-vc))
zs = [v.co.z for v in vaina.data.vertices]
print('VAINA largo', round(max(zs) - min(zs), 3))

reducir(espada, 100000)
reducir(vaina, 25000)
texturas(2048)
exportar(esp_glb)

# ---------- Estante ----------
ob = importar(est_src)
pts = [v.co for v in ob.data.vertices]
mn = mathutils.Vector([min(p[i] for p in pts) for i in range(3)])
mx = mathutils.Vector([max(p[i] for p in pts) for i in range(3)])
f = ANCHO_ESTANTE / (mx.x - mn.x)
centro = mathutils.Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
ob.data.transform(mathutils.Matrix.Scale(f, 4) @ mathutils.Matrix.Translation(-centro))
pts = [v.co for v in ob.data.vertices]
alto = max(p.z for p in pts)
# marco de arriba: lo que está en los 3 cm más altos
top = [p for p in pts if p.z > alto - 0.03]
print('MARCO x', round(min(p.x for p in top), 3), round(max(p.x for p in top), 3),
      'prof (y)', round(min(p.y for p in top), 3), round(max(p.y for p in top), 3), 'alto', round(alto, 3))
# altura del cojín y de la base: perfil de alturas en el centro
for z10 in range(0, int(alto * 100), 4):
    capa = [p for p in pts if abs(p.z - z10 / 100) < 0.02 and abs(p.x) < 0.3 and abs(p.y) < 0.1]
    print('CAPA', z10 / 100, len(capa))
reducir(ob, 50000)
texturas(1024)
ob.name = 'estante'
exportar(est_glb)
