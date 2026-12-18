# Criollos de la plaza (hombre con levita, chaleco y sombrero de copa; mujer con vestido de volantes, mantilla y peineta),
# hechos a partir de la lámina de frente y espalda que pasó Wilmer: cada parte del cuerpo es un tubo con el contorno de la
# lámina, pintado con la misma imagen, y camina con las animaciones de los aguadores. Sale en el formato de paseantes.bin
# (una tabla de posiciones por cuadro, sin huesos) más una textura: arriba los colores y abajo qué se puede teñir.
#
#   python3 scripts/criollos.py "recursos-fuente/modelos/plaza grande/criollos.png" public/modelos/aguadores.glb \
#     public/modelos/criollos.bin public/texturas/criollos.webp
import json, os, subprocess, sys, tempfile
import numpy as np

CUADROS = {'walk': 16, 'idle': 8}
HUESOS = ['Hips', 'Spine2', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand',
          'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot']

if 'bpy' in sys.modules or sys.argv[0].endswith('blender'):
    # ---- Dentro de Blender: solo saca los giros de los huesos en cada cuadro ----
    import bpy
    entrada, salida = sys.argv[sys.argv.index('--') + 1:]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=entrada)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    arm.animation_data.action = None
    pistas = {t.name: t for t in arm.animation_data.nla_tracks}
    giros, cadera = [], []
    for clip, n in CUADROS.items():
        for nombre, t in pistas.items():
            t.mute = nombre != clip
        f0, f1 = pistas[clip].strips[0].frame_start, pistas[clip].strips[0].frame_end
        for i in range(n):
            f = f0 + (f1 - f0) * i / n
            bpy.context.scene.frame_set(int(f), subframe=f % 1)
            giros.append([np.array(arm.pose.bones[h].matrix.to_3x3().normalized() @ arm.data.bones[h].matrix_local.to_3x3().normalized().inverted()) for h in HUESOS])
            cadera.append(np.array(arm.pose.bones['Hips'].matrix.translation))
    reposo = [np.array(arm.data.bones[h].head_local) for h in HUESOS]
    np.savez(salida, giros=np.array(giros), cadera=np.array(cadera), reposo=np.array(reposo))
    sys.exit()

from PIL import Image
lamina, aguadores, salida, textura = sys.argv[1:]
with tempfile.TemporaryDirectory() as d:
    subprocess.run(['blender', '-b', '--factory-startup', '--python-exit-code', '1', '-P', os.path.abspath(__file__), '--', aguadores, d + '/g.npz'],
                   check=True, stdout=subprocess.DEVNULL)
    npz = dict(np.load(d + '/g.npz'))
GIROS, CADERA, REPOSO = npz['giros'], npz['cadera'], dict(zip(HUESOS, npz['reposo']))
assert np.ptp(GIROS[:16], axis=0).max() > .3, 'las animaciones salieron quietas'

# ---- Textura: las cuatro vistas, con el fondo rellenado con el color del borde ----
VISTAS = [5, 290, 575, 865]  # x donde empieza cada vista en la lámina; y empieza en 90
AN, AL = 290, 700
E = 1.8  # las medidas de abajo están en píxeles de la lámina por 1,8
img = np.array(Image.open(lamina).convert('RGBA')).astype(float) / 255
vistas = []
for x in VISTAS:
    v = np.zeros((AL, AN, 4))
    r = img[90:90 + AL, x:x + AN]
    v[:, :r.shape[1]] = r
    hay = v[..., 3] > .9
    c = v[..., :3] * hay[..., None]
    for _ in range(24):  # crece un píxel por vuelta
        suma, n = np.zeros_like(c), np.zeros(hay.shape)
        for eje, s in ((0, 1), (0, -1), (1, 1), (1, -1)):
            suma += np.roll(c * hay[..., None], s, eje)
            n += np.roll(hay, s, eje)
        nuevo = ~hay & (n > 0)
        c[nuevo] = suma[nuevo] / n[nuevo][:, None]
        hay |= nuevo
    vistas.append(c)
color = np.concatenate(vistas, 1)
Y, X = np.mgrid[0:AL, 0:AN] * E
def tenible(c, mujer, espalda):
    """Máscaras de lo que se tiñe: r = levita o vestido, g = chaleco, b = pantalón"""
    lum, mx, mn = c.mean(-1), c.max(-1), c.min(-1)
    sat = (mx - mn) / np.maximum(mx, .02)
    suave = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1)
    m = np.zeros_like(c)
    if mujer:
        # lo dorado, sin la cara, las manos ni la mantilla
        m[..., 0] = suave(.50, .62, sat) * (Y > 290) * (Y < 1150) * ~((Y > 570) & (Y < 740) & (np.abs(X - (252 if espalda else 258)) > 172))
        # en la falda no hay piel: ahí entran también los brillos de la seda (el encaje es casi gris)
        falda = (Y > 545) * (Y < 1150) * (np.abs(X - (249 if espalda else 258)) < np.interp(Y, [545, 600, 700, 800, 1150], [80, 112, 150, 185, 260]))
        talle = (Y > 400) * (Y < 515) * (np.abs(X - (249 if espalda else 258)) < 82)  # debajo del escote tampoco hay piel
        m[..., 0] = np.maximum(m[..., 0], (falda | talle) * suave(.36, .46, sat))
    else:
        m[..., 0] = suave(.34, .24, lum) * (Y > 238) * (Y < 862) * ~((Y > 655) & (np.abs(X - 263) > 165))
        if not espalda:
            chaleco = (Y > 265) * (Y < 602) * (np.abs(X - 266) < 95) * suave(.35, .5, sat) * suave(.2, .3, lum)
            m[..., 1] = chaleco
            m[..., 0] *= ~((np.abs(X - 266) < 40) & (Y > 360) & (Y < 600))
        m[..., 2] = suave(.35, .45, lum) * (Y > 575) * (Y < 940) * (np.abs(X - 263) < 130) * (sat < .42) * (1 - m[..., 1])
    return m
mascara = np.concatenate([tenible(v, k > 1, k % 2 == 1) for k, v in enumerate(vistas)], 1)
Image.fromarray((np.concatenate([color, mascara]).clip(0, 1) * 255).astype('uint8')).save(textura, quality=90, method=6)
def media(a, b, canal):
    """Claridad media (lineal) de lo que tiñe ese canal, para que el tinte quede con el color pedido"""
    lin, m = color[:, a * AN:b * AN].mean(-1) ** 2.2, mascara[:, a * AN:b * AN, canal]
    return float((lin * m).sum() / m.sum()) if m.sum() else 1.

# ---- Formas: aros con (y, x izquierda, x derecha, fondo adelante, fondo atrás) en medidas de la lámina ----
class Cuerpo:
    def __init__(self, centro, centro_atras, piso, metro, vista, juntas):
        self.cx, self.ca, self.piso, self.m, self.vista = centro, centro_atras, piso, metro, vista
        self.J = juntas
        self.p, self.uv, self.w, self.caras = [], [], [], []
        self.zonas = {}
    def aros(self, aros, peso, lados=16, tapas=(True, True), arco=None, nombre=None, muestra=None):
        """aros: lista de (centro xyz, eje ancho, eje fondo adelante, eje fondo atrás); arco: solo un pedazo de la vuelta"""
        ini = len(self.p)
        a = np.linspace(arco[0], arco[1], lados) if arco else np.arange(lados) * 2 * np.pi / lados
        for c, ancho, adel, atras in aros:
            for t in a:
                s = np.sin(t)
                q = c + ancho * np.cos(t) + (adel if s >= 0 else atras) * abs(s) * (1 if s >= 0 else -1)
                self.punto(q, c + (q - c) * .93, peso(q), muestra)
        n, cols = len(aros), lados if not arco else lados - 1
        for i in range(n - 1):
            for k in range(cols):
                k2 = (k + 1) % lados
                frente = np.sin((a[k] + (a[k] + (a[1] - a[0]))) / 2) > 0
                A, B, C, D = (ini + i * lados + k, ini + i * lados + k2, ini + (i + 1) * lados + k2, ini + (i + 1) * lados + k)
                self.caras += [(A, B, C, frente), (A, C, D, frente)]
        for lado, i in zip(tapas, (0, n - 1)):
            if lado and not arco:
                c = aros[i][0]
                self.punto(c, c, peso(c), muestra)
                m = len(self.p) - 1
                for k in range(lados):
                    q = (ini + i * lados + k, ini + i * lados + (k + 1) % lados)
                    frente = np.sin(a[k] + np.pi / lados) > 0
                    self.caras.append((m, q[1], q[0], frente) if i == 0 else (m, q[0], q[1], frente))
        if nombre:
            self.zonas[nombre] = (ini, len(self.p))
    def punto(self, q, u, w, muestra):
        self.p.append(q)
        self.uv.append(u[:2] if muestra is None else np.array(muestra, float))
        total = sum(w.values())
        self.w.append({k: v / total for k, v in w.items()})
    def torno(self, tabla, peso, pasos=None, **o):
        """Tubo vertical; la tabla se interpola a `pasos` aros"""
        t = np.array(tabla, float)
        ys = t[:, 0] if pasos is None else np.unique(np.concatenate([np.linspace(t[0, 0], t[-1, 0], pasos), t[[0, -1], 0]]))
        f = [np.interp(ys, t[:, 0], t[:, k]) for k in range(1, 5)]
        self.aros([(np.array([(l + r) / 2, y, 0.]), np.array([(r - l) / 2, 0, 0.]), np.array([0, 0, d]), np.array([0, 0, e]))
                   for y, l, r, d, e in zip(ys, *f)], peso, **o)
    def brazo(self, linea, peso_de, **o):
        """Brazo de la izquierda de la lámina (el derecho de la persona) y su espejo: (x, y, medio ancho, medio fondo)"""
        for lado, nombre in ((1, 'Right'), (-1, 'Left')):
            t = np.array(linea, float)
            if lado < 0:
                t[:, 0] = 2 * self.cx - t[:, 0]
            eje = np.gradient(t[:, :2], axis=0)
            eje /= np.linalg.norm(eje, axis=1, keepdims=True)
            self.aros([(np.array([x, y, 0.]), np.array([e[1], -e[0], 0]) * a, np.array([0, 0, d]), np.array([0, 0, d]))
                       for (x, y, a, d), e in zip(t, eje)], peso_de(nombre), lados=10, nombre='brazo' + nombre, **o)
    def pie(self, x, ancho, alto, talon, punta, peso, muestra=None):
        """Zapato: aros de atrás hacia adelante"""
        z = np.linspace(0, 1, 7)
        A = np.array([.55, .85, .9, .85, 1, .85, .35]) * ancho
        H = np.array([.7, 1, 1, .72, .5, .38, .22]) * alto
        self.aros([(np.array([x, self.piso - h / 2, talon + (punta - talon) * t]), np.array([a, 0, 0]), np.array([0, -h / 2, 0.]), np.array([0, -h / 2, 0.]))
                   for t, a, h in zip(z, A, H)], peso, lados=10, muestra=muestra)

rampa = lambda a, b, v: float(np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1)))

def pesos(J, cx):
    def tronco(q):
        t = rampa(J['Hips'][1], J['Spine2'][1] - 60, q[1])
        return {'Hips': 1 - t, 'Spine2': t + 1e-6}
    def cabeza(q):
        t = rampa(J['Head'][1] + 25, J['Head'][1] - 15, q[1])
        return {'Spine2': 1 - t, 'Head': t + 1e-6}
    def brazo(n):
        h, c, m = (J['Right' + k] for k in ('Arm', 'ForeArm', 'Hand'))
        def f(q):
            a, b, d = rampa(h[1] - 25, h[1] + 35, q[1]), rampa(c[1] - 35, c[1] + 35, q[1]), rampa(m[1] - 15, m[1] + 15, q[1])
            return {'Spine2': (1 - a) + 1e-6, n + 'Arm': a * (1 - b), n + 'ForeArm': a * b * (1 - d), n + 'Hand': a * b * d}
        return f
    def pierna(n):
        r, t = J['RightLeg'], J['RightFoot']
        def f(q):
            a, b = rampa(r[1] - 50, r[1] + 50, q[1]), rampa(t[1] - 20, t[1] + 20, q[1])
            c = .5 * rampa(J['Hips'][1] + 80, J['Hips'][1] - 10, q[1])
            return {'Hips': c, n + 'UpLeg': (1 - c) * (1 - a) + 1e-6, n + 'Leg': a * (1 - b), n + 'Foot': a * b}
        return f
    def falda(y0, y1, cuanto, ancho, corva=0):
        """La tela cuelga de la cadera y las piernas la empujan, cada una por su lado"""
        def f(q):
            t = cuanto * rampa(y0, y1, q[1])
            iz = rampa(-ancho, ancho, q[0] - cx)
            k = corva * rampa(J['RightLeg'][1] - 60, J['RightLeg'][1] + 120, q[1])
            return {'Hips': 1 - t, 'LeftUpLeg': t * iz * (1 - k), 'LeftLeg': t * iz * k, 'RightUpLeg': t * (1 - iz) * (1 - k), 'RightLeg': t * (1 - iz) * k}
        return f
    return tronco, cabeza, brazo, pierna, falda

def juntas(cx, d):
    r = {}
    for k, (x, y) in d.items():
        if k in ('Hips', 'Spine2', 'Head'):
            r[k] = np.array([cx, y, 0.])
        else:
            r['Right' + k], r['Left' + k] = np.array([x, y, 0.]), np.array([2 * cx - x, y, 0.])
    return r

def hombre():
    cx = 266
    J = juntas(cx, {'Hips': (0, 630), 'Spine2': (0, 500), 'Head': (0, 262), 'Arm': (154, 322), 'ForeArm': (112, 460), 'Hand': (54, 640),
                    'UpLeg': (206, 650), 'Leg': (193, 925), 'Foot': (188, 1140)})
    c = Cuerpo(cx, 784 - 522, 1196, 1.84 / 1166, 0, J)
    tronco, cabeza, brazo, pierna, falda = pesos(J, cx)
    # sombrero de copa, ala, cabeza y cuello
    c.torno([(30, 209, 324, 60, 60), (40, 205, 328, 64, 64), (90, 210, 322, 60, 60), (132, 211, 320, 60, 66)], cabeza, lados=16)
    c.torno([(127, 212, 320, 60, 66), (131, 183, 349, 84, 90), (137, 183, 349, 86, 92), (149, 208, 324, 64, 70)], cabeza, lados=16, tapas=(False, False))
    c.torno([(140, 212, 320, 56, 66), (165, 212, 321, 62, 68), (185, 214, 320, 64, 66), (205, 219, 314, 65, 60), (225, 228, 305, 63, 48), (242, 240, 293, 58, 36),
             (254, 254, 279, 46, 26)], cabeza, pasos=10, lados=20, nombre='cabeza')
    c.torno([(222, 232, 301, 34, 42), (250, 224, 308, 42, 46), (300, 222, 312, 60, 50)], cabeza, lados=12, tapas=(False, False))
    # levita cerrada hasta la cintura
    c.torno([(242, 226, 306, 30, 48), (262, 203, 331, 44, 58), (280, 172, 361, 56, 66), (296, 146, 387, 64, 72), (318, 136, 397, 74, 78), (350, 138, 394, 82, 84),
             (410, 144, 389, 86, 82), (465, 146, 388, 80, 76), (520, 142, 390, 76, 76), (570, 139, 392, 78, 82)], tronco, pasos=14, lados=20)
    # faldón: abierto adelante, cuelga por los lados y atrás
    c.torno([(556, 138, 393, 78, 82), (640, 133, 399, 84, 92), (740, 127, 405, 88, 100), (848, 121, 412, 90, 108)], falda(590, 850, .55, 60),
            pasos=8, lados=17, arco=(np.pi * .86, np.pi * 2.14))
    # pantalón, botas y zapatos
    c.torno([(560, 160, 372, 74, 72), (620, 154, 378, 72, 74), (680, 152, 380, 66, 70), (725, 180, 352, 48, 54)], falda(600, 730, .4, 80), lados=14)
    for s, n in ((1, 'Right'), (-1, 'Left')):
        m = [(660, 150, 262, 58, 62), (760, 150, 256, 56, 58), (840, 151, 243, 49, 50), (900, 155, 235, 43, 46), (938, 154, 235, 42, 44), (944, 146, 236, 46, 48),
             (1008, 150, 232, 43, 48), (1014, 157, 225, 37, 43), (1070, 158, 221, 33, 38), (1130, 158, 218, 32, 34), (1170, 154, 216, 34, 36)]
        c.torno([(y, *((l, r) if s > 0 else (2 * cx - r, 2 * cx - l)), d, e) for y, l, r, d, e in m], pierna(n), lados=12)
        c.pie(187 if s > 0 else 2 * cx - 187, 37, 66, -46, 118, lambda q, n=n: {n + 'Foot': 1})
    c.brazo([(160, 300, 20, 34), (148, 325, 33, 44), (137, 365, 37, 46), (123, 410, 37, 43), (109, 462, 35, 39), (90, 528, 32, 36), (71, 582, 33, 36), (59, 622, 33, 36),
             (56, 630, 26, 26), (50, 652, 24, 22), (45, 680, 23, 18), (46, 706, 17, 15), (51, 730, 8, 9)], brazo)
    return c

def mujer():
    cx = 258
    J = juntas(cx, {'Hips': (0, 600), 'Spine2': (0, 480), 'Head': (0, 290), 'Arm': (158, 345), 'ForeArm': (94, 512), 'Hand': (44, 638),
                    'UpLeg': (214, 625), 'Leg': (208, 890), 'Foot': (205, 1145)})
    c = Cuerpo(cx, 762 - 513, 1198, 1.64 / 1118, 2, J)
    tronco, cabeza, brazo, pierna, falda = pesos(J, cx)
    # peineta, peinado con moño, cabeza y cuello
    c.torno([(82, 213, 304, -6, 22), (100, 216, 302, 0, 26), (132, 226, 290, 4, 30)], cabeza, lados=12)
    c.torno([(106, 240, 278, 20, 40), (116, 219, 300, 42, 72), (138, 205, 314, 56, 88), (165, 196, 321, 62, 92), (190, 195, 322, 64, 84), (212, 202, 316, 64, 66),
             (235, 213, 304, 62, 50), (256, 226, 291, 58, 40), (274, 246, 271, 46, 30)], cabeza, pasos=13, lados=20, nombre='cabeza')
    c.torno([(240, 230, 290, 26, 34), (285, 226, 294, 32, 40), (330, 205, 312, 56, 56)], cabeza, lados=12, tapas=(False, False))
    # cuerpo del vestido con la mantilla
    c.torno([(284, 208, 312, 30, 46), (300, 186, 332, 40, 58), (320, 160, 358, 52, 66), (345, 146, 371, 64, 74), (390, 146, 370, 80, 78), (440, 158, 357, 82, 74),
             (495, 170, 347, 68, 64), (530, 177, 341, 62, 62), (550, 174, 344, 66, 68)], tronco, pasos=13, lados=20)
    # falda con sus dos volantes
    c.torno([(535, 177, 341, 63, 64), (560, 158, 360, 80, 82), (600, 134, 384, 102, 106), (650, 113, 405, 122, 130), (705, 93, 423, 142, 150), (765, 67, 450, 168, 176),
             (795, 71, 446, 166, 174), (803, 80, 438, 160, 168), (880, 57, 459, 182, 188), (945, 31, 486, 206, 212), (985, 38, 480, 202, 208), (996, 46, 474, 196, 204),
             (1060, 30, 488, 210, 216), (1150, 19, 498, 218, 226)], falda(590, 1100, .72, 120, .55), lados=28, tapas=(True, False))
    for s, n in ((1, 'Right'), (-1, 'Left')):
        x = 204 if s > 0 else 2 * cx - 204
        c.torno([(1040, x - 26, x + 26, 26, 28), (1180, x - 24, x + 24, 26, 28)], pierna(n), lados=8, muestra=(204, 1182))
        c.pie(x, 31, 44, -44, 100, lambda q, n=n: {n + 'Foot': 1})
    c.brazo([(172, 322, 18, 34), (152, 345, 38, 46), (132, 385, 46, 50), (116, 425, 44, 47), (104, 458, 36, 40), (96, 490, 31, 36), (90, 506, 28, 32), (86, 514, 22, 23),
             (72, 552, 22, 22), (56, 600, 19, 19), (44, 636, 15, 15), (36, 662, 19, 14), (31, 692, 16, 12), (31, 728, 6, 7)], brazo)
    return c

def giro_entre(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    v, c = np.cross(a, b), a @ b
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c)
def parte_giro(R, f):
    """Una fracción del giro R"""
    ang = np.arccos(np.clip((np.trace(R) - 1) / 2, -1, 1))
    if ang < 1e-5:
        return R
    e = np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]]) / (2 * np.sin(ang))
    K = np.array([[0, -e[2], e[1]], [e[2], 0, -e[0]], [-e[1], e[0], 0]])
    return np.eye(3) + np.sin(ang * f) * K + (1 - np.cos(ang * f)) * K @ K

PADRE = {'Spine2': 'Hips', 'Head': 'Spine2', 'LeftArm': 'Spine2', 'RightArm': 'Spine2', 'LeftForeArm': 'LeftArm', 'RightForeArm': 'RightArm', 'LeftHand': 'LeftForeArm',
         'RightHand': 'RightForeArm', 'LeftUpLeg': 'Hips', 'RightUpLeg': 'Hips', 'LeftLeg': 'LeftUpLeg', 'RightLeg': 'RightUpLeg', 'LeftFoot': 'LeftLeg', 'RightFoot': 'RightLeg'}

def animar(c, paso, abrir):
    """Posiciones por cuadro (ejes de three.js). paso: qué tanto abre las piernas; abrir: cuánto separa los brazos (rad)"""
    # de la lámina a los ejes de Blender (x, -fondo, alto), en metros
    a_m = lambda q: np.array([(q[0] - c.cx) * c.m, -q[2] * c.m, (c.piso - q[1]) * c.m])
    P = np.array([a_m(q) for q in c.p])
    J = {k: a_m(v) for k, v in c.J.items()}
    W = np.array([[w.get(h, 0) for h in HUESOS] for w in c.w])
    ajuste = {h: np.eye(3) for h in HUESOS}
    for l in ('Left', 'Right'):
        for h, sig in (('Arm', 'ForeArm'), ('ForeArm', 'Hand')):
            mio, suyo = J[l + sig] - J[l + h], REPOSO[l + sig] - REPOSO[l + h]
            ajuste[l + h] = giro_entre(mio, suyo)
        ajuste[l + 'Hand'] = ajuste[l + 'ForeArm']
    escala = J['Hips'][2] / REPOSO['Hips'][2]
    salida, codos = [], []
    for f in range(len(GIROS)):
        D = {}
        for i, h in enumerate(HUESOS):
            R = GIROS[f][i] @ ajuste[h]
            if paso < 1 and ('Leg' in h or 'Foot' in h):
                R = parte_giro(R, paso)
            if 'Arm' in h or 'Hand' in h:
                a = abrir * (1 if h.startswith('Left') else -1)  # hacia afuera, para no atravesar la ropa
                R = np.array([[np.cos(-a), 0, np.sin(-a)], [0, 1, 0], [-np.sin(-a), 0, np.cos(-a)]]) @ R
            D[h] = R
        T = {'Hips': J['Hips'] + (CADERA[f] - REPOSO['Hips']) * escala * (1, 0, 1)}
        for h in HUESOS[1:]:
            T[h] = T[PADRE[h]] + D[PADRE[h]] @ (J[h] - J[PADRE[h]])
        Q = sum(W[:, i, None] * ((P - J[h]) @ D[h].T + T[h]) for i, h in enumerate(HUESOS))
        salida.append(Q)
        codos.append([T['LeftFoot'], T['RightFoot'], T['RightHand'] + D['RightHand'] @ (a_m((49, 690, 12)) - J['RightHand'])])
    Q = np.array(salida)
    codos = np.array(codos)
    pies = W[:, [HUESOS.index('LeftFoot'), HUESOS.index('RightFoot')]].sum(1) > .9
    baja = Q[:, pies, 2].min(1)
    Q[:, :, 2] -= baja[:, None]
    codos[:, :, 2] -= baja[:, None]
    # avance de un ciclo: lo que retrocede el pie apoyado
    n = CUADROS['walk']
    y, z = codos[:n, :2, 1], codos[:n, :2, 2]
    dy = np.roll(y, -1, 0) - y
    apoyo = np.argmin(z + np.roll(z, -1, 0), 1)
    return Q, codos, float(dy[np.arange(n), apoyo].sum())

def normales(Q, caras):
    N = np.zeros_like(Q)
    a, b, d = Q[caras[:, 0]], Q[caras[:, 1]], Q[caras[:, 2]]
    fn = np.cross(b - a, d - a)
    for k in range(3):
        np.add.at(N, caras[:, k], fn)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)

tipos, datos = {}, []
for nombre, c, paso, abrir in (('criollo', hombre(), 1, .10), ('criolla', mujer(), .72, .20)):
    # la nariz: el perfil de la cara sale de un tubo liso
    i0, i1 = c.zonas['cabeza']
    ny = 198 if nombre == 'criollo' else 225
    for i in range(i0, i1):
        q = c.p[i]
        if q[2] > 40 and abs(q[0] - c.cx) < 4:
            q[2] += 13 * np.exp(-((q[1] - ny) / 11) ** 2)
    Q, puntos, zancada = animar(c, paso, abrir)
    UV = [np.array(u) for u in c.uv]
    caras = [list(x) for x in c.caras]
    if nombre == 'criollo':  # el bastón: de la mano al piso, en cada cuadro
        n0, L = Q.shape[1], 6
        extra = []
        for m in puntos[:, 2]:
            pie = np.array([m[0] - .02, m[1] * .55 - .10, .015 + .10 * max(0., -m[1] - .12)])
            arriba = m + (m - pie) / np.linalg.norm(m - pie) * .05
            extra.append([e + np.array([np.cos(t), np.sin(t), 0]) * r for e, r in ((arriba, .014), (m, .011), (pie, .007)) for t in np.arange(L) * 2 * np.pi / L])
        Q = np.concatenate([Q, np.array(extra)], 1)
        UV += [np.array(u, float) for u in ((55, 690), (58, 760), (75, 1000)) for _ in range(L)]
        for i in range(2):
            for k in range(L):
                a, b = n0 + i * L + k, n0 + i * L + (k + 1) % L
                caras += [[a, a + L, b, True], [b, a + L, b + L, True]]
    F = np.array([x[:3] for x in caras])
    # que las caras miren hacia afuera (los aros se arman en los dos sentidos)
    N = np.array([normales(q, F) for q in Q])
    # cada vértice se parte en dos donde se juntan el frente y la espalda de la lámina
    unicos, idx = {}, []
    for a, b, d, frente in caras:
        idx += [unicos.setdefault((v, bool(frente)), len(unicos)) for v in (a, b, d)]
    V = np.array([k[0] for k in unicos])
    uv = []
    for v, frente in unicos:
        x, y = UV[v]
        px = x / E + c.vista * AN if frente else (c.ca - (x - c.cx)) / E + (c.vista + 1) * AN
        uv.append((px / (4 * AN), y / E / (2 * AL)))
    pos, nor = Q[:, V][:, :, [0, 2, 1]] * (1, 1, -1), N[:, V][:, :, [0, 2, 1]] * (1, 1, -1)
    # comprobación: casi todas las normales tienen que salir del eje del cuerpo
    fuera = float(((pos[0] * nor[0])[:, [0, 2]].sum(1) > 0).mean())
    if fuera < .5:
        nor, idx = -nor, [idx[i + j] for i in range(0, len(idx), 3) for j in (0, 2, 1)]
    camina = float(np.ptp(pos[:16], axis=0)[:, 2].max())
    assert camina > .4, f'{nombre}: las piernas no se mueven'
    k = c.vista
    tipos[nombre] = {'vertices': len(V), 'indices': len(idx), 'zancada': round(zancada, 3), 'claridad': [round(media(k, k + 2, i), 4) for i in range(3)]}
    print(nombre, tipos[nombre], 'caras', len(idx) // 3, 'alto', round(float(pos[..., 1].max()), 2), 'normales hacia afuera', round(fuera, 2), 'pie se mueve', round(camina, 2))
    uno = np.ones((*pos.shape[:2], 1))
    datos += [np.concatenate([pos, uno], -1).astype('<f2'), np.concatenate([nor, uno], -1).astype('<f2'), np.array(uv, '<f4'), np.zeros(len(V), '<f4'), np.array(idx, '<u4')]
cab = json.dumps({'cuadros': CUADROS, 'tipos': tipos}).encode()
cab += b' ' * (-(4 + len(cab)) % 4)
with open(salida, 'wb') as f:
    f.write(np.uint32(len(cab)).tobytes() + cab + b''.join(d.tobytes() for d in datos))
print('CRIOLLOS', salida, os.path.getsize(salida) // 1024, 'KB;', textura, os.path.getsize(textura) // 1024, 'KB')
