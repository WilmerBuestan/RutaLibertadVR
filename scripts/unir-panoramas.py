# Une los bordes de las panorámicas del celular para que den la vuelta sin costura.
#
# El modo panorámica del celular termina la vuelta un poco "de más": el final de la foto repite lo que
# está al comienzo. Este script corta lo repetido y funde la unión con un degradado ancho, así que el
# salto (de enfoque, de luz o de perspectiva) queda disimulado. Si la foto no repite nada, igual funde
# los dos bordes en una franja angosta para que no se vea un corte duro.
#
#   python3 scripts/unir-panoramas.py
#
# Lee las fotos originales de recursos-fuente/ y escribe public/panoramas/<escena>/<sala>.jpg.
# Imprime la nueva `proporcion` de cada sala y el factor para corregir la u de los puntos `foto: [u, v]`
# en src/data/sitios.js (u nueva = u / repite_desde).
#
# REPITE: fracción del ancho donde el final empieza a repetir el comienzo (1 = no repite).
# Se midió a ojo con montajes de los bordes (un mismo objeto al final y al comienzo).
import os
from PIL import Image, ImageOps
import numpy as np

SRC = 'recursos-fuente/modelos/centroHistorico/'
ANCHO = 6144
FUNDIDO = 0.035  # ancho del degradado, en fracción del ancho final
FOTOS = {
    'casa-sucre': {
        'patio': ('patio casa de sucre', 0.947),
        'operaciones': ('sala de operaciones casa de sucre', 1),
        'reuniones': ('salon de reunion casa sucre', 0.815),
        'calderon': ('sala casa sucre', 1),
        'dormitorio': ('dormitorio de sucre', 1),
        'capilla': ('capilla de sucre', 1),
    },
    'centro-historico': {
        'plaza-grande': ('carondelet', 0.897),
        'la-ronda': ('calle la ronda', 0.904),
        'santo-domingo': ('plaza  de santo domingo', 0.90),
        'sagrario': ('Iglesia el sagrario', 0.83),
    },
}

for escena, salas in FOTOS.items():
    os.makedirs(f'public/panoramas/{escena}', exist_ok=True)
    for sala, (archivo, repite) in salas.items():
        im = ImageOps.exif_transpose(Image.open(SRC + archivo + '.jpg')).convert('RGB')
        a = np.asarray(im, dtype=np.float32)
        h, w = a.shape[:2]
        f = int(w * FUNDIDO)
        P = min(int(w * repite), w - f)  # sin repetición: se sacrifica una franja para fundir
        nueva = a[:, :P].copy()
        # Al comienzo, la foto pasa de "lo que seguía al final" (columna P en adelante) a su propio comienzo:
        # la columna 0 nueva continúa justo después de la última, sin salto.
        alfa = np.linspace(0, 1, f, dtype=np.float32)[None, :, None]
        nueva[:, :f] = a[:, P:P + f] * (1 - alfa) + a[:, :f] * alfa
        sal = Image.fromarray(np.clip(nueva, 0, 255).astype(np.uint8))
        sal = sal.resize((ANCHO, round(h * ANCHO / P)), Image.LANCZOS)
        ruta = f'public/panoramas/{escena}/{sala}.jpg'
        sal.save(ruta, quality=82, optimize=True, progressive=True)
        print(f'{escena}/{sala}: repite_desde {P / w:.3f}  proporcion {sal.height / sal.width:.3f}  '
              f'{sal.size}  {os.path.getsize(ruta) // 1024} KB')
