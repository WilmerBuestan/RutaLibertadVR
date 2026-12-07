# Prepara la puerta de madera tallada (modelo hecho con IA, 1,5 millones de caras) para las puertas de la sala.
#
#   blender -b --factory-startup -P scripts/puerta-madera.py -- recursos-fuente/modelos/puertamadera.glb public/modelos/puerta-madera.glb
#
# El modelo trae el marco (a la izquierda) y la hoja (a la derecha), lado a lado. Se separan en dos objetos, 'marco' y
# 'hoja', del mismo .glb. Son seis puertas en la sala: se bajan a 15 mil y 12 mil caras.
#  - marco: centrado en el vano, el piso en z = 0 y la espalda (lado de la pared) en y = 0; frente hacia -Y de
#    Blender (+Z en three.js).
#  - hoja: centrada en x e y, el borde de abajo en z = 0.
# Imprime las medidas que usa src/components/Museo.jsx (PM).
import bpy, bmesh, sys, mathutils

src, out = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
ob = next(o for o in bpy.data.objects if o.type == 'MESH')
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=0.00005)
bpy.ops.object.mode_set(mode='OBJECT')

# piezas sueltas: las de centro a la derecha de x = 0 son la hoja (con su manija)
bm = bmesh.new()
bm.from_mesh(ob.data)
bm.verts.ensure_lookup_table()
visto, de_hoja = set(), set()
for v in bm.verts:
    if v.index in visto:
        continue
    pila, idx = [v], []
    visto.add(v.index)
    while pila:
        a = pila.pop()
        idx.append(a.index)
        for e in a.link_edges:
            b = e.other_vert(a)
            if b.index not in visto:
                visto.add(b.index)
                pila.append(b)
    xs = [bm.verts[i].co.x for i in idx]
    if (min(xs) + max(xs)) / 2 > 0.0:
        de_hoja.update(idx)
bm.free()
m = ob.data
for p in m.polygons:
    p.select = all(i in de_hoja for i in p.vertices)
for e in m.edges:
    e.select = all(i in de_hoja for i in e.vertices)
for v in m.vertices:
    v.select = v.index in de_hoja
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_mode(type='VERT')
bpy.ops.mesh.separate(type='SELECTED')
bpy.ops.object.mode_set(mode='OBJECT')
marco = ob
hoja = next(o for o in bpy.data.objects if o.type == 'MESH' and o is not marco)
marco.name, hoja.name = 'marco', 'hoja'


def caja(o):
    c = [v.co for v in o.data.vertices]
    return (mathutils.Vector([min(p[k] for p in c) for k in range(3)]),
            mathutils.Vector([max(p[k] for p in c) for k in range(3)]))


# vano del marco: a media altura, el tramo de x sin vértices; arriba, lo más bajo del dintel en el centro
a, b = caja(marco)
co = [v.co for v in marco.data.vertices]
alto = b.z - a.z
medio = [p.x for p in co if abs(p.z - (a.z + alto * 0.5)) < alto * 0.2]
paso = 0.002
ocupado = {int((x - a.x) / paso) for x in medio}
n = int((b.x - a.x) / paso)
mejor, ini = (0, 0), None
for k in range(n + 1):
    if k not in ocupado:
        ini = k if ini is None else ini
    else:
        if ini is not None and k - ini > mejor[1] - mejor[0]:
            mejor = (ini, k)
        ini = None
vx0, vx1 = a.x + mejor[0] * paso, a.x + mejor[1] * paso
cx = (vx0 + vx1) / 2
dintel = min(p.z for p in co if abs(p.x - cx) < (vx1 - vx0) * 0.3 and p.z > a.z + alto * 0.5)
print('VANO ancho', round(vx1 - vx0, 4), 'alto', round(dintel - a.z, 4))
print('MARCO ancho', round(b.x - a.x, 4), 'alto', round(alto, 4), 'fondo', round(b.y - a.y, 4))
marco.data.transform(mathutils.Matrix.Translation((-cx, -b.y, -a.z)))

a, b = caja(hoja)
print('HOJA ancho', round(b.x - a.x, 4), 'alto', round(b.z - a.z, 4), 'grosor', round(b.y - a.y, 4))
# la manija: ¿a qué lado está? (la hoja gira desde el lado contrario)
hc = [v.co for v in hoja.data.vertices]
frente = min(p.y for p in hc)
manija = [p.x for p in hc if p.y < frente + 0.004]
print('MANIJA x medio', round(sum(manija) / len(manija) - (a.x + b.x) / 2, 4), '(negativo = a la izquierda)')
hoja.data.transform(mathutils.Matrix.Translation((-(a.x + b.x) / 2, -(a.y + b.y) / 2, -a.z)))

for o, caras in ((marco, 15000), (hoja, 12000)):
    md = o.modifiers.new('dec', 'DECIMATE')
    md.ratio = min(1, caras / len(o.data.polygons))
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier='dec')
    print('CARAS', o.name, len(o.data.polygons))
for img in bpy.data.images:
    if img.size[0] > 2048:
        img.scale(2048, 2048)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='WEBP', export_image_quality=85)
