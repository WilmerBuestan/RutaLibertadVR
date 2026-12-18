# Gente de la plaza en versión liviana, sacada de los aguadores (public/modelos/aguadores.glb): un hombre con poncho y
# sombrero y una mujer con rebozo y pollera, de unas 2.500 caras. Como son muchas personas, no llevan huesos: las posiciones
# de cada cuadro de caminar y de estar parado van en una tabla que lee la tarjeta gráfica (Paseantes.jsx), y todas las
# personas de un tipo se dibujan de una vez.
#
#   blender -b --factory-startup -P scripts/paseantes.py -- public/modelos/aguadores.glb public/modelos/paseantes.bin
#
# Archivo: largo del encabezado (uint32), encabezado JSON, y los datos en el orden que dice el encabezado.
import bpy, bmesh, json, sys
import numpy as np

entrada, salida = sys.argv[sys.argv.index('--') + 1:]
CUADROS = {'walk': 16, 'idle': 8}
# qué es cada color de la paleta de aguadores.py, para teñirlo por persona
PARTES = {'piel': 0, 'sombrero': 1, 'arriba': 2, 'abajo': 3, 'manto': 4}
AN, AL = 1536, 1024
CELDAS = ['paja', 'cinta', 'lienzo', 'camisa', 'hierro', 'barro', 'esmalte', 'pollera', 'soga', 'oscuro', 'ribete', 'cuero', 'pelo', 'esparto']
DE = {'paja': 1, 'lienzo': 3, 'camisa': 2, 'pollera': 3}

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=entrada)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
pistas = {t.name: t for t in arm.animation_data.nla_tracks}
arm.animation_data.action = None
# si todas las pistas están apagadas cuando Blender arma la escena, no anima el esqueleto aunque se prendan después: el
# primer tipo salía quieto (los hombres se deslizaban sin mover las piernas)
pistas['walk'].mute = False
obj = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}

def aligerar(o, caras):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.0004)
    # los flecos son triángulos sueltos: fuera
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(e.is_boundary for e in f.edges)], context='FACES')
    bm.to_mesh(o.data)
    bm.free()
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > caras:
        d = o.modifiers.new('d', 'DECIMATE')
        d.ratio = caras / n
        bpy.ops.object.modifier_move_to_index(modifier='d', index=0)
        bpy.ops.object.modifier_apply(modifier='d')

def parte_de(uv):
    """De la UV en la paleta a la parte"""
    x, y = uv[0] * AN - 1024, uv[1] * AL - 512
    if x < 0 or y < 0 or y >= 128:
        return 0
    i = int(y // 64) * 8 + int(x // 64)
    return DE.get(CELDAS[i], 0) if i < len(CELDAS) else 0

tipos, datos = {}, []
def agregar(a):
    datos.append(a.tobytes())
    return len(a.reshape(-1))

for tipo, (base, manto, caras) in {'hombre': ('hombre', 'poncho', (2300, 420)), 'mujer': ('mujer', 'rebozo', (2000, 460))}.items():
    mallas = [obj[base], obj[manto]]
    for o, c in zip(mallas, caras):
        aligerar(o, c)
    # vértices únicos por (malla, vértice, uv, parte)
    unicos, idx = {}, []
    for k, o in enumerate(mallas):
        me = o.data
        me.calc_loop_triangles()
        capa = me.uv_layers.active.data
        for t in me.loop_triangles:
            uvc = np.mean([capa[l].uv[:] for l in t.loops], 0)
            p = 4 if k else parte_de(uvc)
            for l in t.loops:
                uv = capa[l].uv
                clave = (k, me.loops[l].vertex_index, round(uv[0], 4), round(uv[1], 4), p)
                idx.append(unicos.setdefault(clave, len(unicos)))
    V = list(unicos)
    por_malla = [np.array([i for i, c in enumerate(V) if c[0] == k]) for k in (0, 1)]
    vert = [np.array([c[1] for c in V if c[0] == k]) for k in (0, 1)]
    pos = []
    nor = []
    for clip, n in CUADROS.items():
        for nombre, t in pistas.items():
            t.mute = nombre != clip
        f0, f1 = pistas[clip].strips[0].frame_start, pistas[clip].strips[0].frame_end
        for i in range(n):
            f = f0 + (f1 - f0) * i / n
            sc.frame_set(int(f), subframe=f % 1)
            dg = bpy.context.evaluated_depsgraph_get()
            P, N = np.zeros((len(V), 3)), np.zeros((len(V), 3))
            for k, o in enumerate(mallas):
                e = o.evaluated_get(dg)
                m = e.to_mesh()
                W = np.array(e.matrix_world)
                co = np.empty(len(m.vertices) * 3)
                no = np.empty(len(m.vertices) * 3)
                m.vertices.foreach_get('co', co)
                m.vertices.foreach_get('normal', no)
                co = co.reshape(-1, 3) @ W[:3, :3].T + W[:3, 3]
                no = no.reshape(-1, 3) @ np.linalg.inv(W[:3, :3])
                no /= np.maximum(np.linalg.norm(no, axis=1, keepdims=True), 1e-6)
                P[por_malla[k]], N[por_malla[k]] = co[vert[k]], no[vert[k]]
                e.to_mesh_clear()
            pos.append(P[:, [0, 2, 1]] * (1, 1, -1))  # a los ejes de three.js
            nor.append(N[:, [0, 2, 1]] * (1, 1, -1))
    pos, nor = np.array(pos), np.array(nor)
    print('TIPO', tipo, 'vértices', len(V), 'caras', len(idx) // 3, 'alto', round(float(pos[..., 1].max()), 2), 'piso', round(float(pos[..., 1].min()), 3),
          'partes', np.bincount([c[4] for c in V]).tolist())
    camina = float(np.ptp(pos[:CUADROS['walk']], axis=0)[:, 2].max())
    assert camina > .5, f'{tipo}: las piernas no se mueven ({camina:.2f} m)'
    uno = np.ones((*pos.shape[:2], 1))
    tipos[tipo] = {'vertices': len(V), 'indices': len(idx)}
    agregar(np.concatenate([pos, uno], -1).astype('<f2'))
    agregar(np.concatenate([nor, uno], -1).astype('<f2'))
    agregar(np.array([[c[2], 1 - c[3]] for c in V], '<f4'))
    agregar(np.array([c[4] for c in V], '<f4'))
    agregar(np.array(idx, '<u4'))
cab = json.dumps({'cuadros': CUADROS, 'tipos': tipos}).encode()
cab += b' ' * (-(4 + len(cab)) % 4)
with open(salida, 'wb') as f:
    f.write(np.uint32(len(cab)).tobytes() + cab + b''.join(datos))
print('PASEANTES', salida)
