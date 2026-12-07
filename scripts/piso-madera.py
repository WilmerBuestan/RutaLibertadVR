# Texturas del piso de madera (juego PBR de Wilmer, 4096 px) para las gafas.
#
#   python3 scripts/piso-madera.py recursos-fuente/modelos/pisomadera/Wood_Floor_001/tex public/texturas
#
# Salen tres JPG que usa src/components/pisoMadera.js:
#  - piso-madera-color.jpg      2048 px (lo que más se ve)
#  - piso-madera-normal.jpg     1024 px (relieve de las juntas y la veta)
#  - piso-madera-rugosidad.jpg  1024 px (three.js usa rugosidad: es el brillo "Gloss" invertido)
# Una baldosa de la textura mide unos 1,9 m (16 tablas de ~12 cm de ancho).
import sys, os
from PIL import Image, ImageOps

src, dst = sys.argv[1:3]
os.makedirs(dst, exist_ok=True)
Image.open(f'{src}/Wood_Floor_001_Diffiuse.jpg').convert('RGB').resize((2048, 2048), Image.LANCZOS).save(
    f'{dst}/piso-madera-color.jpg', quality=85, optimize=True)
Image.open(f'{src}/Wood_Floor_001_Normal.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS).save(
    f'{dst}/piso-madera-normal.jpg', quality=90, optimize=True)
gloss = Image.open(f'{src}/Wood_Floor_001_Spec_Gloss.jpg').convert('L').resize((1024, 1024), Image.LANCZOS)
ImageOps.invert(gloss).save(f'{dst}/piso-madera-rugosidad.jpg', quality=90, optimize=True)
for f in sorted(os.listdir(dst)):
    if f.startswith('piso-madera'):
        print(f, os.path.getsize(f'{dst}/{f}') // 1024, 'KB')
