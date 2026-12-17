# Prepara la columna, las luces y la mesa de exhibición de la sala principal (recursos-fuente/modelos/museo/).
#
#   blender -b --factory-startup -Y -P scripts/museo-columna-luces.py -- recursos-fuente/modelos/museo public/modelos
#
# Todo queda con la base (o el punto de anclaje en el techo) en el origen, en metros, y el frente hacia -Y (+Z en three.js).
#  - columna.glb: 4,6 m, del piso al techo. La base y el capitel bajan a 0,55 sin deformarse; el fuste se estira.
#  - luz-techo.glb: plafón redondo de 65 cm; cuelga hacia abajo desde z = 0. El difusor va en el material 'luz'.
#  - foco-riel.glb: foco negro con su riel; cuelga desde z = 0. El vidrio va en el material 'luz'.
#  - mesa-exhibicion.glb: vitrina cuadrada de 1,82 m de alto. Se quitan el piso, el diamante y los vidrios (los vidrios
#    los pone la app). Imprime las medidas que usa src/components/SalaMobiliario.jsx.
import bpy, sys, os, glob, mathutils

src, out = sys.argv[sys.argv.index('--') + 1:]
src, out = os.path.abspath(src), os.path.abspath(out)
V, M = mathutils.Vector, mathutils.Matrix


def limpio():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def obj(ruta):
    limpio()
    bpy.ops.wm.obj_import(filepath=ruta)
    return unir()


def unir():
    ms = [o for o in bpy.data.objects if o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in ms:
        o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]
    bpy.ops.object.make_single_user(object=True, obdata=True)
    if len(ms) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o


def caja(o):
    c = [v.co for v in o.data.vertices]
    return V([min(p[k] for p in c) for k in range(3)]), V([max(p[k] for p in c) for k in range(3)])


def soldar(o, d):
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=d)
    bpy.ops.object.mode_set(mode='OBJECT')


def reducir(o, caras):
    m = o.modifiers.new('dec', 'DECIMATE')
    tri = sum(len(p.vertices) - 2 for p in o.data.polygons)
    m.ratio = min(1, caras / tri)
    bpy.ops.object.modifier_apply(modifier='dec')


def materiales(o, f):
    """f(nombre) -> (nombre nuevo, color, metal, rugosidad)"""
    hechos = {}
    if not o.data.materials:
        o.data.materials.append(bpy.data.materials.new('x'))
    for i, m in enumerate(o.data.materials):
        n, col, met, rug = f(m.name if m else '')
        if n not in hechos:
            nm = bpy.data.materials.new('app_' + n)
            nm.name = n
            nm.use_nodes = True
            b = nm.node_tree.nodes['Principled BSDF']
            b.inputs['Base Color'].default_value = (*col, 1)
            b.inputs['Metallic'].default_value = met
            b.inputs['Roughness'].default_value = rug
            hechos[n] = nm
        o.data.materials[i] = hechos[n]


def exportar(o, nombre):
    o.name = nombre
    a, b = caja(o)
    print('LISTO', nombre, 'caras', len(o.data.polygons), [round(x, 3) for x in a], [round(x, 3) for x in b],
          [m.name for m in o.data.materials])
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, nombre + '.glb'), export_format='GLB', export_texcoords=False)


# ---------- Columna ----------
ALTO, K, Z0, Z1 = 4.6, 0.0055, 45, 212
o = obj(src + '/columna.obj')
soldar(o, 0.01)
a, b = caja(o)
fuste = ALTO - K * ((Z0 - a.z) + (b.z - Z1))
for v in o.data.vertices:
    z = v.co.z
    if z <= Z0:
        nz = K * (z - a.z)
    elif z >= Z1:
        nz = ALTO - K * (b.z - z)
    else:
        nz = K * (Z0 - a.z) + fuste * (z - Z0) / (Z1 - Z0)
    v.co = V((v.co.x * K, v.co.y * K, nz))
reducir(o, 9000)
bpy.ops.object.shade_smooth_by_angle(angle=0.7)
materiales(o, lambda n: ('marmol', (0.82, 0.75, 0.63), 0, 0.55))
exportar(o, 'columna')


# ---------- Luces ----------
def luz(ruta, nombre, caras, mat):
    o = obj(ruta)
    o.data.transform(M.Scale(0.01, 4))
    a, b = caja(o)
    o.data.transform(M.Translation((-(a.x + b.x) / 2, -(a.y + b.y) / 2, -b.z)))
    soldar(o, 0.0001)
    reducir(o, caras)
    bpy.ops.object.shade_smooth_by_angle(angle=0.6)
    materiales(o, mat)
    exportar(o, nombre)


def m_techo(n):
    if 'satin' in n:
        return ('luz', (1, 0.95, 0.85), 0, 0.5)
    return ('cromo', (0.6, 0.6, 0.6), 0.8, 0.3) if 'chrome' in n else ('negro', (0.05, 0.05, 0.05), 0.4, 0.45)


def m_foco(n):
    if 'glass' in n:
        return ('luz', (1, 0.95, 0.85), 0, 0.5)
    return ('cromo', (0.6, 0.6, 0.6), 0.8, 0.3) if 'chrome' in n else ('negro', (0.04, 0.04, 0.04), 0.3, 0.5)


luz(glob.glob(src + '/007_Tlon*/*satin.obj')[0], 'luz-techo', 3000, m_techo)
luz(src + '/lucesqueapuntan/AM152_076_Marion.obj', 'foco-riel', 3500, m_foco)

# ---------- Mesa de exhibición ----------
bpy.ops.wm.open_mainfile(filepath=src + '/mesaexhibicionreal.blend', use_scripts=False)
for x in list(bpy.data.objects):
    if x.name not in ('Cube.006', 'Cube.008', 'Cube.011'):
        bpy.data.objects.remove(x)
for m in bpy.data.materials:
    bs = m.node_tree and next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if bs:
        print('MATERIAL', m.name, [round(x, 2) for x in bs.inputs['Base Color'].default_value])
o = unir()
a, b = caja(o)
f = 1.82 / (b.z - a.z)
o.data.transform(M.Scale(f, 4) @ M.Translation((0, 0, -a.z)))
print('VIDRIO medio', round(0.965 * f, 3), 'abajo', round((2.18 - a.z) * f, 3), 'arriba', round((4.22 - a.z) * f, 3),
      'cojin', round((2.513 - a.z) * f, 3))
# el modelo es negro liso: nogal oscuro, como los muebles de la sala, con los paneles algo más claros
materiales(o, lambda n: ('paneles', (0.11, 0.055, 0.028), 0, 0.5) if n == 'Material.007' else ('nogal', (0.045, 0.022, 0.012), 0, 0.42))
exportar(o, 'mesa-exhibicion')
