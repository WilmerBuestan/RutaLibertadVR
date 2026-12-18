# Rellena con IA (Stable Diffusion, en este computador) lo que les falta a las fotos 360°: el techo o el cielo, el piso
# y las esquinas. Es el paso 2 de scripts/completar-360.py, hecho solo. La foto real no se toca: la IA pinta únicamente
# lo transparente, y en el borde se mezcla suave con la foto.
#
#   1) Instalar una vez (unos 6 GB, en ~/.cache/ruta-libertad-ia; necesita tarjeta NVIDIA):
#        python3 -m venv ~/.cache/ruta-libertad-ia/venv
#        ~/.cache/ruta-libertad-ia/venv/bin/pip install torch diffusers transformers accelerate pillow numpy safetensors
#   2) Rellenar (todas las salas preparadas, o solo las que se nombren):
#        ~/.cache/ruta-libertad-ia/venv/bin/python scripts/rellenar-360-ia.py [casa-sucre-patio ...]
#   3) Unir cada una: python3 scripts/completar-360.py unir casa-sucre/patio.jpg
#
# Las caras sin rellenar quedan guardadas en recursos-fuente/completar-360/<sala>/originales/, así se puede repetir
# con otra descripción (cambia DESCRIPCION abajo) o con otra semilla.
import os
import shutil
import sys

import numpy as np
os.environ.setdefault('PYTORCH_CUDA_ALLOC_CONF', 'expandable_segments:True')
import torch
from diffusers import StableDiffusionInpaintPipeline
from PIL import Image, ImageFilter

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARPETA = os.path.join(RAIZ, 'recursos-fuente', 'completar-360')
MODELO = 'stable-diffusion-v1-5/stable-diffusion-inpainting'
LADO = 768  # tamaño al que trabaja la IA (la cara mide 1536: el relleno se agranda y se mezcla en el borde)
CARAS = ['frente', 'derecha', 'atras', 'izquierda', 'arriba', 'abajo']

# Qué pintar en cada sala: (techo o cielo, piso). Las paredes usan la descripción del piso (sus huecos son las
# esquinas de abajo).
TECHO_SALA = 'white plastered ceiling of a colonial house in Quito with dark wooden beams and a cane reed ceiling, photo looking straight up'
PISO_MADERA = 'polished old dark hardwood floor boards of a colonial house, photo looking straight down, no people'
CIELO = 'overcast grey cloudy sky over Quito, photo looking straight up, soft light'
DESCRIPCION = {
    'casa-sucre-calderon': (TECHO_SALA, PISO_MADERA),
    'casa-sucre-capilla': (TECHO_SALA, PISO_MADERA),
    'casa-sucre-dormitorio': (TECHO_SALA, PISO_MADERA),
    'casa-sucre-reuniones': (TECHO_SALA, PISO_MADERA),
    'casa-sucre-operaciones': ('white plastered ceiling with dark wooden beams, colonial room, photo looking straight up', PISO_MADERA),
    'casa-sucre-patio': (
        'white overcast sky seen from a colonial courtyard, edges of red tiled roof eaves and white arcades, photo looking straight up',
        'grey stone paving and green grass of a colonial courtyard, photo looking straight down, no people',
    ),
    'centro-historico-la-ronda': (CIELO, 'dark grey cobblestone street, photo looking straight down, no people'),
    'centro-historico-plaza-grande': (CIELO, 'dark grey stone tiles of a city square, photo looking straight down, no people'),
    'centro-historico-santo-domingo': (CIELO, 'grey stone paving with red brick stripes, city square, photo looking straight down, no people'),
    'centro-historico-sagrario': (
        'ornate baroque church vault ceiling with gilded details and paintings, photo looking straight up',
        'old dark wooden church floor, photo looking straight down, no people',
    ),
}
NEGATIVO = 'people, person, text, watermark, blurry, distorted, cartoon, painting frame, logo'


def rellenar(pipe, img, prompt, semilla):
    """img: RGBA de la cara. Devuelve RGB con lo transparente pintado por la IA y mezclado con la foto."""
    n = img.size[0]
    alfa = np.asarray(img)[..., 3]
    hueco = Image.fromarray(((alfa < 128) * 255).astype(np.uint8))
    # la IA pinta un poco más allá del hueco, para que la unión quede dentro de su dibujo
    mascara = hueco.filter(ImageFilter.MaxFilter(25))
    # fondo del hueco: los colores de la foto difuminados (orienta a la IA)
    rgb = img.convert('RGB')
    medio = tuple(int(c) for c in np.asarray(rgb)[alfa >= 128].mean(0)) if (alfa >= 128).any() else (128, 128, 128)
    base = Image.new('RGB', img.size, medio)
    base.paste(rgb, mask=Image.fromarray(alfa))
    base = Image.composite(base.filter(ImageFilter.GaussianBlur(40)), base, hueco)
    g = torch.Generator('cuda').manual_seed(semilla)
    pintado = pipe(
        prompt=prompt,
        negative_prompt=NEGATIVO,
        image=base.resize((LADO, LADO), Image.LANCZOS),
        mask_image=mascara.resize((LADO, LADO), Image.NEAREST),
        height=LADO,
        width=LADO,
        num_inference_steps=35,
        guidance_scale=7.0,
        generator=g,
    ).images[0].resize((n, n), Image.LANCZOS)
    # la foto real encima; en el borde del hueco, mezcla suave
    suave = hueco.filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.GaussianBlur(14))
    return Image.composite(pintado, rgb, suave)


def main(salas):
    pipe = StableDiffusionInpaintPipeline.from_pretrained(MODELO, torch_dtype=torch.float16, variant='fp16', safety_checker=None)
    # la tarjeta del portátil tiene 4 GB: cada parte del modelo pasa a la GPU solo mientras se usa
    pipe.enable_model_cpu_offload()
    pipe.vae.enable_tiling()
    pipe.set_progress_bar_config(disable=True)
    for sala in salas:
        d = os.path.join(CARPETA, sala)
        techo, piso = DESCRIPCION.get(sala, (CIELO, PISO_MADERA))
        orig = os.path.join(d, 'originales')
        os.makedirs(orig, exist_ok=True)
        for i, cara in enumerate(CARAS):
            fuente = os.path.join(orig, cara + '.png')
            if not os.path.exists(fuente):
                shutil.copy(os.path.join(d, cara + '.png'), fuente)
            img = Image.open(fuente).convert('RGBA')
            falta = (np.asarray(img)[..., 3] < 128).mean()
            if falta < 0.0005:
                img.convert('RGB').save(os.path.join(d, cara + '.png'))
                continue
            prompt = techo if cara == 'arriba' else piso
            rellenar(pipe, img, prompt, 1809 + i).save(os.path.join(d, cara + '.png'))
            print(f'{sala:32s} {cara:10s} rellenado {falta:5.1%}', flush=True)


if __name__ == '__main__':
    todas = sorted(x for x in os.listdir(CARPETA) if os.path.isdir(os.path.join(CARPETA, x)))
    main(sys.argv[1:] or todas)
