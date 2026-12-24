// Run from the repository root with node scripts/build-icons.mjs.
import { readFile, writeFile } from "node:fs/promises"
import sharp from "sharp"

const { base, left, right, sun, leaf, orb } = JSON.parse(await readFile("lib/mitra-symbol.json", "utf8"))
// Fondo con una luz suave desde arriba, para que no se vea plano junto a otras apps.
// `scale` es el tamaño del brote: en los iconos cuadrados lo recorta el sistema.
function svg({ scale = 1, radius = 0 } = {}) {
  const move = 32 - 32 * scale
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <radialGradient id="luz" cx=".5" cy=".12" r="1">
      <stop offset="0" stop-color="#22695A"/>
      <stop offset=".55" stop-color="${base}"/>
      <stop offset="1" stop-color="#0D302B"/>
    </radialGradient>
  </defs>
  <rect width="64" height="64" rx="${radius}" fill="url(#luz)"/>
  <g transform="translate(${move} ${(move + 1).toFixed(2)}) scale(${scale})">
    <path d="${orb}" fill="${sun}"/>
    <path d="${leaf}" fill="${left}"/>
    <path d="${leaf}" transform="translate(64 0) scale(-1 1)" fill="${right}"/>
  </g>
</svg>\n`
}
const png = (size, options) =>
  sharp(Buffer.from(svg(options)), { density: 576 }).resize(size).png().toBuffer()

const TILE = { radius: 15 } // esquinas propias: pestaña del navegador y escritorio
const IPHONE = { scale: 0.92 } // iOS redondea el cuadrado
const MASK = { scale: 0.8 } // Android puede recortarlo en círculo

await writeFile("app/icon.svg", svg(TILE))
for (const size of [192, 512]) await writeFile(`public/mitra/icon-${size}.png`, await png(size, TILE))
await writeFile("public/mitra/maskable-512.png", await png(512, MASK))
await writeFile("app/apple-icon.png", await png(180, IPHONE))

const sizes = [16, 32, 48]
const header = Buffer.alloc(6 + sizes.length * 16)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(sizes.length, 4)
const blocks = [header]
let offset = header.length
for (const [i, size] of sizes.entries()) {
  const block = await png(size, TILE)
  const pos = 6 + i * 16
  header.set([size, size, 0, 0, 1, 0, 32, 0], pos)
  header.writeUInt32LE(block.length, pos + 8)
  header.writeUInt32LE(offset, pos + 12)
  blocks.push(block)
  offset += block.length
}
await writeFile("app/favicon.ico", Buffer.concat(blocks))
