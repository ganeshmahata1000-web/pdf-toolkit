// Shared image helpers: load files into ImageBitmap/HTMLImageElement, draw to
// canvas at target size/format, rotate, and encode via canvas.toBlob.

export function formatBytes(bytes) {
  if (bytes == null) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export async function loadImage(file) {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.decoding = 'async'
    await new Promise((resolve, reject) => {
      img.onload = resolve
      img.onerror = () => reject(new Error('This image format could not be decoded.'))
      img.src = url
    })
    return img
  } finally {
    // Keep the URL alive only as long as the image needs it; images decoded
    // from blob URLs render fine after revoke.
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }
}

// Draws an image (with optional 90°-step rotation) to a fresh canvas.
// rotation: 0 | 90 | 180 | 270 (degrees, clockwise)
export function drawToCanvas(img, rotation = 0, maxW = Infinity, maxH = Infinity) {
  const rot = ((rotation % 360) + 360) % 360
  const swap = rot === 90 || rot === 270
  const srcW = img.naturalWidth || img.width
  const srcH = img.naturalHeight || img.height
  let outW = swap ? srcH : srcW
  let outH = swap ? srcW : srcH
  const scale = Math.min(1, maxW / outW, maxH / outH)
  outW = Math.max(1, Math.round(outW * scale))
  outH = Math.max(1, Math.round(outH * scale))

  const canvas = document.createElement('canvas')
  canvas.width = outW
  canvas.height = outH
  const ctx = canvas.getContext('2d')
  ctx.save()
  ctx.translate(outW / 2, outH / 2)
  ctx.rotate((rot * Math.PI) / 180)
  const drawW = swap ? outH : outW
  const drawH = swap ? outW : outH
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH)
  ctx.restore()
  return canvas
}

export function canvasToBlob(canvas, type = 'image/jpeg', quality = 0.85) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not encode image.'))),
      type,
      quality,
    )
  })
}

export function freeCanvas(canvas) {
  canvas.width = 0
  canvas.height = 0
}

// Browsers can't natively decode HEIC (except Safari). Detect and warn.
export function isHeic(file) {
  return /heic|heif/i.test(file.type) || /\.heic$|\.heif$/i.test(file.name)
}
