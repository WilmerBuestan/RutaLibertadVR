# Prepara las imágenes de la Zona de test que se pusieron en public/test/ con cualquier nombre y tamaño.
#
#   python3 scripts/preparar-test.py [--probar]
#
# Empata cada nombre con el esperado ("casa sucre 1 2.jpeg" -> casa-sucre-1-2.jpg; tolera errores de tipeo, como
# "ruco" por "rucu"), recorta al centro a 4:3 (en las verticales se queda con la parte de arriba, donde suelen
# estar las caras) y la guarda en 800 × 600 como JPG. Los originales se mueven a recursos-fuente/test/.
# Después corre npm run imagenes-test para actualizar la lista. --probar: solo muestra el empate.
import difflib, os, re, shutil, subprocess, sys, unicodedata
from PIL import Image, ImageOps

probar = '--probar' in sys.argv
CARPETA = 'public/test'
ids = subprocess.run(['node', '-e', "import('./src/data/sitios.js').then(m => console.log(m.SITIOS.map(s => s.id + ':' + s.preguntas.map(q => q.opciones.length).join(',')).join(' ')))"],
                     capture_output=True, text=True, check=True).stdout.split()
esperados = []
for x in ids:
    sid, ns = x.split(':')
    for qi, n in enumerate(ns.split(',')):
        esperados += [f'{sid}-{qi + 1}-{i + 1}' for i in range(int(n))]

def normal(nombre):
    n = unicodedata.normalize('NFD', os.path.splitext(nombre)[0].lower())
    n = ''.join(c for c in n if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]+', '-', n).strip('-')

IMG = ('.jpg', '.jpeg', '.png', '.webp')
archivos = [f for f in sorted(os.listdir(CARPETA)) if f.lower().endswith(IMG) and f[:-4] not in esperados]
empate, problemas = {}, []
for f in archivos:
    n = normal(f)
    # los números tienen que coincidir exactos; el nombre del sitio puede venir con errores
    m = re.match(r'(.*?)-(\d+)-(\d+)$', n)
    candidatos = [e for e in esperados if m and e.endswith(f'-{m[2]}-{m[3]}')]
    c = difflib.get_close_matches(n, candidatos, n=1, cutoff=0.6)
    if not c:
        problemas.append(f'sin empate: {f}')
    elif c[0] in empate.values():
        problemas.append(f'repetido: {f} -> {c[0]}')
    else:
        empate[f] = c[0]
for f, c in empate.items():
    print(f'{f:32s} -> {c}.jpg')
if problemas:
    print('\n'.join(problemas))
    sys.exit('No preparé nada: renombra esos archivos y vuelve a correrlo.')
if probar:
    sys.exit(0)

os.makedirs('recursos-fuente/test', exist_ok=True)
for f, c in empate.items():
    origen = os.path.join(CARPETA, f)
    im = ImageOps.exif_transpose(Image.open(origen)).convert('RGB')
    # cubrir 4:3: recorta lo que sobra; en las verticales, desde arriba (a 15 % del sobrante)
    im = ImageOps.fit(im, (800, 600), Image.LANCZOS, centering=(0.5, 0.15 if im.height > im.width * 0.75 else 0.5))
    im.save(os.path.join(CARPETA, c + '.jpg'), quality=84, optimize=True, progressive=True)
    shutil.move(origen, os.path.join('recursos-fuente/test', f))
print(f'\n{len(empate)} listas en {CARPETA}/; originales en recursos-fuente/test/')
