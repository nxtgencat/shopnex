/**
 * Deterministic product images, drawn with no image library: a small rasteriser that writes a 32-bit RGBA PNG with a
 * transparent background.
 *
 * Why transparent: the storefront floats each product on the design's mesh stage (a coloured, textured surface). A cut-out
 * PNG sits on that stage with no visible rectangle and no seam, which is what makes a flat render read as a product shot.
 * The images are not photographs; they are clean renders in the design's palette, generated from the product's own accent
 * so the same product always gets the same image.
 *
 * The PNG encoder is deliberately boring: IHDR, IDAT (zlib-deflated scanlines with filter 0), IEND, CRC32. Node's `zlib`
 * does the only hard part.
 */
import { deflateSync } from 'node:zlib'

export interface ShapeSpec {
  /** Base colour `#rrggbb`. */
  accent: string
  /** 0–4: which silhouette the renderer draws. */
  shape: number
  /** Defaults to the catalogue's 4:5. */
  width?: number
  height?: number
}

const W = 900
const H = 1125

export function renderProductPng(spec: ShapeSpec): Buffer {
  const width = spec.width ?? W
  const height = spec.height ?? H
  const pixels = new Uint8Array(width * height * 4) // RGBA, fully transparent to start
  const accent = parseHex(spec.accent)

  const cx = width / 2
  const cy = height * 0.47
  const rx = width * 0.27
  const ry = height * 0.26

  // Contact shadow: an ellipse under the object, soft at its edge, semi-transparent.
  const shadowY = cy + ry * 1.02
  for (let y = Math.floor(shadowY - ry * 0.2); y < Math.min(height, shadowY + ry * 0.22); y += 1) {
    for (let x = Math.floor(cx - rx * 1.1); x < Math.min(width, cx + rx * 1.1); x += 1) {
      const nx = (x - cx) / (rx * 1.1)
      const ny = (y - shadowY) / (ry * 0.2)
      const inside = 1 - (nx * nx + ny * ny)
      if (inside <= 0) continue
      blendPixel(pixels, width, x, y, [43, 10, 18], inside * 0.26)
    }
  }

  // The object: the silhouette widens with the shape number so the catalogue is not twelve identical blobs.
  const body = silhouette(spec.shape)
  for (let y = Math.floor(cy - ry * 1.1); y < Math.min(height, cy + ry * 1.2); y += 1) {
    for (let x = Math.floor(cx - rx * 1.15); x < Math.min(width, cx + rx * 1.15); x += 1) {
      const nx = (x - cx) / (rx * body.width)
      const ny = (y - cy) / (ry * body.height)
      // A superellipse: rounder for a bowl, squarer for a figure.
      const r = Math.pow(Math.abs(nx), body.power) + Math.pow(Math.abs(ny), body.power)
      if (r > 1) continue
      // Light from the upper left.
      const lx = nx + 0.38
      const ly = ny + 0.45
      const lit = Math.max(0, 1 - Math.sqrt(lx * lx + ly * ly) * 0.9)
      let colour = mix(accent, [255, 255, 255], lit * 0.6)
      colour = mix(colour, [43, 10, 18], Math.max(0, r - 0.6) * 0.85)
      const glint = Math.max(0, 1 - Math.hypot(nx + 0.34, ny + 0.44) * 7)
      colour = mix(colour, [255, 247, 240], glint * 0.55)
      blendPixel(pixels, width, x, y, colour, 1)
    }
  }

  // A thin shelf ellipse, so the object is grounded rather than floating in void.
  for (let y = Math.round(shadowY) - 1; y <= Math.round(shadowY) + 1; y += 1) {
    for (let x = Math.floor(cx - rx * 0.55); x < Math.floor(cx + rx * 0.55); x += 1) {
      blendPixel(pixels, width, x, y, [43, 10, 18], 0.14)
    }
  }

  return encodePng(pixels, width, height)
}

function silhouette(shape: number): { width: number; height: number; power: number } {
  // 0 vase, 1 bowl/lamp, 2 kalash, 3 figure, 4 small round object
  switch (shape) {
    case 1:
      return { width: 1.15, height: 0.55, power: 2.4 }
    case 2:
      return { width: 0.95, height: 1.0, power: 2.2 }
    case 3:
      return { width: 0.8, height: 1.15, power: 2.8 }
    case 4:
      return { width: 0.85, height: 0.7, power: 2 }
    default:
      return { width: 0.9, height: 1.0, power: 2.3 }
  }
}

type Rgb = [number, number, number]

function hex(value: string): Rgb {
  return [
    Number.parseInt(value.slice(1, 3), 16),
    Number.parseInt(value.slice(3, 5), 16),
    Number.parseInt(value.slice(5, 7), 16),
  ]
}

function parseHex(value: string): Rgb {
  return /^#[0-9a-f]{6}$/i.test(value) ? hex(value) : hex('#a3203a')
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  const k = Math.max(0, Math.min(1, t))
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
}

function setPixel(pixels: Uint8Array, width: number, x: number, y: number, colour: Rgb, alpha = 255): void {
  const index = (y * width + x) * 4
  pixels[index] = Math.round(colour[0])
  pixels[index + 1] = Math.round(colour[1])
  pixels[index + 2] = Math.round(colour[2])
  pixels[index + 3] = alpha
}

/** Source-over blending onto an RGBA buffer. */
function blendPixel(pixels: Uint8Array, width: number, x: number, y: number, colour: Rgb, alpha: number): void {
  const index = (y * width + x) * 4
  const a = Math.max(0, Math.min(1, alpha))
  if (a <= 0) return
  const destA = (pixels[index + 3] ?? 0) / 255
  const outA = a + destA * (1 - a)
  if (outA <= 0) return
  for (let c = 0; c < 3; c += 1) {
    const src = colour[c] ?? 0
    const dest = pixels[index + c] ?? 0
    pixels[index + c] = Math.round((src * a + dest * destA * (1 - a)) / outA)
  }
  pixels[index + 3] = Math.round(outA * 255)
}

/** 32-bit RGBA PNG: signature, IHDR, IDAT (filter 0 per scanline), IEND. */
function encodePng(pixels: Uint8Array, width: number, height: number): Buffer {
  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0
    raw.set(pixels.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1)
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // colour type: truecolour with alpha
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body), 0)
  return Buffer.concat([length, body, crc])
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff
  for (const byte of buffer) crc = (CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8)) >>> 0
  return (crc ^ 0xffffffff) >>> 0
}
