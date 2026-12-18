// Optimiza un modelo con esqueleto y animaciones (caballo, bueyes, gallina, vaca, pájaros) para la plaza, sin pasar
// por Blender: reimportar y exportar en Blender rompía algunos esqueletos (el caballo salía torcido). Usa gltf-transform,
// que edita el glb tal cual:
//  - deja solo las animaciones pedidas y las renombra a su parte final («Skeleton|Walk» → «Walk»),
//  - baja los triángulos de las mallas opacas con meshoptimizer (el pelo, crines y plumas con transparencia quedan),
//  - reduce las texturas,
//  - lo escala a una medida real (con la pose de reposo, ya con los huesos) y lo apoya en el piso, centrado, con un
//    nodo nuevo arriba de todo (las raíces originales no se tocan).
//
// Herramientas (una vez, fuera del proyecto para no cargar la imagen de Docker):
//   npm i --prefix ~/.cache/ruta-libertad-gltf @gltf-transform/cli@4
// Uso:
//   node scripts/optimizar-animado.mjs entrada.glb salida.glb CARAS TEXTURA MEDIDA [ANIMS] [forzar] [cuerpo]
//   MEDIDA: alto=2 o ancho=0.3 (metros; ancho es el lado horizontal más largo) · ANIMS: nombres separados por coma ('' = todas)
//   forzar: baja también las mallas con transparencia · cuerpo: mide solo la malla más grande
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'

const HERRAMIENTAS = process.env.GLTF_HERRAMIENTAS ?? path.join(os.homedir(), '.cache/ruta-libertad-gltf')
const req = createRequire(path.join(HERRAMIENTAS, '/'))
const { NodeIO } = await import(req.resolve('@gltf-transform/core'))
const { ALL_EXTENSIONS } = await import(req.resolve('@gltf-transform/extensions'))
const F = await import(req.resolve('@gltf-transform/functions'))
const { MeshoptSimplifier } = await import(req.resolve('meshoptimizer'))
const sharp = (await import(req.resolve('sharp'))).default

const [entrada, salida, carasTxt, texturaTxt, medida, animsTxt = '', ...banderas] = process.argv.slice(2)
const caras = Number(carasTxt)
const textura = Number(texturaTxt)
const [eje, valorTxt] = medida.split('=')
const valor = Number(valorTxt)
const pedidas = animsTxt ? animsTxt.split(',') : null
const forzar = banderas.includes('forzar')
const cuerpo = banderas.includes('cuerpo')

await MeshoptSimplifier.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
const doc = await io.read(entrada)
const raiz = doc.getRoot()
const escena = raiz.getDefaultScene() ?? raiz.listScenes()[0]

// 1. animaciones
if (pedidas) {
  for (const a of raiz.listAnimations()) {
    const corto = a.getName().split('|').pop().trim()
    if (pedidas.includes(corto)) a.setName(corto)
    else {
      // al borrar la animación quedan vivos sus muestreos: se borran también (sus datos los quita prune si ninguna
      // otra animación los usa)
      a.listSamplers().forEach((s) => s.dispose())
      a.listChannels().forEach((c) => c.dispose())
      a.dispose()
    }
  }
}

// 2. triángulos: cupo repartido entre las mallas opacas grandes
const tri = (p) => (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3
const conRecorte = (p) => (p.getMaterial()?.getAlphaMode() ?? 'OPAQUE') !== 'OPAQUE'
const prims = raiz.listMeshes().flatMap((m) => m.listPrimitives())
const antes = prims.reduce((s, p) => s + tri(p), 0)
const fijas = prims.filter((p) => ((conRecorte(p) || tri(p) < 1500) && !forzar) || p.listTargets().length)
const bajar = prims.filter((p) => !fijas.includes(p))
const resto = bajar.reduce((s, p) => s + tri(p), 0)
const cupo = Math.max(caras - fijas.reduce((s, p) => s + tri(p), 0), caras * 0.3)
if (resto > cupo) {
  await doc.transform(F.weld())
  for (const p of bajar) F.simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: cupo / resto, error: forzar ? 0.5 : 0.1 })
}
const despues = raiz.listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + tri(p), 0)

// 3. texturas: la app usa materiales mates (src/mate.js), así que sobran los mapas de relieve, brillo y oclusión; las
// de las mallas opacas van en JPEG y las que recortan (pelo, plumas) siguen en PNG
for (const e of raiz.listExtensionsUsed()) if (e.extensionName.startsWith('KHR_materials_')) e.dispose()
for (const m of raiz.listMaterials()) {
  m.setNormalTexture(null).setOcclusionTexture(null).setMetallicRoughnessTexture(null)
}
await doc.transform(F.prune())
raiz.listTextures().forEach((t, i) => t.setName(`t${i}`))
for (const m of raiz.listMaterials()) {
  const t = m.getBaseColorTexture()
  if (t && m.getAlphaMode() !== 'OPAQUE') t.setName(`alfa-${t.getName()}`)
}
await doc.transform(
  F.textureCompress({ encoder: sharp, resize: [textura, textura], targetFormat: 'jpeg', quality: 85, pattern: /^t/ }),
  F.textureCompress({ encoder: sharp, resize: [textura, textura], pattern: /^alfa/ }),
)

// 4. medida con la pose de reposo: cada vértice pasa por sus huesos (como lo dibuja three.js)
const mundo = new Map()
const matMundo = (n) => {
  if (!mundo.has(n)) {
    const padre = n.getParentNode()
    mundo.set(n, padre ? mul(matMundo(padre), n.getMatrix()) : n.getMatrix())
  }
  return mundo.get(n)
}
function mul(a, b) {
  const r = new Array(16).fill(0)
  for (let c = 0; c < 4; c++) for (let f = 0; f < 4; f++) for (let k = 0; k < 4; k++) r[c * 4 + f] += a[k * 4 + f] * b[c * 4 + k]
  return r
}
const aplicar = (m, v) => [0, 1, 2].map((i) => m[i] * v[0] + m[4 + i] * v[1] + m[8 + i] * v[2] + m[12 + i])
const nodos = raiz.listNodes().filter((n) => n.getMesh())
let medir = nodos
if (cuerpo) {
  const tam = (n) => n.getMesh().listPrimitives().reduce((s, p) => s + tri(p), 0)
  medir = [nodos.reduce((a, b) => (tam(b) > tam(a) ? b : a))]
} else {
  const sinPelo = nodos.filter((n) => n.getMesh().listPrimitives().some((p) => !conRecorte(p)))
  if (sinPelo.length) medir = sinPelo
}
const mn = [Infinity, Infinity, Infinity]
const mx = [-Infinity, -Infinity, -Infinity]
for (const n of medir) {
  const piel = n.getSkin()
  const huesos = piel?.listJoints().map((j, i) => {
    const ibm = piel.getInverseBindMatrices()
    return mul(matMundo(j), ibm ? ibm.getElement(i, []) : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
  })
  for (const p of n.getMesh().listPrimitives()) {
    const pos = p.getAttribute('POSITION')
    const J = p.getAttribute('JOINTS_0')
    const W = p.getAttribute('WEIGHTS_0')
    const paso = Math.max(1, Math.floor(pos.getCount() / 4000))
    for (let i = 0; i < pos.getCount(); i += paso) {
      const v = pos.getElement(i, [])
      let w = [0, 0, 0]
      if (huesos && J && W) {
        const j = J.getElement(i, [])
        const ws = W.getElement(i, [])
        for (let k = 0; k < 4; k++) {
          if (!ws[k]) continue
          const q = aplicar(huesos[j[k]], v)
          w = w.map((c, e) => c + q[e] * ws[k])
        }
      } else w = aplicar(matMundo(n), v)
      for (let e = 0; e < 3; e++) {
        mn[e] = Math.min(mn[e], w[e])
        mx[e] = Math.max(mx[e], w[e])
      }
    }
  }
}
const tam = mx.map((c, e) => c - mn[e])
const ref = eje === 'alto' ? tam[1] : Math.max(tam[0], tam[2])
const f = valor / ref
const nuevo = doc.createNode('modelo').setScale([f, f, f])
nuevo.setTranslation([-(mn[0] + mx[0]) / 2 * f, -mn[1] * f, -(mn[2] + mx[2]) / 2 * f])
for (const n of escena.listChildren()) {
  escena.removeChild(n)
  nuevo.addChild(n)
}
escena.addChild(nuevo)

await doc.transform(F.resample(), F.prune(), F.dedup())
await io.write(salida, doc)
console.log(
  'ANIMADO', path.basename(entrada), '· caras', Math.round(antes), '→', Math.round(despues),
  '· medida', tam.map((c) => +(c * f).toFixed(2)), '· anims', raiz.listAnimations().map((a) => a.getName()),
)
