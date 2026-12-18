# Carreta de dos ruedas tirada por un caballo, con su carretero (de relleno hasta que Wilmer pase modelos).
# Piezas con nombre para que la app las mueva (Carretas.jsx): 'rueda-izq' y 'rueda-der' giran en su eje;
# 'pata-1'..'pata-4' se balancean desde la cadera; 'caballo' es el resto del caballo de relleno (con
# 'pata-*' se esconde si hay caballo animado); 'cuerpo' es la carreta y el carretero. Mira hacia +z (adelante).
#
#   blender -b --factory-startup -P scripts/carreta.py -- public/modelos/carreta.glb
import bpy, bmesh, math, sys
from mathutils import Vector

salida = sys.argv[sys.argv.index('--') + 1]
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
cuerpo = Pieza('cuerpo')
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
    cuerpo.bola((x, R + 0.55 + (i % 2) * 0.12, z), (0.3, 0.22, 0.38), 'carga')
# carretero sentado adelante, con poncho y sombrero
cuerpo.caja((0, R + 0.55, 0.75), (0.4, 0.12, 0.4), 'madera')
cuerpo.bola((0, R + 1.0, 0.75), (0.3, 0.38, 0.22), 'poncho')
cuerpo.bola((0, R + 1.5, 0.78), (0.12, 0.14, 0.12), 'piel')
cuerpo.cilindro_y((0, R + 1.62, 0.78), 0.22, 0.03, 'sombrero')  # ala
cuerpo.bola((0, R + 1.68, 0.78), (0.11, 0.1, 0.11), 'sombrero')
for sx in (-1, 1):
    cuerpo.caja((sx * 0.13, R + 0.55, 1.05), (0.13, 0.13, 0.5), 'pantalon')
    cuerpo.caja((sx * 0.13, R + 0.3, 1.3), (0.12, 0.5, 0.12), 'pantalon')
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
# ruedas con rayos, pivote en el eje
for nombre, x in (('rueda-izq', -0.82), ('rueda-der', 0.82)):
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
