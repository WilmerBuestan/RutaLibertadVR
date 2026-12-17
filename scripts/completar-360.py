# Completar las fotos 360° con IA (techo, piso y bordes) SIN tocar la foto real.
#
# Las panorámicas del celular no llegan al techo ni al piso: la app rellena eso con la misma foto estirada y borrosa.
# Con este script ese relleno puede ser una imagen hecha con IA (relleno generativo de Photoshop, Krita + IA, etc.).
# La foto real se sigue viendo encima, igual que ahora; lo de la IA solo completa lo que falta alrededor.
#
#  1) Preparar: corta la foto en las 6 caras de un cubo (como mirar adelante, atrás, a los lados, arriba y abajo).
#     Lo que la foto no cubre queda TRANSPARENTE: eso es lo que la IA debe rellenar.
#
#       python3 scripts/completar-360.py preparar casa-sucre/patio.jpg
#
#     Deja recursos-fuente/completar-360/casa-sucre-patio/ con frente.png, derecha.png, atras.png, izquierda.png,
#     arriba.png y abajo.png. Las más importantes son arriba (techo o cielo) y abajo (piso).
#
#  2) Rellenar con IA: abrir cada cara, seleccionar lo transparente y pedir, por ejemplo, "techo de madera colonial con
#     vigas" o "piso de piedra de patio colonial". Guardar con el MISMO nombre (PNG o JPG) en la misma carpeta.
#     No cambiar el tamaño de la imagen. Lo que la foto ya tenía puede quedar igual (la app pone la foto real encima).
#
#  3) Unir: vuelve a juntar las 6 caras en una foto 360° y la pone junto a la original:
#
#       python3 scripts/completar-360.py unir casa-sucre/patio.jpg
#
#     Escribe public/panoramas/casa-sucre/patio-completa.jpg. La app la usa sola si existe (Panorama.jsx); para
#     volver al relleno borroso, basta borrarla.
#
# Funciona igual con las fotos 360° de verdad (esféricas, de 2:1): ahí solo se rellenan los huecos que tengan.
import os
import sys

import numpy as np
from PIL import Image

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PANORAMAS = os.path.join(RAIZ, 'public', 'panoramas')
CARPETA = os.path.join(RAIZ, 'recursos-fuente', 'completar-360')
HORIZONTE_CILINDRICA = 0.55  # el mismo de src/data/sitios.js (fracción desde arriba)
ANCHO_SALIDA = 4096  # la completa es solo el fondo: la foto real va encima con su resolución
CARAS = ['frente', 'derecha', 'atras', 'izquierda', 'arriba', 'abajo']


def horizonte_de(foto):
    """Horizonte de la sala en src/data/sitios.js, si tiene uno propio (si no, el de las cilíndricas)."""
    import re
    texto = open(os.path.join(RAIZ, 'src', 'data', 'sitios.js'), encoding='utf-8').read()
    m = re.search(r"foto: '" + re.escape(foto) + r"'[^}]*?horizonte: ([0-9.]+)", texto)
    return float(m.group(1)) if m else HORIZONTE_CILINDRICA


def a_esfera(img, horizonte, ancho):
    """Foto -> imagen esférica (equirectangular) RGBA, con lo que falta transparente.
    Si la foto es del celular (cilíndrica), cada fila se pone en su ángulo, como la dibuja la app
    (Panorama.jsx, fondoDifuso y FotoCilindrica): la foto da la vuelta completa y su horizonte queda a la altura
    de los ojos."""
    w, h = img.size
    a = np.asarray(img.convert('RGBA')).astype(np.float32)
    W, H = ancho, ancho // 2
    if abs(w / h - 2) < 0.02:  # ya es esférica
        return np.asarray(img.convert('RGBA').resize((W, H), Image.LANCZOS)).astype(np.float32)
    R = w / (2 * np.pi)
    lat = np.pi * (0.5 - (np.arange(H) + 0.5) / H)  # de +90° (arriba) a -90°
    fila = horizonte * h - R * np.tan(lat)  # fila de la foto que corresponde a cada fila de la esfera
    col = (np.arange(W) + 0.5) / W * w - 0.5
    return muestrear(a, fila[:, None] + 0 * col[None, :], col[None, :] + 0 * fila[:, None], vuelta=True)


def muestrear(a, y, x, vuelta):
    """Muestreo bilineal de la imagen a en (y, x) flotantes; fuera de la imagen (en y) da transparente."""
    h, w = a.shape[:2]
    fuera = (y < -0.5) | (y > h - 0.5)
    y = np.clip(y, 0, h - 1)
    if vuelta:
        x = np.mod(x, w)
    else:
        x = np.clip(x, 0, w - 1)
    y0 = np.floor(y).astype(int)
    x0 = np.floor(x).astype(int)
    y1 = np.minimum(y0 + 1, h - 1)
    x1 = (x0 + 1) % w if vuelta else np.minimum(x0 + 1, w - 1)
    fy = (y - y0)[..., None]
    fx = (x - x0)[..., None]
    r = (a[y0, x0] * (1 - fx) + a[y0, x1] * fx) * (1 - fy) + (a[y1, x0] * (1 - fx) + a[y1, x1] * fx) * fy
    r[fuera] = 0
    return r


def direcciones(cara, n):
    """Dirección (x, y, z) de cada píxel de una cara del cubo. -Z = frente (el centro de la foto), +Y = arriba."""
    t = (np.arange(n) + 0.5) / n * 2 - 1
    u, v = np.meshgrid(t, -t)  # u: a la derecha, v: hacia arriba en la imagen
    uno = np.ones_like(u)
    return {
        'frente': (u, v, -uno),
        'derecha': (uno, v, u),
        'atras': (-u, v, uno),
        'izquierda': (-uno, v, -u),
        'arriba': (u, uno, v),  # el borde de abajo de la imagen sigue al de arriba del frente
        'abajo': (u, -uno, -v),  # el borde de arriba de la imagen sigue al de abajo del frente
    }[cara]


def a_lonlat(x, y, z):
    lon = np.arctan2(x, -z)  # 0 = frente, positivo a la derecha
    lat = np.arctan2(y, np.hypot(x, z))
    return lon, lat


def esfera_a_cara(e, cara, n):
    H, W = e.shape[:2]
    lon, lat = a_lonlat(*direcciones(cara, n))
    # el centro de la foto (u = 0,5) es el frente
    x = (lon / (2 * np.pi) + 0.5) * W - 0.5
    y = (0.5 - lat / np.pi) * H - 0.5
    return muestrear(e, y, x, vuelta=True)


def caras_a_esfera(caras, ancho):
    W, H = ancho, ancho // 2
    lon = ((np.arange(W) + 0.5) / W - 0.5) * 2 * np.pi
    lat = (0.5 - (np.arange(H) + 0.5) / H) * np.pi
    lon, lat = np.meshgrid(lon, lat)
    x = np.cos(lat) * np.sin(lon)
    y = np.sin(lat)
    z = -np.cos(lat) * np.cos(lon)
    salida = np.zeros((H, W, 3), np.float32)
    ax, ay, az = np.abs(x), np.abs(y), np.abs(z)
    # en qué cara cae cada dirección, y dónde dentro de la cara (inverso de direcciones())
    sel = {
        'frente': (az >= ax) & (az >= ay) & (z < 0),
        'atras': (az >= ax) & (az >= ay) & (z >= 0),
        'derecha': (ax > az) & (ax >= ay) & (x >= 0),
        'izquierda': (ax > az) & (ax >= ay) & (x < 0),
        'arriba': (ay > ax) & (ay > az) & (y >= 0),
        'abajo': (ay > ax) & (ay > az) & (y < 0),
    }
    for cara, m in sel.items():
        img = caras[cara]
        n = img.shape[0]
        X, Y, Z = x[m], y[m], z[m]
        if cara == 'frente':
            u, v = X / -Z, Y / -Z
        elif cara == 'atras':
            u, v = -X / Z, Y / Z
        elif cara == 'derecha':
            u, v = Z / X, Y / X
        elif cara == 'izquierda':
            u, v = Z / X, -Y / X
        elif cara == 'arriba':
            u, v = X / Y, Z / Y
        else:
            u, v = -X / Y, Z / Y
        px = (u + 1) / 2 * n - 0.5
        py = (1 - (v + 1) / 2) * n - 0.5
        salida[m] = muestrear(img, py[None, :], px[None, :], vuelta=False)[0, :, :3]
    return salida


def nombre_carpeta(foto):
    return os.path.join(CARPETA, os.path.splitext(foto)[0].replace('/', '-'))


def preparar(foto):
    img = Image.open(os.path.join(PANORAMAS, foto))
    e = a_esfera(img, horizonte_de(foto), max(ANCHO_SALIDA, img.size[0]))
    n = e.shape[1] // 4
    d = nombre_carpeta(foto)
    os.makedirs(d, exist_ok=True)
    for cara in CARAS:
        c = esfera_a_cara(e, cara, n)
        Image.fromarray(np.clip(c, 0, 255).astype(np.uint8), 'RGBA').save(os.path.join(d, cara + '.png'))
        vacio = (c[..., 3] < 128).mean()
        print(f'{cara:10s} {n}×{n}  falta rellenar: {vacio:5.1%}')
    print('Caras en', os.path.relpath(d, RAIZ))


def leer_cara(d, cara):
    for ext in ('.png', '.jpg', '.jpeg', '.webp'):
        p = os.path.join(d, cara + ext)
        if os.path.exists(p):
            return np.asarray(Image.open(p).convert('RGBA')).astype(np.float32)
    sys.exit(f'Falta la cara "{cara}" en {d}')


def unir(foto):
    d = nombre_carpeta(foto)
    caras = {c: leer_cara(d, c) for c in CARAS}
    faltan = [c for c, a in caras.items() if (a[..., 3] < 128).mean() > 0.01]
    if faltan:
        print('Aviso: todavía hay partes transparentes en', ', '.join(faltan), '(quedarán negras)')
    e = caras_a_esfera(caras, ANCHO_SALIDA)
    salida = os.path.join(PANORAMAS, os.path.splitext(foto)[0] + '-completa.jpg')
    Image.fromarray(np.clip(e, 0, 255).astype(np.uint8), 'RGB').save(salida, quality=85)
    print('Escrita', os.path.relpath(salida, RAIZ))


if __name__ == '__main__':
    if len(sys.argv) != 3 or sys.argv[1] not in ('preparar', 'unir'):
        sys.exit('Uso: python3 scripts/completar-360.py preparar|unir <escena>/<foto>.jpg')
    (preparar if sys.argv[1] == 'preparar' else unir)(sys.argv[2])
