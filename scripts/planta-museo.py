# Planta del museo (etapa 1: el edificio en bloques). Basada en los planos de Wilmer (recursos-fuente/planos/) con las
# medidas corregidas: la propuesta está en recursos-fuente/planos/propuesta/propuesta-planta.png.
#
#   python3 scripts/planta-museo.py        → src/data/planta.json
#
# De ese JSON salen el modelo (scripts/edificio-museo.py, en Blender), las paredes que no se atraviesan y la ubicación
# de las cosas en la app (src/edificio.js). Una sola fuente: si cambia una medida, se cambia aquí.
#
# Coordenadas como en la app: x hacia el este, z hacia el SUR (el norte es -z, hacia donde miras al entrar), metros.
# El centro de la rotonda es (0, 0).
#
#                     Portal 3 (norte)
#          Portal 2  ┌───────────────┐  Portal 4
#    Galerías ───────│   ROTONDA     │─────── Armería
#    (oeste)         │  (cúpula)     │        (este)
#          Portal 1  └───────┬───────┘  Portal 5
#                        Vestíbulo
#                     Acceso (sur, calle)
import json
import math
import os

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GROSOR = 0.6  # muros de piedra y adobe
ALTO_SALA = 4.8  # vestíbulo y alas
ALTO_PASO = 3.6  # arcos de paso entre salas
ALTO_TAMBOR = 7.0  # muros de la rotonda; encima va la cúpula
APOTEMA = 7.5  # rotonda: del centro a la cara interior de cada muro (185 m²)
ANCHO_PASO = 3.0

muros = []  # { de: [x, z], a: [x, z], alto, grosor, vanos: [{ d, ancho, alto, desde, arco }] }
# d: del inicio del muro al centro del vano; desde: altura del alféizar (0 = puerta o paso); arco: medio punto arriba


def muro(de, a, alto=ALTO_SALA, vanos=(), grosor=GROSOR):
    muros.append({'de': [round(v, 3) for v in de], 'a': [round(v, 3) for v in a], 'alto': alto, 'grosor': grosor,
                  'vanos': list(vanos)})


def rect(x0, z0, x1, z1, alto, vanos_por_lado):
    """Sala rectangular: muros por fuera de la cara interior (x0..x1, z0..z1).
    vanos_por_lado: {'n'|'s'|'e'|'o': [(centro en x o z, ancho, alto)]}"""
    g = GROSOR / 2
    def vanos(lado, inicio):
        return [{'d': round(abs(v[0] - inicio), 3), 'ancho': v[1], 'alto': v[2], 'desde': v[3] if len(v) > 3 else 0,
                 'arco': True} for v in vanos_por_lado.get(lado, [])]
        # (centro, ancho, alto[, desde]): todos los vanos de las salas llevan arco de medio punto
    # norte (z0) y sur (z1) van de oeste a este; los extremos se alargan para cerrar las esquinas
    muro((x0 - GROSOR, z0 - g), (x1 + GROSOR, z0 - g), alto, vanos('n', x0 - GROSOR))
    muro((x0 - GROSOR, z1 + g), (x1 + GROSOR, z1 + g), alto, vanos('s', x0 - GROSOR))
    muro((x0 - g, z0), (x0 - g, z1), alto, vanos('o', z0))
    muro((x1 + g, z0), (x1 + g, z1), alto, vanos('e', z0))


# ---- Rotonda octogonal: caras al N, NE, E, SE, S, SO, O, NO ----
R_EXT = (APOTEMA + GROSOR / 2) / math.cos(math.pi / 8)  # vértices de la línea media del muro
LADO = 2 * (APOTEMA + GROSOR / 2) * math.tan(math.pi / 8)
caras = {}
for k, nombre in enumerate(['n', 'ne', 'e', 'se', 's', 'so', 'o', 'no']):
    ang = -math.pi / 2 + k * math.pi / 4  # en la app el norte es -z: ángulo medido con x = cos, z = sin
    a0, a1 = ang - math.pi / 8, ang + math.pi / 8
    de = (R_EXT * math.cos(a0), R_EXT * math.sin(a0))
    a = (R_EXT * math.cos(a1), R_EXT * math.sin(a1))
    vanos = [{'d': round(LADO / 2, 3), 'ancho': ANCHO_PASO, 'alto': ALTO_PASO, 'desde': 0, 'arco': True}] if nombre in ('e', 's', 'o') else []
    muro(de, a, ALTO_TAMBOR, vanos)
    caras[nombre] = {'angulo': round(math.degrees(ang), 2), 'centro': [round(APOTEMA * math.cos(ang), 3),
                                                                      round(APOTEMA * math.sin(ang), 3)]}

# ---- Pasos con arco entre la rotonda y las salas (2 m de largo) ----
FIN_ROT = APOTEMA + GROSOR  # cara exterior de la rotonda
# cuánto se mete el paso en la rotonda: la cara exterior está a FIN_ROT; el paso empieza ahí
def paso(eje, signo, largo=2.0):
    h = ANCHO_PASO / 2 + GROSOR / 2
    # los muros del paso terminan en el eje del muro de cada lado: si llegaran a la cara de la sala quedarían dos caras
    # en el mismo plano (se ven manchas negras)
    i, f = FIN_ROT - GROSOR / 2, APOTEMA + GROSOR + largo - GROSOR / 2
    if eje == 'z':
        muro((-h, signo * i), (-h, signo * f), ALTO_PASO + 0.6)
        muro((h, signo * i), (h, signo * f), ALTO_PASO + 0.6)
    else:
        muro((signo * i, -h), (signo * f, -h), ALTO_PASO + 0.6)
        muro((signo * i, h), (signo * f, h), ALTO_PASO + 0.6)
    return APOTEMA + GROSOR + largo  # donde empieza la sala (cara interior)

INI_SUR = paso('z', 1)
INI_ESTE = paso('x', 1)
INI_OESTE = paso('x', -1)

# ---- Vestíbulo (sur): 9,5 × 9,5 m. Entrada principal al sur; puertas cerradas a los lados ----
VEST = {'x0': -4.75, 'x1': 4.75, 'z0': INI_SUR, 'z1': INI_SUR + 9.5}
rect(VEST['x0'], VEST['z0'], VEST['x1'], VEST['z1'], ALTO_SALA, {
    'n': [(0, ANCHO_PASO, ALTO_PASO)],
    's': [(0, 2.4, 3.6), (-3.2, 1.2, 3.4, 1.0), (3.2, 1.2, 3.4, 1.0)],  # portón de la calle y dos ventanas
})

# ---- Alas de 12,5 × 12,5 m ----
GAL = {'x0': -INI_OESTE - 12.5, 'x1': -INI_OESTE, 'z0': -6.25, 'z1': 6.25}  # Galerías de la Memoria (oeste)
ARM = {'x0': INI_ESTE, 'x1': INI_ESTE + 12.5, 'z0': -6.25, 'z1': 6.25}  # Armería (este)
# Ventanas con reja: en las Galerías a la altura de la vista; en la Armería altas, sobre las vitrinas
VENT_GAL = [(-19.0, 1.3, 3.6, 1.0), (-13.7, 1.3, 3.6, 1.0)]
VENT_ARM = [(13.7, 1.3, 4.2, 2.3), (19.0, 1.3, 4.2, 2.3)]
rect(GAL['x0'], GAL['z0'], GAL['x1'], GAL['z1'], ALTO_SALA,
     {'e': [(0, ANCHO_PASO, ALTO_PASO)], 'n': VENT_GAL, 's': VENT_GAL})
rect(ARM['x0'], ARM['z0'], ARM['x1'], ARM['z1'], ALTO_SALA,
     {'o': [(0, ANCHO_PASO, ALTO_PASO)], 'n': VENT_ARM, 's': VENT_ARM})

# Nichos de los personajes contra el muro oeste de las Galerías: tabiques de 1,4 m que salen de la pared
NICHOS = []
for i, zc in enumerate([-4.7, -1.55, 1.55, 4.7]):
    NICHOS.append({'x': GAL['x0'] + 0.9, 'z': zc})
for zt in (-3.12, 0, 3.12):
    muro((GAL['x0'], zt), (GAL['x0'] + 1.4, zt), ALTO_SALA - 1.2, grosor=0.3)

# Bóveda de la armería (para el cráneo): recinto de 3,5 × 4 m contra el muro este, abierto al oeste
BOV = {'x0': ARM['x1'] - 3.5, 'x1': ARM['x1'], 'z0': -2.0, 'z1': 2.0}
muro((BOV['x0'], BOV['z0']), (BOV['x1'], BOV['z0']), ALTO_SALA - 1.4, grosor=0.4)
muro((BOV['x0'], BOV['z1']), (BOV['x1'], BOV['z1']), ALTO_SALA - 1.4, grosor=0.4)
muro((BOV['x0'], BOV['z0']), (BOV['x0'], BOV['z1']), ALTO_SALA - 1.4, grosor=0.4,
     vanos=[{'d': 2.0, 'ancho': 1.6, 'alto': 2.8, 'desde': 0, 'arco': True}])

# ---- Pisos y techos ----
oct_int = [[round(APOTEMA / math.cos(math.pi / 8) * math.cos(-math.pi / 2 + math.pi / 8 + k * math.pi / 4), 3),
            round(APOTEMA / math.cos(math.pi / 8) * math.sin(-math.pi / 2 + math.pi / 8 + k * math.pi / 4), 3)]
           for k in range(8)]
def caja(r, alto, nombre):
    return {'nombre': nombre, 'puntos': [[r['x0'], r['z0']], [r['x1'], r['z0']], [r['x1'], r['z1']], [r['x0'], r['z1']]],
            'techo': alto}
h = ANCHO_PASO / 2
salas = [
    {'nombre': 'rotonda', 'puntos': oct_int, 'techo': None},  # la cierra la cúpula
    caja(VEST, ALTO_SALA, 'vestibulo'),
    caja(GAL, ALTO_SALA, 'galerias'),
    caja(ARM, ALTO_SALA, 'armeria'),
    caja({'x0': -h, 'x1': h, 'z0': APOTEMA, 'z1': INI_SUR}, ALTO_PASO, 'paso-sur'),
    caja({'x0': APOTEMA, 'x1': INI_ESTE, 'z0': -h, 'z1': h}, ALTO_PASO, 'paso-este'),
    caja({'x0': -INI_OESTE, 'x1': -APOTEMA, 'z0': -h, 'z1': h}, ALTO_PASO, 'paso-oeste'),
]

# Columnas de la rotonda: ocho, frente a los vértices del octógono (dejan libres los portales y los pasos)
COLUMNAS = [[round(5.6 * math.cos(-math.pi / 2 + math.pi / 8 + k * math.pi / 4), 3),
             round(5.6 * math.sin(-math.pi / 2 + math.pi / 8 + k * math.pi / 4), 3)] for k in range(8)]

# Lámparas (plano eléctrico): un anillo de ocho en la rotonda, una cuadrícula en el vestíbulo y en las alas, y una
# en cada paso. [x, alto, z]. Las usa el horneado de luz en Blender y la app para dibujar las lámparas encendidas.
cx = lambda r: (r['x0'] + r['x1']) / 2
cz = lambda r: (r['z0'] + r['z1']) / 2
LAMPARAS = (
    [[round(4.2 * math.cos(k * math.pi / 4), 3), 5.6, round(4.2 * math.sin(k * math.pi / 4), 3)] for k in range(8)]
    + [[x, ALTO_SALA - 0.9, cz(VEST) + dz] for x in (-2.4, 2.4) for dz in (-2.4, 2.4)]
    + [[cx(GAL) + dx, ALTO_SALA - 0.9, dz] for dx in (-3.5, 0, 3.5) for dz in (-3.5, 3.5)]
    + [[cx(ARM) + dx, ALTO_SALA - 0.9, dz] for dx in (-3.5, 0, 3.5) for dz in (-3.5, 3.5)]
    + [[cx(BOV), ALTO_SALA - 0.9, 0]]  # la bóveda, que solo tiene la puerta
)

planta = {
    'nota': 'Generado por scripts/planta-museo.py. No editar a mano.',
    'grosor': GROSOR,
    'altoSala': ALTO_SALA,
    'altoPaso': ALTO_PASO,
    'rotonda': {'apotema': APOTEMA, 'tambor': ALTO_TAMBOR, 'cupula': 5.2, 'linterna': 1.4, 'caras': caras},
    'muros': muros,
    'salas': salas,
    'columnas': {'radio': 0.38, 'puntos': COLUMNAS},
    'pedestal': {'x': 0, 'z': 0, 'radio': 1.1},
    'vestibulo': VEST,
    'galerias': GAL,
    'armeria': ARM,
    'boveda': BOV,
    'nichos': NICHOS,
    'entrada': {'x': 0, 'z': VEST['z1'] + GROSOR, 'ancho': 2.4},
    'lamparas': [[round(v, 3) for v in l] for l in LAMPARAS],
    'gradas': {'x0': -3.5, 'x1': 3.5, 'z0': VEST['z1'] + GROSOR, 'z1': VEST['z1'] + GROSOR + 3.0, 'alto': 0.6},
}
salida = os.path.join(RAIZ, 'src', 'data', 'planta.json')
with open(salida, 'w', encoding='utf-8') as f:
    json.dump(planta, f, ensure_ascii=False, indent=1)
area = lambda r: (r['x1'] - r['x0']) * (r['z1'] - r['z0'])
print(f'muros: {len(muros)}  rotonda: {8 * APOTEMA ** 2 * math.tan(math.pi / 8):.0f} m²')
print(f'vestíbulo {area(VEST):.0f} m²  galerías {area(GAL):.0f} m²  armería {area(ARM):.0f} m²')
print('escrito', os.path.relpath(salida, RAIZ))
