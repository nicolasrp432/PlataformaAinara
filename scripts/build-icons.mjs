// Run from the repository root with node scripts/build-icons.mjs.
import { readFile, writeFile } from "node:fs/promises"
import sharp from "sharp"

const { base, left, right, sun, leaf, orb } = JSON.parse(await readFile("lib/mitra-symbol.json", "utf8"))
function svg(square = false) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="${square ? 0 : 15}" fill="${base}"/>
  <g transform="${square ? "translate(6 6) scale(.8125)" : "translate(0 1)"}">
    <path d="${orb}" fill="${sun}"/>
    <path d="${leaf}" fill="${left}"/>
    <path d="${leaf}" transform="translate(64 0) scale(-1 1)" fill="${right}"/>
  </g>
</svg>\n`
}
function png(size, square = false) {
  return sharp(Buffer.from(svg(square)), { density: 576 })
    .resize(size)
    .png()
    .toBuffer()
}
await writeFile("app/icon.svg", svg())
for (const size of [192, 512]) await writeFile(`public/mitra/icon-${size}.png`, await png(size))
await writeFile("public/mitra/maskable-512.png", await png(512, true))
await writeFile("app/apple-icon.png", await png(180, true))

const sizes = [16, 32, 48]
const header = Buffer.alloc(6 + sizes.length * 16)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(sizes.length, 4)
const blocks = [header]
let offset = header.length
for (const [i, size] of sizes.entries()) {
  const block = await png(size)
  const pos = 6 + i * 16
  header.set([size, size, 0, 0, 1, 0, 32, 0], pos)
  header.writeUInt32LE(block.length, pos + 8)
  header.writeUInt32LE(offset, pos + 12)
  blocks.push(block)
  offset += block.length
}
await writeFile("public/favicon.ico", Buffer.concat(blocks))
