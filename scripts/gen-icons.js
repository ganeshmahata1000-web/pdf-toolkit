// Generates placeholder PNG icons (indigo rounded square + "PDF" text) without deps.
// Uses a minimal PNG encoder: raw RGBA rows -> zlib via node:zlib -> PNG chunks.
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pub = join(root, 'public')
mkdirSync(pub, { recursive: true })

function crc32(buf) {
  let c, table = crc32.table
  if (!table) {
    table = crc32.table = new Int32Array(256)
    for (let n = 0; n < 256; n++) {
      c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      table[n] = c
    }
  }
  c = ~0
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return ~c >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

function png(width, height, rgba) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0 // filter none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// Very small 5x7 bitmap font for the letters we need.
const FONT = {
  P: ['1111', '1001', '1001', '1111', '1000', '1000', '1000'],
  D: ['1111', '1001', '1001', '1001', '1001', '1001', '1111'],
  F: ['1111', '1000', '1000', '1111', '1000', '1000', '1000'],
}

function drawIcon(size, maskable) {
  const rgba = Buffer.alloc(size * size * 4)
  const bg = [79, 70, 229] // indigo-600
  const fg = [255, 255, 255]
  const set = (x, y, [r, g, b]) => {
    const i = (y * size + x) * 4
    rgba[i] = r; rgba[i + 1] = g; rgba[i + 2] = b; rgba[i + 3] = 255
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) set(x, y, bg)

  // Text: "PDF" scaled to icon, centered.
  const glyphW = 5, glyphGap = 1
  const textW = 3 * glyphW + 2 * glyphGap
  const scale = Math.max(1, Math.floor(size / (textW + 4)))
  const totalW = textW * scale
  const totalH = 7 * scale
  const ox = Math.floor((size - totalW) / 2)
  const oy = Math.floor((size - totalH) / 2) + (maskable ? 0 : 0)
  for (const [idx, letter] of ['P', 'D', 'F'].entries()) {
    const rows = FONT[letter]
    for (let ry = 0; ry < rows.length; ry++)
      for (let rx = 0; rx < rows[ry].length; rx++)
        if (rows[ry][rx] === '1')
          for (let sy = 0; sy < scale; sy++)
            for (let sx = 0; sx < scale; sx++) {
              const px = ox + idx * (glyphW + glyphGap) * scale + rx * scale + sx
              const py = oy + ry * scale + sy
              if (px >= 0 && px < size && py >= 0 && py < size) set(px, py, fg)
            }
  }

  // Maskable safe zone: keep content within 80% circle; for plain icons round corners.
  if (maskable) {
    const c = size / 2
    const rOuter = size / 2
    const rInner = rOuter * 0.82
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const d = Math.hypot(x + 0.5 - c, y + 0.5 - c)
        const i = (y * size + x) * 4
        if (d > rOuter) rgba[i + 3] = 0
        else if (d > rInner && rgba[i] === fg[0]) {
          rgba[i] = bg[0]; rgba[i + 1] = bg[1]; rgba[i + 2] = bg[2]
        }
      }
  } else {
    const r = size * 0.18
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const dx = Math.min(x, size - 1 - x)
        const dy = Math.min(y, size - 1 - y)
        if (dx < r && dy < r && Math.hypot(r - dx, r - dy) > r) {
          const i = (y * size + x) * 4
          rgba[i + 3] = 0
        }
      }
  }
  return png(size, size, rgba)
}

for (const [name, size, maskable] of [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-512-maskable.png', 512, true],
]) {
  writeFileSync(join(pub, name), drawIcon(size, maskable))
  console.log('wrote', name)
}
