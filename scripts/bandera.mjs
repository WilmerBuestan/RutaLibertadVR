// Bandera del Ecuador que flamea sobre Carondelet: de «Ecuador Anim» (Javier Guijarro, CC BY) se toma solo la tela.
// El original trae 269 formas (una por cuadro): se deja una de cada PASO y se mezcla entre ellas, que se ve igual.
// Sale con 1 m de alto y el lado del asta en x = 0, para ponerla del tamaño que haga falta (Bandera.jsx).
//
//   node scripts/bandera.mjs "recursos-fuente/modelos/plaza grande/ecuador_anim.glb" public/modelos/bandera.glb
// (usa las herramientas de scripts/optimizar-animado.mjs)
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'

const req = createRequire(path.join(process.env.GLTF_HERRAMIENTAS ?? path.join(os.homedir(), '.cache/ruta-libertad-gltf'), '/'))
const { NodeIO, Document } = await import(req.resolve('@gltf-transform/core'))
const { ALL_EXTENSIONS } = await import(req.resolve('@gltf-transform/extensions'))
const sharp = (await import(req.resolve('sharp'))).default
const PASO = 6

const [entrada, salida] = process.argv.slice(2)
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
const raiz = (await io.read(entrada)).getRoot()
const nodo = raiz.listNodes().find((n) => n.getMesh()?.listPrimitives()[0].listTargets().length)
const prim = nodo.getMesh().listPrimitives()[0]
const m = nodo.getWorldMatrix()
const pos = prim.getAttribute('POSITION')
const n = pos.getCount()
const base = pos.getArray()
const girar = (x, y, z, w) => [0, 1, 2].map((i) => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i] * w)

// cada cuadro en el mundo del modelo (y arriba)
const formas = prim.listTargets().filter((_, i) => i % PASO === 0)
const cuadros = formas.map((t) => {
  const d = t.getAttribute('POSITION').getArray()
  const r = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) r.set(girar(...[0, 1, 2].map((k) => base[i * 3 + k] + d[i * 3 + k]), 1), i * 3)
  return r
})
const caja = [0, 1, 2].map((k) => {
  let a = Infinity
  let b = -Infinity
  for (let i = k; i < n * 3; i += 3) (a = Math.min(a, cuadros[0][i])), (b = Math.max(b, cuadros[0][i]))
  return [a, b]
})
// alto de la tela: el del borde pegado al asta
const borde = [...Array(n).keys()].filter((i) => cuadros[0][i * 3] < caja[0][0] + 0.02 * (caja[0][1] - caja[0][0]))
const ys = borde.map((i) => cuadros[0][i * 3 + 1])
const arriba = Math.max(...ys)
const f = 1 / (arriba - Math.min(...ys))
const zAsta = borde.reduce((s, i) => s + cuadros[0][i * 3 + 2], 0) / borde.length
for (const c of cuadros)
  for (let i = 0; i < n; i++) {
    c[i * 3] = (c[i * 3] - caja[0][0]) * f
    c[i * 3 + 1] = (c[i * 3 + 1] - arriba) * f
    c[i * 3 + 2] = (c[i * 3 + 2] - zAsta) * f
  }

const doc = new Document()
const buf = doc.createBuffer()
const acc = (tipo, arr) => doc.createAccessor().setType(tipo).setArray(arr).setBuffer(buf)
const tex = doc
  .createTexture('bandera')
  .setMimeType('image/webp')
  .setImage(await sharp(prim.getMaterial().getBaseColorTexture().getImage()).resize(1024, 1024, { fit: 'inside' }).webp({ quality: 88 }).toBuffer())
const mat = doc.createMaterial('bandera').setBaseColorTexture(tex).setDoubleSided(true)
const p = doc
  .createPrimitive()
  .setMaterial(mat)
  .setIndices(acc('SCALAR', prim.getIndices().getArray().slice()))
  .setAttribute('POSITION', acc('VEC3', cuadros[0]))
  .setAttribute('TEXCOORD_0', acc('VEC2', prim.getAttribute('TEXCOORD_0').getArray().slice()))
cuadros.slice(1).forEach((c) => p.addTarget(doc.createPrimitiveTarget().setAttribute('POSITION', acc('VEC3', c.map((v, i) => v - cuadros[0][i])))))
const K = cuadros.length - 1
const malla = doc.createMesh('bandera').addPrimitive(p).setWeights(Array(K).fill(0))
const nuevo = doc.createNode('bandera').setMesh(malla)
doc.createScene().addChild(nuevo)
// la última forma vuelve a la primera
const dur = ((K + 1) * PASO) / 30
const tiempos = Float32Array.from({ length: K + 2 }, (_, i) => (i * dur) / (K + 1))
const pesos = new Float32Array((K + 2) * K)
for (let i = 1; i <= K; i++) pesos[i * K + i - 1] = 1
const s = doc.createAnimationSampler().setInput(acc('SCALAR', tiempos)).setOutput(acc('SCALAR', pesos))
const canal = doc.createAnimationChannel().setTargetNode(nuevo).setTargetPath('weights').setSampler(s)
doc.createAnimation('flamea').addSampler(s).addChannel(canal)
doc.createExtension((await import(req.resolve('@gltf-transform/extensions'))).EXTTextureWebP).setRequired(true)
await io.write(salida, doc)
const salto = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])))
console.log('BANDERA vértices', n, 'formas', K, 'largo', ((caja[0][1] - caja[0][0]) * f).toFixed(2), 'salto normal', salto(cuadros[3], cuadros[4]).toFixed(2), 'al cerrar', salto(cuadros[K], cuadros[0]).toFixed(2))
