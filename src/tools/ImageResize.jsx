import { useRef, useState } from 'react'
import JSZip from 'jszip'
import { Download, PackageOpen } from 'lucide-react'
import { Button, Card, OptionGroup, ErrorBox, FilePicker, ProgressBar } from '../components/ui.jsx'
import { loadImage, drawToCanvas, canvasToBlob, freeCanvas, formatBytes } from '../utils/canvas.js'
import { downloadBlob } from '../utils/share.js'

const FORMATS = [
  { label: 'JPG', value: 'image/jpeg', ext: 'jpg' },
  { label: 'PNG', value: 'image/png', ext: 'png' },
  { label: 'WebP', value: 'image/webp', ext: 'webp' },
]

// Finds the JPEG/WebP quality that gets closest to a target byte size.
// PNG has no quality knob, so for PNG targets we only scale dimensions.
async function encodeToTargetSize(canvas, mimeType, targetBytes, baseQuality) {
  let lo = 0.05
  let hi = 0.98
  let best = null
  const lossy = mimeType !== 'image/png'
  if (!lossy) {
    return canvasToBlob(canvas, mimeType)
  }
  for (let i = 0; i < 7; i++) {
    const q = (lo + hi) / 2
    const blob = await canvasToBlob(canvas, mimeType, q)
    if (blob.size > targetBytes) {
      hi = q
    } else {
      best = { blob, q }
      lo = q
    }
    if (hi - lo < 0.03) break
  }
  if (!best) {
    // Even minimum quality is too big — take the smallest we can get.
    best = { blob: await canvasToBlob(canvas, mimeType, lo), q: lo }
  }
  return best.blob
}

export default function ImageResize() {
  const [items, setItems] = useState([]) // { id, file, w, h }
  const [mode, setMode] = useState('dimensions') // dimensions | percent | filesize
  const [width, setWidth] = useState(1920)
  const [height, setHeight] = useState(1080)
  const [lockAspect, setLockAspect] = useState(true)
  const [percent, setPercent] = useState(50)
  const [targetKB, setTargetKB] = useState(300)
  const [format, setFormat] = useState(FORMATS[0])
  const [quality, setQuality] = useState(0.85)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [results, setResults] = useState(null) // [{ name, blob, origW, origH, newW, newH, origSize }]
  const idRef = useRef(0)
  const aspectRef = useRef(1)

  async function addFiles(files) {
    setError('')
    const imgs = files.filter((f) => f.type.startsWith('image/'))
    if (!imgs.length) {
      setError('Those files are not images. Please pick JPG, PNG or WebP pictures.')
      return
    }
    const newItems = []
    for (const file of imgs) {
      try {
        const img = await loadImage(file)
        newItems.push({
          id: ++idRef.current,
          file,
          w: img.naturalWidth,
          h: img.naturalHeight,
        })
      } catch {
        setError(`"${file.name}" could not be read. The file may be corrupted or unsupported.`)
      }
    }
    setItems((prev) => [...prev, ...newItems])
    setResults(null)
    if (newItems.length && lockAspect) aspectRef.current = newItems[0].w / newItems[0].h
  }

  function setWidthKeepingAspect(w) {
    setWidth(w)
    if (lockAspect) setHeight(Math.max(1, Math.round(w / aspectRef.current)))
  }
  function setHeightKeepingAspect(h) {
    setHeight(h)
    if (lockAspect) setWidth(Math.max(1, Math.round(h * aspectRef.current)))
  }

  function targetDims(srcW, srcH) {
    if (mode === 'percent') {
      const s = Math.max(1, Math.round((srcW * percent) / 100))
      const t = Math.max(1, Math.round((srcH * percent) / 100))
      return [s, t]
    }
    if (mode === 'dimensions') return [Math.max(1, width), Math.max(1, height)]
    // filesize mode: keep dimensions, squeeze via quality
    return [srcW, srcH]
  }

  async function process() {
    if (!items.length) return
    setBusy(true)
    setError('')
    setResults(null)
    setProgress(0)
    const out = []
    try {
      for (let i = 0; i < items.length; i++) {
        const item = items[i]
        const img = await loadImage(item.file)
        const [tw, th] = targetDims(item.w, item.h)
        const canvas = drawToCanvas(img, 0, tw, th)
        let blob
        if (mode === 'filesize' && format.value !== 'image/png') {
          blob = await encodeToTargetSize(canvas, format.value, targetKB * 1024, quality)
        } else if (format.value === 'image/png') {
          blob = await canvasToBlob(canvas, 'image/png')
        } else {
          blob = await canvasToBlob(canvas, format.value, quality)
        }
        freeCanvas(canvas)
        const base = item.file.name.replace(/\.[^.]+$/, '')
        out.push({
          name: `${base}.${format.ext}`,
          blob,
          origW: item.w,
          origH: item.h,
          newW: canvas.width || tw,
          newH: canvas.height || th,
          origSize: item.file.size,
        })
        setProgress((i + 1) / items.length)
      }
      setResults(out)
    } catch (err) {
      console.error(err)
      setError(
        /out of memory|Allocation/i.test(err.message)
          ? 'Ran out of memory. Try fewer or smaller images at once.'
          : 'Something went wrong while resizing. Please try again.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function downloadZip() {
    if (!results) return
    setBusy(true)
    try {
      const zip = new JSZip()
      for (const r of results) zip.file(r.name, r.blob)
      const blob = await zip.generateAsync({ type: 'blob' })
      downloadBlob(blob, 'resized-images.zip')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4 py-2 pb-8">
      <ErrorBox message={error} />

      <FilePicker accept="image/*" multiple onFiles={addFiles}>
        <Button variant="secondary" className="w-full min-h-14">
          <Download size={18} className="rotate-180" /> Pick images
        </Button>
      </FilePicker>

      {items.length > 0 && (
        <Card>
          <div className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-2">{items.length} image(s) selected</div>
          <ul className="space-y-1.5 text-sm">
            {items.map((it) => (
              <li key={it.id} className="flex justify-between gap-2 text-slate-600 dark:text-slate-300">
                <span className="truncate">{it.file.name}</span>
                <span className="tabular-nums shrink-0">
                  {it.w}×{it.h} · {formatBytes(it.file.size)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="space-y-4">
        <OptionGroup
          label="Resize by"
          value={mode}
          onChange={setMode}
          options={[
            { label: 'Width / Height', value: 'dimensions' },
            { label: 'Percentage', value: 'percent' },
            { label: 'Target file size', value: 'filesize' },
          ]}
        />

        {mode === 'dimensions' && (
          <div>
            <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 mb-3">
              <input
                type="checkbox"
                checked={lockAspect}
                onChange={(e) => {
                  setLockAspect(e.target.checked)
                  if (e.target.checked && items.length) aspectRef.current = items[0].w / items[0].h
                }}
                className="w-5 h-5 accent-indigo-600"
              />
              Lock aspect ratio
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-sm text-slate-600 dark:text-slate-300">Width (px)</span>
                <input
                  type="number"
                  min="1"
                  value={width}
                  onChange={(e) => setWidthKeepingAspect(+e.target.value)}
                  className="mt-1 w-full min-h-12 px-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-base"
                />
              </label>
              <label className="block">
                <span className="text-sm text-slate-600 dark:text-slate-300">Height (px)</span>
                <input
                  type="number"
                  min="1"
                  value={height}
                  onChange={(e) => setHeightKeepingAspect(+e.target.value)}
                  className="mt-1 w-full min-h-12 px-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-base"
                />
              </label>
            </div>
          </div>
        )}

        {mode === 'percent' && (
          <label className="block">
            <div className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-2 flex justify-between">
              <span>Scale</span>
              <span className="tabular-nums">{percent}%</span>
            </div>
            <input
              type="range"
              min="5"
              max="200"
              step="5"
              value={percent}
              onChange={(e) => setPercent(+e.target.value)}
              className="w-full"
            />
          </label>
        )}

        {mode === 'filesize' && (
          <label className="block">
            <div className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-2 flex justify-between">
              <span>Target size per image</span>
              <span className="tabular-nums">{targetKB} KB</span>
            </div>
            <input
              type="range"
              min="20"
              max="2000"
              step="10"
              value={targetKB}
              onChange={(e) => setTargetKB(+e.target.value)}
              className="w-full"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Dimensions stay the same; JPEG/WebP quality is tuned to hit the target.
            </p>
          </label>
        )}

        <OptionGroup
          label="Output format"
          value={format.value}
          onChange={(v) => setFormat(FORMATS.find((f) => f.value === v))}
          options={FORMATS.map((f) => ({ label: f.label, value: f.value }))}
        />

        {format.value !== 'image/png' && mode !== 'filesize' && (
          <label className="block">
            <div className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-2 flex justify-between">
              <span>Quality</span>
              <span className="tabular-nums">{Math.round(quality * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.3"
              max="1"
              step="0.05"
              value={quality}
              onChange={(e) => setQuality(+e.target.value)}
              className="w-full"
            />
          </label>
        )}
      </Card>

      <Button onClick={process} disabled={!items.length || busy} className="w-full min-h-14">
        {busy ? `Processing… ${Math.round(progress * 100)}%` : 'Resize'}
      </Button>
      {busy && <ProgressBar value={progress} />}

      {results && (
        <Card className="space-y-3">
          <div className="font-medium">Results</div>
          <ul className="space-y-2 text-sm">
            {results.map((r, i) => {
              const pct = r.origSize ? Math.round((1 - r.blob.size / r.origSize) * 100) : 0
              return (
                <li key={i} className="flex items-center gap-2 border-t border-slate-100 dark:border-slate-700 pt-2 first:border-0 first:pt-0">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{r.name}</div>
                    <div className="text-slate-500 dark:text-slate-400 tabular-nums">
                      {r.origW}×{r.origH} → {r.newW}×{r.newH} · {formatBytes(r.origSize)} → {formatBytes(r.blob.size)}
                      {r.origSize > 0 && (
                        <span className={pct >= 0 ? ' text-green-600 dark:text-green-400' : ' text-red-500'}>
                          {' '}
                          ({pct >= 0 ? '−' : '+'}{Math.abs(pct)}%)
                        </span>
                      )}
                    </div>
                  </div>
                  <Button variant="secondary" className="min-h-11 px-3 shrink-0" onClick={() => downloadBlob(r.blob, r.name)}>
                    <Download size={16} />
                  </Button>
                </li>
              )
            })}
          </ul>
          {results.length > 1 && (
            <Button onClick={downloadZip} disabled={busy} className="w-full min-h-12">
              <PackageOpen size={16} /> Download all as ZIP
            </Button>
          )}
        </Card>
      )}
    </div>
  )
}
