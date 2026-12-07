# Prepara el marco de galería (modelo hecho con IA, 1,5 millones de caras) para los cuadros del museo.
#
#   blender -b --factory-startup -P scripts/marco-galeria.py -- recursos-fuente/modelos/CuadroGaleria.glb public/modelos/marco-galeria.glb
#
# El modelo trae el marco tallado, una lámpara de galería encima y una placa debajo. Se separan en tres objetos
# ('marco', 'lampara', 'placa') para que el marco se pueda estirar o girar según la forma de cada cuadro (los retratos
# son verticales) y la lámpara y la placa queden siempre arriba y abajo, sin deformarse.
# Cada objeto queda centrado en x y z, con la espalda (lado de la pared) en y = 0 y el frente hacia -Y de Blender
# (+Z en three.js). Imprime las medidas que usa src/components/Cuadro.jsx (MARCO_REAL).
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

# piezas sueltas con su caja
bm = bmesh.new()
bm.from_mesh(ob.data)
bm.verts.ensure_lookup_table()
visto, piezas = set(), []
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
    co = [bm.verts[i].co for i in idx]
    piezas.append((idx, [min(c[k] for c in co) for k in range(3)], [max(c[k] for c in co) for k in range(3)]))
bm.free()
# la pieza más ancha es el marco; lo que queda por encima de su borde es la lámpara, lo de abajo la placa
grande = max(piezas, key=lambda p: (p[2][0] - p[1][0]) * (p[2][2] - p[1][2]))
z_arriba, z_abajo = grande[2][2], grande[1][2]
grupo = {}
for idx, mn, mx in piezas:
    zc = (mn[2] + mx[2]) / 2
    g = 'lampara' if zc > z_arriba - 0.005 else 'placa' if zc < z_abajo + 0.005 else 'marco'
    for i in idx:
        grupo[i] = g
print('PIEZAS', len(piezas), {g: sum(1 for x in grupo.values() if x == g) for g in ('marco', 'lampara', 'placa')})


def separar(nombre):
    src_ob = next(o for o in bpy.data.objects if o.type == 'MESH' and o.name == ob.name)
    m = src_ob.data
    sel = {i for i, g in grupo_actual.items() if g == nombre}
    for p in m.polygons:
        p.select = all(i in sel for i in p.vertices)
    for e in m.edges:
        e.select = all(i in sel for i in e.vertices)
    for v in m.vertices:
        v.select = v.index in sel
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_mode(type='VERT')
    bpy.ops.mesh.separate(type='SELECTED')
    bpy.ops.object.mode_set(mode='OBJECT')
    nuevo = [o for o in bpy.data.objects if o.type == 'MESH' and o is not src_ob and o.name not in ('lampara', 'placa')][0]
    nuevo.name = nombre
    return nuevo


# separar en orden: después de cada separación los índices de lo que queda cambian, así que se recalculan por posición
grupo_actual = grupo
lampara = separar('lampara')
rest = ob.data
# en lo que queda (marco + placa), la placa son los vértices bajo el borde inferior del marco
grupo_actual = {v.index: ('placa' if v.co.z < z_abajo - 0.002 else 'marco') for v in rest.vertices}
placa = separar('placa')
marco = ob
marco.name = 'marco'

# medidas del marco y del hueco del lienzo
co = [v.co.copy() for v in marco.data.vertices]
mn = mathutils.Vector([min(c[k] for c in co) for k in range(3)])
mx = mathutils.Vector([max(c[k] for c in co) for k in range(3)])
cx, cz = (mn.x + mx.x) / 2, (mn.z + mx.z) / 2
# lienzo: la superficie plana del centro (la más hundida en el frente)
centro = [c for c in co if abs(c.x - cx) < 0.12 and abs(c.z - cz) < 0.08]
ys = sorted(c.y for c in centro)
y_lienzo = ys[len(ys) // 2]
fuera = lambda c: abs(c.y - y_lienzo) > 0.004
fila = [c for c in co if abs(c.z - cz) < 0.015 and fuera(c)]
col = [c for c in co if abs(c.x - cx) < 0.015 and fuera(c)]
hueco_x = min(abs(c.x - cx) for c in fila) * 2
hueco_z = min(abs(c.z - cz) for c in col) * 2
y_frente = mn.y
print('MARCO ancho', round(mx.x - mn.x, 4), 'alto', round(mx.z - mn.z, 4), 'fondo', round(mx.y - mn.y, 4))
print('HUECO ancho', round(hueco_x, 4), 'alto', round(hueco_z, 4), 'lienzo a', round(mx.y - y_lienzo, 4), 'de la pared')
for o in (marco, lampara, placa):
    c2 = [v.co for v in o.data.vertices]
    a = mathutils.Vector([min(c[k] for c in c2) for k in range(3)])
    b = mathutils.Vector([max(c[k] for c in c2) for k in range(3)])
    print('PIEZA', o.name, 'ancho', round(b.x - a.x, 4), 'alto', round(b.z - a.z, 4), 'fondo', round(b.y - a.y, 4),
          'centro_z_rel_marco', round((a.z + b.z) / 2 - cz, 4), 'frente_rel_pared', round(mx.y - a.y, 4))
    # origen: centrado en x y z, espalda (y máx) en 0
    o.data.transform(mathutils.Matrix.Translation((-(a.x + b.x) / 2, -b.y, -(a.z + b.z) / 2)))

# Los cantos de afuera del marco vienen blancos en la textura (se veían como un filo blanco de lado): a esas caras
# se les da el color de una cara dorada del frente, cerca del borde
me = marco.data
uv = me.uv_layers.active.data
co = [v.co for v in me.vertices]
mn = mathutils.Vector([min(c[k] for c in co) for k in range(3)])
mx = mathutils.Vector([max(c[k] for c in co) for k in range(3)])
borde = lambda c: min(c.x - mn.x, mx.x - c.x, c.z - mn.z, mx.z - c.z)
frente = [p for p in me.polygons if p.normal.y < -0.8 and 0.02 < borde(p.center) < 0.04]
muestra = uv[frente[len(frente) // 2].loop_indices[0]].uv.copy()
cantos = 0
for p in me.polygons:
    # cantos de lado y el labio de afuera del frente (el último centímetro)
    if (abs(p.normal.y) < 0.6 and borde(p.center) < 0.012) or borde(p.center) < 0.008:
        for li in p.loop_indices:
            uv[li].uv = muestra
        cantos += 1
print('CANTOS recoloreados', cantos)

for o, caras in ((marco, 30000), (lampara, 3000), (placa, 800)):
    m = o.modifiers.new('dec', 'DECIMATE')
    m.ratio = min(1, caras / len(o.data.polygons))
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier='dec')
    print('CARAS', o.name, len(o.data.polygons))
for img in bpy.data.images:
    if img.size[0] > 2048:
        img.scale(2048, 2048)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='WEBP', export_image_quality=85)
