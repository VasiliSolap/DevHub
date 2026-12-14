// Generates PWA icons (PNG) with pure Node (zlib only) — no binary assets in repo.
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons')
mkdirSync(outDir, { recursive: true })

// CRC32
const crcTable = []
for (let n = 0; n < 256; n++) {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  crcTable[n] = c >>> 0
}
function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}
function encodePNG(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 6 // 8-bit, RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function drawIcon(size, maskable) {
  const px = Buffer.alloc(size * size * 4)
  const BG = [13, 17, 23], BLUE = [47, 129, 247], WHITE = [230, 237, 243]
  const scale = maskable ? 0.72 : 1
  const off = (1 - scale) / 2
  const radius = maskable ? 0 : size * 0.18
  const set = (x, y, [r, g, b], a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    const i = (y * size + x) * 4
    px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = a
  }
  // background with rounded corners (non-maskable)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (radius > 0) {
      const cx = Math.max(radius - x, x - (size - 1 - radius), 0)
      const cy = Math.max(radius - y, y - (size - 1 - radius), 0)
      if (cx * cx + cy * cy > radius * radius && (x < radius || x > size - 1 - radius) && (y < radius || y > size - 1 - radius)) continue
      if (Math.hypot(cx, cy) > radius) continue
    }
    set(x, y, BG)
  }
  const N = (v) => (off + v * scale) * size
  const brush = Math.max(2, Math.round(size * 0.05 * scale))
  const line = (x1, y1, x2, y2, color) => {
    const steps = Math.ceil(Math.hypot(N(x2) - N(x1), N(y2) - N(y1))) * 2
    for (let s = 0; s <= steps; s++) {
      const cx = N(x1 + (x2 - x1) * (s / steps)), cy = N(y1 + (y2 - y1) * (s / steps))
      for (let dy = -brush; dy <= brush; dy++) for (let dx = -brush; dx <= brush; dx++)
        if (dx * dx + dy * dy <= brush * brush) set(Math.round(cx + dx), Math.round(cy + dy), color)
    }
  }
  // </> in blue, slash in white
  line(0.36, 0.31, 0.19, 0.50, BLUE); line(0.19, 0.50, 0.36, 0.69, BLUE)
  line(0.64, 0.31, 0.81, 0.50, BLUE); line(0.81, 0.50, 0.64, 0.69, BLUE)
  line(0.57, 0.27, 0.43, 0.73, WHITE)
  return encodePNG(size, px)
}

for (const [file, size, maskable] of [
  ['icon-180.png', 180, false],
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-maskable-512.png', 512, true],
]) {
  writeFileSync(join(outDir, file), drawIcon(size, maskable))
  console.log('generated', file)
}
