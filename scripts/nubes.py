# Nubes del cielo: de «Fluffy Cloud» (Loïc Norgeot, CC BY), que son 675 rodajas transparentes de una nube (imposible de
# dibujar en las gafas por tanta transparencia encimada). Aquí se rearma la nube en volumen, se le calcula la luz del sol
# (de costado) y del cielo (de arriba) y se retrata desde varios lados: una lámina de 6 nubes que Nubes.jsx reparte.
#   R = luz del sol, G = luz del cielo, alfa = densidad
#
#   blender -b --factory-startup -P scripts/nubes.py -- "recursos-fuente/modelos/plaza grande/nube.glb" public/texturas/nubes.webp
import bpy, sys
import numpy as np

entrada, salida = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=entrada)
N = 128
W, H = 512, 384

def volumen(o):
    """Las rodajas de una malla → densidad N×N×N, con los ejes x, y, z del modelo"""
    img = next(n.image for n in o.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE')
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    a = px[..., 3] * px[..., :3].max(-1) if px[..., 3].min() < .99 else px[..., :3].max(-1)
    uv = np.array([d.uv[:] for d in o.data.uv_layers.active.data])
    P = np.array([(o.matrix_world @ v.co)[:] for v in o.data.vertices])
    # cada rodaja: 2 triángulos con 4 esquinas; se agrupan por su plano
    eje = int(np.argmax(np.abs(np.array(o.data.polygons[0].normal @ o.matrix_world.to_3x3().transposed()))))
    planos = {}
    for p in o.data.polygons:
        ls = list(p.loop_indices)
        vs = [o.data.loops[l].vertex_index for l in ls]
        planos.setdefault(round(float(P[vs][:, eje].mean()), 4), []).extend(zip(vs, ls))
    otros = [k for k in range(3) if k != eje]
    lam = []
    g = (np.arange(N) + .5) / N
    for c in sorted(planos):
        v = np.array([i for i, _ in planos[c]])
        t = uv[[l for _, l in planos[c]]]
        q = P[v][:, otros]
        A = np.c_[q, np.ones(len(q))]
        K = np.linalg.lstsq(A, t, rcond=None)[0]  # posición → uv
        lo, hi = P[:, otros].min(0), P[:, otros].max(0)
        x, y = np.meshgrid(lo[0] + g * (hi[0] - lo[0]), lo[1] + g * (hi[1] - lo[1]), indexing='ij')
        u = np.stack([x, y, np.ones_like(x)], -1) @ K
        lam.append(a[np.clip(u[..., 1] * h, 0, h - 1).astype(int), np.clip(u[..., 0] * w, 0, w - 1).astype(int)])
    lam = np.array(lam)
    i = np.clip(((np.arange(N) + .5) / N * len(lam)).astype(int), 0, len(lam) - 1)
    print('RODAJAS', o.name, len(lam), 'eje', eje)
    return np.moveaxis(lam[i], 0, eje)

vol = sum(volumen(o) for o in bpy.data.objects if o.type == 'MESH' and 'Icosphere' not in o.name) / 3

def suave(a, n, veces=2):
    for _ in range(veces):
        for e in range(3):
            q = np.pad(a, [(n, n) if k == e else (0, 0) for k in range(3)])
            c = np.cumsum(q, axis=e)
            c = np.concatenate([np.zeros_like(np.take(c, [0], e)), c], e)
            a = (np.take(c, range(2 * n + 1, c.shape[e]), e) - np.take(c, range(0, c.shape[e] - 2 * n - 1), e)) / (2 * n + 1)
    return a
vol = suave(vol, 2)
vol /= np.percentile(vol[vol > vol.max() * .05], 92)
print('VOLUMEN', vol.shape, 'llena', round(float((vol > .2).mean()), 3))
az = np.random.default_rng(1809)

def ruido(forma, celdas):
    """Ruido suave en 3D"""
    r = az.random((celdas + 2,) * 3).astype(np.float32)
    for e, n in enumerate(forma):
        t = np.arange(n) / n * celdas
        i = t.astype(int)
        f = t - i
        f = f * f * (3 - 2 * f)
        s = [1, 1, 1]
        s[e] = n
        f = f.reshape(s).astype(np.float32)
        r = np.take(r, i, e) * (1 - f) + np.take(r, i + 1, e) * f
    return r

def retrato(copos):
    """Un cúmulo: varias copias de la nube (tamaños y lados distintos) sobre una misma base. Devuelve H×W×4"""
    n = (256, 192, 112)
    g = np.meshgrid(*[(np.arange(m) + .5) / m for m in n], indexing='ij')
    d = np.zeros(n, np.float32)
    for cx, alto, cz, r in copos:  # centro, radio a lo ancho y cuánto sube, en fracciones de la lámina
        giro = az.integers(4)
        v = np.moveaxis(vol, 2, 1)
        if giro % 2:
            v = np.moveaxis(v, 0, 2)
        if giro >= 2:
            v = v[::-1]
        # la nube original ocupa cerca del 70 % de su cubo
        q = [(g[0] - cx) / (2.5 * r), (g[1] - .16 - alto * .42) / (alto * 1.35), (g[2] - cz) / (2.5 * r * n[0] / n[2])]
        q = [np.clip((c + .5) * N, 0, N - 1).astype(int) for c in q]
        d = np.maximum(d, v[q[0], q[1], q[2]])
    d = suave(d, 1)
    f = ruido(n, 7) * .42 + ruido(n, 17) * .33 + ruido(n, 40) * .25
    d = np.clip((d * 1.5 - (f - .25) * 1.35), 0, 1) * np.clip((d - .06) / .22, 0, 1)
    y = (np.arange(n[1]) + .5) / n[1]
    d *= np.clip((y - .13) / .12, 0, 1).reshape(1, -1, 1)  # base plana
    borde = lambda m: np.clip(np.minimum(np.arange(m), np.arange(m)[::-1]) / (m * .07), 0, 1)
    d *= borde(n[0]).reshape(-1, 1, 1) * borde(n[1]).reshape(1, -1, 1)
    k = .10
    sol = np.exp(-k * .55 * (np.cumsum(d[::-1], 0)[::-1] - d))  # el sol entra por la derecha
    cielo = np.exp(-k * .5 * (np.cumsum(d[:, ::-1], 1)[:, ::-1] - d))
    paso = 1 - np.exp(-k * 1.6 * d)
    antes = np.cumprod(1 - paso, 2) / (1 - paso)
    peso = paso * antes
    alfa = peso.sum(2)
    q = np.stack([(sol * peso).sum(2) / np.maximum(alfa, 1e-4), (cielo * peso).sum(2) / np.maximum(alfa, 1e-4), np.zeros_like(alfa), alfa], -1)
    q = q.transpose(1, 0, 2)
    # a tamaño final, con interpolación
    yy, xx = np.meshgrid((np.arange(H) + .5) / H * n[1] - .5, (np.arange(W) + .5) / W * n[0] - .5, indexing='ij')
    i, j = np.clip(yy, 0, n[1] - 1.001).astype(int), np.clip(xx, 0, n[0] - 1.001).astype(int)
    fy, fx = (np.clip(yy, 0, n[1] - 1) - i)[..., None], (np.clip(xx, 0, n[0] - 1) - j)[..., None]
    return (q[i, j] * (1 - fx) + q[i, j + 1] * fx) * (1 - fy) + (q[i + 1, j] * (1 - fx) + q[i + 1, j + 1] * fx) * fy

lamina = np.zeros((H * 2, W * 3, 4), np.float32)
TIPOS = [  # (centro x, alto, centro z, radio)
    [(.50, .74, .5, .20), (.30, .50, .45, .17), (.70, .54, .55, .17), (.15, .30, .5, .11), (.85, .32, .5, .11), (.42, .56, .3, .15)],
    [(.36, .60, .5, .17), (.56, .78, .5, .17), (.74, .46, .45, .16), (.18, .34, .5, .13), (.88, .26, .5, .09)],
    [(.50, .34, .5, .20), (.26, .30, .5, .18), (.75, .28, .5, .18), (.12, .20, .5, .09), (.89, .18, .5, .08)],
    [(.62, .70, .5, .19), (.40, .48, .5, .17), (.22, .36, .5, .14), (.82, .38, .5, .13)],
    [(.30, .34, .5, .17), (.52, .46, .5, .15), (.72, .30, .5, .17), (.88, .20, .5, .09), (.13, .20, .5, .09)],
    [(.48, .52, .5, .17), (.66, .38, .5, .15), (.32, .36, .5, .14)],
]
for i, copos in enumerate(TIPOS):
    lamina[(i // 3) * H:(i // 3 + 1) * H, (i % 3) * W:(i % 3 + 1) * W] = retrato(copos)
img = bpy.data.images.new('nubes', W * 3, H * 2, alpha=True)
img.colorspace_settings.name = 'Non-Color'
img.alpha_mode = 'CHANNEL_PACKED'
img.pixels = np.clip(lamina, 0, 1).ravel()
img.filepath_raw = salida
img.file_format = 'WEBP'
img.save(quality=88)
print('NUBES', salida, 'alfa media', round(float(lamina[..., 3].mean()), 3))
