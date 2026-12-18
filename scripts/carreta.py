# Carreta de dos ruedas tirada por un caballo, con su carretero (de relleno hasta que Wilmer pase modelos).
# Piezas con nombre para que la app las mueva (Carretas.jsx): 'rueda-izq' y 'rueda-der' giran en su eje;
# 'pata-1'..'pata-4' se balancean desde la cadera; 'caballo' es el resto del caballo de relleno (con
# 'pata-*' se esconde si hay caballo animado); 'cuerpo' es la carreta y el carretero. Mira hacia +z (adelante).
#
#   blender -b --factory-startup -P scripts/carreta.py -- public/modelos/carreta.glb [modelo.glb]
# Con modelo.glb (la «Wooden cart» de amanmelle, recursos-fuente/modelos/plaza grande/wooden_cart.glb) la caja y las
# ruedas son las del modelo: se separan las caras de cada rueda (las que están en los extremos del eje) para que giren,
# y se escala para que la rueda mida R. El carretero, los costales y el caballo de relleno se agregan igual.
import bpy, bmesh, math, sys
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
salida = args[0]
modelo = args[1] if len(args) > 1 else None
bpy.ops.wm.read_factory_settings(use_empty=True)

COLORES = {
    'madera': (0.36, 0.22, 0.12), 'madera-clara': (0.55, 0.38, 0.22), 'hierro': (0.08, 0.08, 0.08),
    'caballo': (0.33, 0.2, 0.11), 'crin': (0.08, 0.06, 0.05), 'poncho': (0.55, 0.12, 0.1), 'piel': (0.62, 0.43, 0.3),
    'sombrero': (0.1, 0.08, 0.07), 'pantalon': (0.25, 0.22, 0.18), 'carga': (0.7, 0.6, 0.38),
}
mats = {}
for n, c in COLORES.items():
    m = bpy.data.materials.new(n)
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.85
    mats[n] = m


class Pieza:
    """Malla con nombre y pivote; las formas se agregan en coordenadas de la app (x derecha, y arriba, z adelante)"""

    def __init__(self, nombre, pivote=(0, 0, 0)):
        self.nombre, self.pivote = nombre, Vector(pivote)
        self.bm = bmesh.new()
        self.mats = []

    def _mat(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def _poner(self, geom, mat, mover):
        i = self._mat(mat)
        for v in geom['verts']:
            v.co = mover(v.co)
        for f in {f for v in geom['verts'] for f in v.link_faces}:
            f.material_index = i

    def caja(self, c, t, mat):
        g = bmesh.ops.create_cube(self.bm, size=1)
        self._poner(g, mat, lambda co: self._a_blender(Vector((co.x * t[0] + c[0], co.y * t[1] + c[1], co.z * t[2] + c[2]))))

    def bola(self, c, r, mat):
        g = bmesh.ops.create_icosphere(self.bm, subdivisions=2, radius=1)
        self._poner(g, mat, lambda co: self._a_blender(Vector((co.x * r[0] + c[0], co.y * r[1] + c[1], co.z * r[2] + c[2]))))

    def cilindro_x(self, c, r, largo, mat, lados=16):
        """Cilindro con el eje a lo largo de x (ruedas, ejes)"""
        g = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=lados, radius1=r, radius2=r, depth=largo)
        # el cono de Blender va a lo largo de z: z -> x
        self._poner(g, mat, lambda co: self._a_blender(Vector((co.z + c[0], co.y + c[1], co.x + c[2]))))

    def cilindro_y(self, c, r, alto, mat, lados=12):
        """Cilindro vertical (el ala del sombrero)"""
        g = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=lados, radius1=r, radius2=r, depth=alto)
        self._poner(g, mat, lambda co: self._a_blender(Vector((co.x + c[0], co.z + c[1], co.y + c[2]))))

    def _a_blender(self, p):
        # app (x, y, z) -> Blender (x, -z, y), relativo al pivote
        q = p - self.pivote
        return Vector((q.x, -q.z, q.y))

    def crear(self):
        me = bpy.data.meshes.new(self.nombre)
        self.bm.to_mesh(me)
        for m in self.mats:
            me.materials.append(mats[m])
        ob = bpy.data.objects.new(self.nombre, me)
        ob.location = Vector((self.pivote.x, -self.pivote.z, self.pivote.y))
        bpy.context.scene.collection.objects.link(ob)
        return ob


R = 0.65  # radio de las ruedas
BAJA = 0.0  # cuánto más abajo va la carga y el carretero (la caja del modelo es más baja que la de relleno)


def carreta_modelo(ruta):
    """Importa el modelo, lo deja con el eje a la altura R y mirando a +z de la app, y separa las ruedas"""
    global BAJA
    antes = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=ruta)
    nuevos = [o for o in bpy.data.objects if o not in antes]
    mallas = [o for o in nuevos if o.type == 'MESH' and o.material_slots]
    bpy.ops.object.select_all(action='DESELECT')
    for o in mallas:
        o.select_set(True)
    bpy.context.view_layer.objects.active = mallas[0]
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')  # antes de borrar los nodos de arriba (traen el giro)
    for o in nuevos:
        if o not in mallas:
            bpy.data.objects.remove(o)
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    me = ob.data
    # el eje va a lo largo de x en Blender; las ruedas son lo que queda en sus dos extremos
    xs = [v.co.x for v in me.vertices]
    cx, ancho = (min(xs) + max(xs)) / 2, max(xs) - min(xs)
    ext = [v.co for v in me.vertices if abs(v.co.x - cx) > ancho * 0.44]
    ey = (min(v.y for v in ext) + max(v.y for v in ext)) / 2
    ez = (min(v.z for v in ext) + max(v.z for v in ext)) / 2
    f = R / ((max(v.z for v in ext) - min(v.z for v in ext)) / 2)
    ys = [v.co.y for v in me.vertices]
    giro = -1 if abs(max(ys) - ey) > abs(min(ys) - ey) else 1  # las varas tienen que quedar hacia -y (adelante)
    for v in me.vertices:
        q = (v.co - Vector((cx, ey, ez))) * f
        v.co = Vector((q.x * giro, q.y * giro, q.z + R))
    me.update()
    lado = ancho * f * 0.42

    def es_rueda(c, signo):
        return c.x * signo > lado and math.hypot(c.y, c.z - R) < R * 1.05

    for nombre, signo in (('rueda-izq', -1), ('rueda-der', 1)):
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.delete(bm, geom=[c for c in bm.faces if not es_rueda(c.calc_center_median(), signo)], context='FACES')
        xc = sum(v.co.x for v in bm.verts) / len(bm.verts)
        for v in bm.verts:
            v.co -= Vector((xc, 0, R))
        m2 = bpy.data.meshes.new(nombre)
        bm.to_mesh(m2)
        bm.free()
        for mat in me.materials:
            m2.materials.append(mat)
        o = bpy.data.objects.new(nombre, m2)
        o.location = Vector((xc, 0, R))
        bpy.context.scene.collection.objects.link(o)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.delete(bm, geom=[c for c in bm.faces if es_rueda(c.calc_center_median(), 1) or es_rueda(c.calc_center_median(), -1)], context='FACES')
    bm.to_mesh(me)
    bm.free()
    ob.name = 'carreta'
    # la caja: lo más alto de las caras horizontales del medio
    alto = max((p.center.z for p in me.polygons if abs(p.normal.z) > 0.9 and abs(p.center.x) < 0.4 and abs(p.center.y) < 1.0),
               default=R + 0.29)
    BAJA = (R + 0.29) - alto
    print('modelo de carreta: escala', round(f, 2), '· caja a', round(alto, 2), 'm', '· media vuelta' if giro < 0 else '')


cuerpo = Pieza('cuerpo')
if modelo:
    carreta_modelo(modelo)
else:
    # caja de la carreta (el eje de las ruedas en z = 0)
    cuerpo.caja((0, R + 0.25, -0.2), (1.4, 0.08, 2.3), 'madera')
    for sx in (-1, 1):
        cuerpo.caja((sx * 0.68, R + 0.5, -0.2), (0.05, 0.45, 2.3), 'madera-clara')
    cuerpo.caja((0, R + 0.5, -1.33), (1.4, 0.45, 0.05), 'madera-clara')
    cuerpo.cilindro_x((0, R, 0), 0.05, 1.7, 'hierro', 8)
    # varas hacia el caballo
    for sx in (-1, 1):
        cuerpo.caja((sx * 0.45, R + 0.15, 1.75), (0.07, 0.07, 2.4), 'madera')

# carga: costales
for i, (x, z) in enumerate([(-0.3, -0.7), (0.3, -0.6), (0, -0.05), (-0.25, 0.4), (0.3, 0.45)]):
    cuerpo.bola((x, R - BAJA + 0.55 + (i % 2) * 0.12, z), (0.3, 0.22, 0.38), 'carga')
# carretero sentado adelante, con poncho y sombrero
cuerpo.caja((0, R - BAJA + 0.55, 0.75), (0.4, 0.12, 0.4), 'madera')
cuerpo.bola((0, R - BAJA + 1.0, 0.75), (0.3, 0.38, 0.22), 'poncho')
cuerpo.bola((0, R - BAJA + 1.5, 0.78), (0.12, 0.14, 0.12), 'piel')
cuerpo.cilindro_y((0, R - BAJA + 1.62, 0.78), 0.22, 0.03, 'sombrero')  # ala
cuerpo.bola((0, R - BAJA + 1.68, 0.78), (0.11, 0.1, 0.11), 'sombrero')
for sx in (-1, 1):
    cuerpo.caja((sx * 0.13, R - BAJA + 0.55, 1.05), (0.13, 0.13, 0.5), 'pantalon')
    cuerpo.caja((sx * 0.13, R - BAJA + 0.3, 1.3), (0.12, 0.5, 0.12), 'pantalon')
cuerpo.crear()
# caballo de relleno (la app lo esconde cuando carga el caballo animado, public/modelos/caballo.glb)
CZ = 3.2  # centro del caballo
cuerpo = Pieza('caballo')
cuerpo.bola((0, 1.35, CZ), (0.38, 0.42, 0.95), 'caballo')
cuerpo.bola((0, 1.75, CZ + 0.95), (0.18, 0.42, 0.2), 'caballo')
cuerpo.bola((0, 2.0, CZ + 1.3), (0.14, 0.16, 0.35), 'caballo')
cuerpo.caja((0, 1.95, CZ + 0.85), (0.06, 0.4, 0.35), 'crin')
cuerpo.bola((0, 1.1, CZ - 1.05), (0.08, 0.4, 0.1), 'crin')
for sx in (-1, 1):
    cuerpo.bola((sx * 0.08, 2.18, CZ + 1.12), (0.04, 0.09, 0.04), 'caballo')  # orejas
cuerpo.crear()
# patas con pivote en la cadera / el hombro
for i, (x, z) in enumerate([(-0.2, CZ + 0.65), (0.2, CZ + 0.65), (-0.2, CZ - 0.65), (0.2, CZ - 0.65)]):
    pata = Pieza(f'pata-{i + 1}', (x, 1.2, z))
    pata.caja((x, 0.62, z), (0.14, 1.15, 0.16), 'caballo')
    pata.caja((x, 0.06, z + 0.02), (0.16, 0.12, 0.2), 'crin')
    pata.crear()
# ruedas con rayos, pivote en el eje (solo sin modelo)
for nombre, x in (() if modelo else (('rueda-izq', -0.82), ('rueda-der', 0.82))):
    rueda = Pieza(nombre, (x, R, 0))
    rueda.cilindro_x((x, R, 0), R, 0.08, 'hierro', 20)
    rueda.cilindro_x((x, R, 0), R - 0.07, 0.1, 'madera', 20)
    rueda.cilindro_x((x, R, 0), 0.12, 0.2, 'madera-clara', 10)
    for k in range(8):
        a = math.pi * k / 8
        rueda.caja((x, R, 0), (0.05, 0.05, 2 * (R - 0.05)), 'madera-clara')
        # gira el rayo recién hecho alrededor del eje x
        ult = rueda.bm.verts[-8:]
        c = rueda._a_blender(Vector((x, R, 0)))
        for v in ult:
            d = v.co - c
            v.co = c + Vector((d.x, d.y * math.cos(a) - d.z * math.sin(a), d.y * math.sin(a) + d.z * math.cos(a)))
    rueda.crear()
bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB')
print('carreta →', salida)
