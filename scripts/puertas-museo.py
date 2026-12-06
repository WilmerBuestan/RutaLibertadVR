# Imágenes de las puertas de la Sala de la Libertad: la vista principal de cada lugar, como si la puerta estuviera
# abierta y se viera adentro. Se recortan de las fotos 360° (public/panoramas/).
#
#   python3 scripts/puertas-museo.py
#
# Escribe public/cuadros/puerta-<sitio>.jpg (600 × 1050, la proporción del vano de 1,2 × 2,1 m). Si una puerta no
# tiene imagen, en la sala se ve cerrada con su color. Para agregar una: una línea en PUERTAS con la foto, el centro
# del recorte (fracción del ancho, 0 a 1: mira la foto y busca lo principal) y cuánto cortar arriba (cielo, techo).
import os
from PIL import Image

PUERTAS = {
    'casa-sucre': ('casa-sucre/patio.jpg', 0.48, 0.08),  # la pileta del patio
    'cima-libertad': ('cima-libertad.jpg', 0.5, 0.0),
    'centro-historico': ('centro-historico/plaza-grande.jpg', 0.66, 0.06),  # Palacio de Carondelet
}
ANCHO, ALTO = 600, 1050

for sitio, (archivo, centro, arriba) in PUERTAS.items():
    im = Image.open('public/panoramas/' + archivo).convert('RGB')
    w, h = im.size
    top = int(h * arriba)
    alto = h - top
    ancho = int(alto * ANCHO / ALTO)
    x = min(max(int(w * centro - ancho / 2), 0), w - ancho)
    sal = im.crop((x, top, x + ancho, h)).resize((ANCHO, ALTO), Image.LANCZOS)
    ruta = f'public/cuadros/puerta-{sitio}.jpg'
    sal.save(ruta, quality=84, optimize=True, progressive=True)
    print(ruta, f'{os.path.getsize(ruta) // 1024} KB')
