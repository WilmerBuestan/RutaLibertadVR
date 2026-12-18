# Arma las texturas de las Galerías con las fotos de frente del Salón de época (scripts/estilo-salon.py, 300 px por
# metro). La pared es una franja que se repite a lo largo y va del piso al techo (4,8 m), de abajo hacia arriba:
#   zócalo celeste con paneles de filo dorado · campo de seda beige (ahí van los cuadros) · cenefa de cadeneta ·
#   friso de celosía con medallones.
# El piso son las tablas del salón, con los bordes mezclados para que se repita sin costura.
#
#   python3 scripts/estilo-salon-texturas.py recursos-fuente/salon
#   → public/texturas/museo/salon-pared-color.jpg (2,93 × 4,8 m) y salon-piso-color.jpg (2,6 × 2,3 m)
import os, sys
import numpy as np
from PIL import Image, ImageFilter, ImageStat

carpeta = sys.argv[1]
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SALIDA = os.path.join(RAIZ, 'public', 'texturas', 'museo')
PXM = 300
ALTO_SALA = 4.8
este = Image.open(os.path.join(carpeta, 'pared-este.png')).convert('RGB')
norte = Image.open(os.path.join(carpeta, 'pared-norte.png')).convert('RGB')
piso = Image.open(os.path.join(carpeta, 'piso.png')).convert('RGB')


def brillo(im, objetivo):
    """Lleva el color medio de un pedazo a `objetivo` (las fotos del salón tienen luz distinta en cada parte)"""
    m = ImageStat.Stat(im).mean
    return Image.merge('RGB', [c.point(lambda v, k=objetivo[i] / max(m[i], 1): min(255, int(v * k))) for i, c in enumerate(im.split())])


def repetir(pedazo, ancho, alto, fundido=40):
    """Llena ancho × alto repitiendo el pedazo a lo largo, con las uniones fundidas"""
    w, h = pedazo.size
    lienzo = Image.new('RGB', (ancho, alto))
    paso = w - fundido
    x = 0
    rampa = Image.linear_gradient('L').rotate(90, expand=True).resize((fundido, h))  # 0 a la izquierda → 255
    while x < ancho:
        if x == 0:
            lienzo.paste(pedazo, (0, 0))
        else:
            lienzo.paste(pedazo.crop((fundido, 0, w, h)), (x + fundido, 0))
            mezcla = Image.composite(pedazo.crop((0, 0, fundido, h)), lienzo.crop((x, 0, x + fundido, h)), rampa)
            lienzo.paste(mezcla, (x, 0))
        x += paso
    return lienzo.crop((0, 0, ancho, alto))


def parejo(im, radio=60):
    """Quita las manchas grandes de luz (divide por una versión muy borrosa) y deja el detalle de las tablas"""
    borroso = im.filter(ImageFilter.GaussianBlur(radio))
    m = ImageStat.Stat(im).mean
    a = np.asarray(im).astype(np.float32)
    bl = np.asarray(borroso).astype(np.float32) + 1
    a = a / bl * np.array(m, dtype=np.float32)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def sin_costura(im, f=60):
    """Repetible en las dos direcciones: cada borde se funde con el del frente"""
    w, h = im.size
    out = im.copy()
    for k in range(f):
        a = (k + 1) / (f + 1)
        col_i, col_d = im.crop((k, 0, k + 1, h)), im.crop((w - f + k, 0, w - f + k + 1, h))
        out.paste(Image.blend(col_d, col_i, a), (w - f + k, 0))
    im = out.copy()
    for k in range(f):
        a = (k + 1) / (f + 1)
        fil_a, fil_b = im.crop((0, k, w, k + 1)), im.crop((0, h - f + k, w, h - f + k + 1))
        out.paste(Image.blend(fil_b, fil_a, a), (0, h - f + k))
    return out


# ---- Pared: una franja de 2,93 m (un medallón y una celosía del friso) ----
FRISO = norte.crop((100, 20, 980, 250))  # celosía con medallón + rosetón, 2,93 m
ANCHO = FRISO.width
ZOCALO = este.crop((125, 1160, 475, 1537))  # un panel con filo dorado y medio espacio, 1,17 m
# el enchufe del espacio de la derecha: se tapa con el mismo espacio un poco más arriba
ZOCALO.paste(brillo(ZOCALO.crop((314, 196, 350, 268)), ImageStat.Stat(ZOCALO.crop((314, 340, 350, 350))).mean), (314, 268))
CENEFA = este.crop((1430, 100, 2560, 180))  # cadeneta dorada con su filete
SEDA = este.crop((1460, 300, 1700, 1060))  # seda lisa del panel grande, sin el cuadro
alto_px = int(ALTO_SALA * PXM)
h_z, h_c, h_f = ZOCALO.height, CENEFA.height, FRISO.height
h_s = alto_px - h_z - h_c - h_f
pared = Image.new('RGB', (ANCHO, alto_px))
y = 0
for pedazo, alto, tono in ((FRISO, h_f, (150, 150, 140)), (CENEFA, h_c, (175, 160, 125)), (SEDA, h_s, (196, 186, 160)),
                           (ZOCALO, h_z, (150, 162, 160))):
    if pedazo is SEDA:
        tira = repetir(SEDA, ANCHO, SEDA.height).resize((ANCHO, alto))
    elif pedazo is ZOCALO:
        tira = repetir(ZOCALO.resize((ANCHO // 3 + 1, h_z)), ANCHO, h_z, fundido=1)
    elif pedazo is CENEFA:
        tira = CENEFA.resize((ANCHO, h_c))
    else:
        tira = FRISO
    pared.paste(brillo(tira, tono), (0, y))
    y += alto
pared = pared.resize((1024, int(1024 * alto_px / ANCHO)), Image.LANCZOS)
pared.save(os.path.join(SALIDA, 'salon-pared-color.jpg'), quality=88)
print('pared', round(ANCHO / PXM, 2), 'm de ancho ·', pared.size, '· bandas', h_f, h_c, h_s, h_z)

# ---- Piso: tablas de un lugar despejado del salón ----
TABLAS = piso.crop((900, 2490, 1680, 3180))
tablas = sin_costura(brillo(parejo(TABLAS), (168, 156, 138)))
tablas = tablas.resize((1024, int(1024 * tablas.height / tablas.width)), Image.LANCZOS)
tablas.save(os.path.join(SALIDA, 'salon-piso-color.jpg'), quality=88)
print('piso', round(TABLAS.width / PXM, 2), '×', round(TABLAS.height / PXM, 2), 'm ·', tablas.size)
