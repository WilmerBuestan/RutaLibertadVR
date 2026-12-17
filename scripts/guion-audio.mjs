// Genera la lista de todo lo que dicen el guía y el relator, con el nombre de archivo de cada audio.
//   npm run guion-audio
// Salidas:
//   docs/GUION_AUDIO.md      tabla para grabar con tu voz (o revisar)
//   audio-fuente/guia.tsv    clave<TAB>texto, para generar con Piper (ver docs/RECURSOS.md)
//   audio-fuente/relator.tsv
//   audio-fuente/sucre.tsv
//   audio-fuente/mariana.tsv
//   audio-fuente/manuela.tsv
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { todasLasLocuciones } from '../src/data/locuciones.js'

// Si un archivo se comparte (campo audio, como las cartas de la galería), se graba una vez: vale la última
// versión de la lista (la de la casa de Sucre, no la de la galería)
const todas = todasLasLocuciones()
const ultima = new Map(todas.map((l) => [l.clave, l]))
const lista = todas.filter((l) => ultima.get(l.clave) === l)
const unicas = (voz) => lista.filter((l) => l.voz === voz)
const nombreVoz = { guia: 'Guía', relator: 'Relator', sucre: 'Sucre', mariana: 'Mariana', manuela: 'Manuela' }

let md = `# Guion de audio\n\nGenerado con \`npm run guion-audio\` desde \`src/data/sitios.js\`. No lo edites a mano.\n\n`
md += `Graba cada línea en **MP3** con el nombre de la columna Archivo y déjalo en \`public/audio/\`.\n`
md += `Lo que no esté grabado lo dice la voz sintética del navegador. Total: ${lista.length} líneas `
md += `(${lista.filter((l) => l.voz === 'guia').length} del guía, ${lista.filter((l) => l.voz === 'relator').length} del relator, ${lista.filter((l) => l.voz === 'sucre').length} de Sucre).\n`
let grupo = null
for (const l of lista) {
  if (l.grupo !== grupo) {
    grupo = l.grupo
    md += `\n## ${grupo}\n\n| Archivo | Voz | Texto |\n|---|---|---|\n`
  }
  md += `| \`${l.clave}.mp3\` | ${nombreVoz[l.voz]} | ${l.texto.replace(/\|/g, '/')} |\n`
}
writeFileSync('docs/GUION_AUDIO.md', md)

mkdirSync('audio-fuente', { recursive: true })
for (const voz of ['guia', 'relator', 'sucre', 'mariana', 'manuela']) {
  const tsv = unicas(voz).map((l) => `${l.clave}\t${l.texto}`).join('\n') + '\n'
  writeFileSync(`audio-fuente/${voz}.tsv`, tsv)
}
// Hoja para grabar la voz de Sucre (la hace Wilmer): una línea por archivo, sin repetir los que se comparten
const deSucre = unicas('sucre')
let hoja = `# Grabar la voz de Sucre\n\nGenerado con \`npm run guion-audio\` desde \`src/data/sitios.js\`. No lo edites a mano.\n\n`
hoja += `Son **${deSucre.length} archivos**. Graba cada texto en **MP3** con el nombre exacto que va en negrita y déjalos en \`public/audio/\`.\n`
hoja += `Si un archivo no está, la app usa la voz sintética, así que puedes grabar de a poco.\n`
hoja += `Si grabas en el celular (m4a) con otro nombre, \`python3 scripts/convertir-voces.py <carpeta>\` los convierte y los renombra.\n`
const grabados = deSucre.filter((l) => existsSync(`public/audio/${l.clave}.mp3`)).length
hoja += `Grabados: ${grabados} de ${deSucre.length}.\n\n`
hoja += `- Habla en primera persona y con calma: eres Sucre contando su casa a un visitante.\n`
hoja += `- Lo que va entre comillas « » es una carta: léela como quien lee un papel, un poco más pausado.\n`
hoja += `- Deja medio segundo de silencio al comienzo y al final. Una toma por archivo.\n`
hoja += `- Si cambias una palabra al grabar, avísame para que el subtítulo diga lo mismo.\n`
grupo = null
let n = 0
for (const l of deSucre) {
  if (l.grupo !== grupo) {
    grupo = l.grupo
    hoja += `\n## ${grupo}\n`
  }
  const listo = existsSync(`public/audio/${l.clave}.mp3`) ? ' ✓ grabado' : ''
  hoja += `\n${++n}. **\`${l.clave}.mp3\`**${listo}\n\n   > ${l.texto}\n`
}
writeFileSync('docs/GRABAR_SUCRE.md', hoja)

console.log(`${lista.length} líneas -> docs/GUION_AUDIO.md, docs/GRABAR_SUCRE.md (${deSucre.length} de Sucre) y audio-fuente/*.tsv`)
