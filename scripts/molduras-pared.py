# Molduras de pared neoclásicas (modelo de Wilmer, recursos-fuente/modelos/PARED) para la Sala de la Libertad.
#
#   blender -b --factory-startup -P scripts/molduras-pared.py -- \
#       recursos-fuente/modelos/PARED/Neo_Classical_Wall_Panels/Neo_Classical_Wall_Panels.blend public/modelos/molduras-pared.glb
#
# El modelo trae seis paneles (dos filas de tres), cada uno con una moldura gruesa por fuera y un filete fino por
# dentro. Se exporta solo el panel del medio de arriba: 'moldura' y 'filete', centrados en (0,0), con la pared en el
# plano XY de three.js y el relieve hacia +Z. La app (SalaMobiliario.jsx) los agranda moviendo los lados (sin
# estirar el perfil) y los curva para seguir la pared redonda.
import bpy, bmesh, sys, mathutils

src, out = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.open_mainfile(filepath=src)
piezas = []
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.transform(o.matrix_world)
    bm.verts.ensure_lookup_table()
    visto = set()
    for v in bm.verts:
        if v.index in visto:
            continue
        pila, ids = [v], []
        visto.add(v.index)
        while pila:
            a = pila.pop()
            ids.append(a.index)
            for e in a.link_edges:
                b = e.other_vert(a)
                if b.index not in visto:
                    visto.add(b.index)
                    pila.append(b)
        c = [bm.verts[i].co for i in ids]
        piezas.append((o, ids, [min(p[k] for p in c) for k in range(3)], [max(p[k] for p in c) for k in range(3)]))
    bm.free()

# el panel del medio de arriba: el más ancho de los de arriba (z > 0,9)
arriba = [p for p in piezas if p[2][2] > 0.9]
ancho = lambda p: p[3][1] - p[2][1]
moldura = max(arriba, key=ancho)
cy, cz = (moldura[2][1] + moldura[3][1]) / 2, (moldura[2][2] + moldura[3][2]) / 2
filete = next(p for p in arriba if p is not moldura and abs((p[2][1] + p[3][1]) / 2 - cy) < 0.01 and ancho(p) < ancho(moldura))
print('MOLDURA', round(ancho(moldura), 4), 'x', round(moldura[3][2] - moldura[2][2], 4),
      'FILETE', round(ancho(filete), 4), 'x', round(filete[3][2] - filete[2][2], 4))

nuevos = []
for nombre, (o, ids, mn, mx) in (('moldura', moldura), ('filete', filete)):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.transform(o.matrix_world)
    bm.verts.ensure_lookup_table()
    quedan = set(ids)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in quedan], context='VERTS')
    # centrar y girar: ancho (Y de Blender) → X; relieve (+X de Blender) → -Y de Blender (+Z en three.js)
    bm.transform(mathutils.Matrix.Translation((0, -cy, -cz)))
    bm.transform(mathutils.Matrix.Rotation(-1.5707963, 4, 'Z'))
    me = bpy.data.meshes.new(nombre)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(ob)
    nuevos.append(ob)
for o in list(bpy.data.objects):
    if o not in nuevos:
        bpy.data.objects.remove(o, do_unlink=True)
for o in nuevos:
    o.data.materials.clear()
    xs = [v.co.x for v in o.data.vertices]
    ys = [v.co.y for v in o.data.vertices]
    print('PIEZA', o.name, 'x', round(min(xs), 4), round(max(xs), 4), 'relieve', round(-max(ys), 4), round(-min(ys), 4))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_materials='NONE')
