// Lista de imágenes de las tarjetas de la Zona de test (src/components/ZonaTest.jsx).
//   npm run imagenes-test
// Escribe docs/IMAGENES_TEST.md: un archivo por opción, con lo que debe mostrar, y marca las que ya están
// en public/test/. Nombre: <sitio>-<pregunta>-<opción>.jpg, contando desde 1.
import { existsSync, writeFileSync } from 'node:fs'
import { SITIOS } from '../src/data/sitios.js'

const filas = []
for (const s of SITIOS)
  s.preguntas.forEach((q, qi) =>
    q.opciones.forEach((op, i) => filas.push({ s, q, qi, i, op, archivo: `${s.id}-${qi + 1}-${i + 1}.jpg` }))
  )
const hechas = filas.filter((f) => existsSync(`public/test/${f.archivo}`)).length

let md = `# Imágenes de la Zona de test\n\nGenerado con \`npm run imagenes-test\`. No lo edites a mano.\n\n`
md += `Cada opción de las preguntas se muestra como una tarjeta con imagen. Guarda cada imagen en \`public/test/\` con el `
md += `nombre de la columna Archivo. Formato: JPG horizontal 4:3 (por ejemplo 800 × 600), menos de 200 KB. `
md += `Sin imagen, la tarjeta muestra la letra (A, B, C). No hace falta reconstruir: basta con recargar la página.\n\n`
md += `Si las imágenes vienen con otro nombre o tamaño (\`casa sucre 1 2.jpeg\`, verticales…), déjalas en \`public/test/\` y corre `
md += `\`python3 scripts/preparar-test.py\`: las renombra, las recorta a 4:3 (800 × 600) y guarda los originales en \`recursos-fuente/test/\`.\n\n`
md += `Ojo: la imagen no debe delatar la respuesta (por ejemplo, nada de texto con el nombre de la batalla en la opción correcta).\n\n`
md += `Listas: ${hechas} de ${filas.length}.\n`
let previa = null
for (const f of filas) {
  if (f.s !== previa) {
    previa = f.s
    md += `\n## ${f.s.nombre}\n`
  }
  if (f.i === 0) md += `\n**Pregunta ${f.qi + 1}:** ${f.q.texto}\n\n| Archivo | Opción | Lista |\n|---|---|---|\n`
  md += `| \`${f.archivo}\` | ${f.op}${f.i === f.q.correcta ? ' (correcta)' : ''} | ${existsSync(`public/test/${f.archivo}`) ? '✓' : ''} |\n`
}
writeFileSync('docs/IMAGENES_TEST.md', md)
console.log(`docs/IMAGENES_TEST.md: ${filas.length} imágenes, ${hechas} listas`)
