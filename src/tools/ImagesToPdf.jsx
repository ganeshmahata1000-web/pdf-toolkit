import { useRef, useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import { Plus, Trash2, RotateCw, ChevronUp, ChevronDown, Download, Share2, FileText, GripVertical } from 'lucide-react'
import { Button, Card, OptionGroup, ErrorBox, FilePicker } from '../components/ui.jsx'
import { loadImage, drawToCanvas, canvasToBlob, freeCanvas, formatBytes, isHeic } from '../utils/canvas.js'
import { shareOrDownload } from '../utils/share.js'

const PAGE_SIZES = {
  A4: [595.28, 841.89],
  Letter: [612, 792],
}

const MARGINS = { none: 0, small: 24, big: 56 }

export default function ImagesToPdf() {
  const [items, setItems] = useState([]) // { id, file, url, rotation, thumbW, thumbH }
  const [pageSize, setPageSize] = useState('A4')
  const [orientation, setOrientation] = useState('auto')
  const [margin, setMargin] = useState('small')
  const [quality, setQuality] = useState(0.85)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null) // { blob, name }
  const dragId = useRef(null)
  const idRef = useRef(0)

  async function addFiles(files) {
    setError('')
    const imgs = files.filter((f) => f.type.startsWith('image/') || isHeic(f))
    if (imgs.length === 0) {
      setError('Those files are not images. Please pick JPG, PNG, WebP or HEIC pictures.')
      return
    }
    const newItems = []
    for (const file of imgs) {
      try {
        const img = await loadImage(file)
        newItems.push({
          id: ++idRef.current,
          file,
          // HEIC can't be shown in <img> on most browsers; everything else gets a real thumbnail.
          url: isHeic(file) ? null : URL.createObjectURL(file),
          rotation: 0,
        })
      } catch {
        setError(`"${file.name}" could not be read. The file may be corrupted or in an unsupported format.`)
      }
    }
    setItems((prev) => [...prev, ...newItems])
    setResult(null)
  }

  function removeItem(id) {
    setItems((prev) => prev.filter((it) => it.id !== id))
    setResult(null)
  }

  function rotateItem(id) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, rotation: (it.rotation + 90) % 360 } : it)))
    setResult(null)
  }

  function moveItem(id, dir) {
    setItems((prev) => {
      const idx = prev.findIndex((it) => it.id === id)
      const to = idx + dir
      if (idx < 0 || to < 0 || to >= prev.length) return prev
      const next = [...prev]
      const [it] = next.splice(idx, 1)
      next.splice(to, 0, it)
      return next
    })
    setResult(null)
  }

  function handleDragStart(id) {
    dragId.current = id
  }

  function handleDrop(id) {
    const from = dragId.current
    if (from == null || from === id) return
    setItems((prev) => {
      const fromIdx = prev.findIndex((it) => it.id === from)
      const toIdx = prev.findIndex((it) => it.id === id)
      const next = [...prev]
      const [it] = next.splice(fromIdx, 1)
      next.splice(toIdx, 0, it)
      return next
    })
    dragId.current = null
    setResult(null)
  }

  async function createPdf() {
    if (!items.length) return
    setBusy(true)
    setError('')
    try {
      const pdf = await PDFDocument.create()
      const [baseW, baseH] = PAGE_SIZES[pageSize]
      const marginPt = MARGINS[margin]

      for (const item of items) {
        // Decode to canvas as JPEG: handles HEIC-less browsers, WebP and any
        // color space pdf-lib can't embed directly, and applies rotation.
        const img = await loadImage(item.file)
        const canvas = drawToCanvas(img, item.rotation)
        const blob = await canvasToBlob(canvas, 'image/jpeg', quality)
        freeCanvas(canvas)
        const bytes = await blob.arrayBuffer()
        const embedded = await pdf.embedJpg(bytes)

        let pageW = baseW
        let pageH = baseH
        if (pageSize === 'Fit to image') {
          pageW = embedded.width
          pageH = embedded.height
        } else {
          const ratio = embedded.width / embedded.height
          const landscape = ratio > 1
          if (orientation === 'landscape' || (orientation === 'auto' && landscape)) {
            ;[pageW, pageH] = [Math.max(baseW, baseH), Math.min(baseW, baseH)]
          } else {
            ;[pageW, pageH] = [Math.min(baseW, baseH), Math.max(baseW, baseH)]
          }
        }

        const page = pdf.addPage([pageW, pageH])
        const availW = pageW - marginPt * 2
        const availH = pageH - marginPt * 2
        const scale = Math.min(availW / embedded.width, availH / embedded.height)
        const drawW = embedded.width * scale
        const drawH = embedded.height * scale
        page.drawImage(embedded, {
          x: (pageW - drawW) / 2,
          y: (pageH - drawH) / 2,
          width: drawW,
          height: drawH,
        })
      }

      const pdfBytes = await pdf.save()
      setResult({ blob: new Blob([pdfBytes], { type: 'application/pdf' }), name: 'images.pdf' })
    } catch (err) {
      console.error(err)
      if (/out of memory|Allocation/i.test(err.message)) {
        setError('Ran out of memory. Try fewer images at once, or smaller pictures.')
      } else {
        setError('Something went wrong while creating the PDF. Try again with different images.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4 py-2 pb-8">
      <ErrorBox message={error} />

      <FilePicker accept="image/*" multiple onFiles={addFiles}>
        <Button variant="secondary" className="w-full min-h-14" as="span">
          <Plus size={18} /> Add images
        </Button>
      </FilePicker>

      {items.length > 0 && (
        <Card>
          <div className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-2">
            {items.length} image{items.length > 1 ? 's' : ''} — drag to reorder
          </div>
          <ul className="grid grid-cols-3 gap-2">
            {items.map((it) => (
              <li
                key={it.id}
                draggable
                onDragStart={() => handleDragStart(it.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDrop(it.id)}
                className="relative group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-700 aspect-square"
              >
                {it.url ? (
                  <img
                    src={it.url}
                    alt=""
                    className="w-full h-full object-cover transition-transform"
                    style={{ transform: `rotate(${it.rotation}deg)` }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                    HEIC
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 flex justify-between items-end p-1">
                  <div className="flex gap-1">
                    <button
                      onClick={() => moveItem(it.id, -1)}
                      aria-label="Move up"
                      className="w-8 h-8 rounded-lg bg-black/55 text-white flex items-center justify-center active:bg-black/75"
                    >
                      <ChevronUp size={16} />
                    </button>
                    <button
                      onClick={() => moveItem(it.id, 1)}
                      aria-label="Move down"
                      className="w-8 h-8 rounded-lg bg-black/55 text-white flex items-center justify-center active:bg-black/75"
                    >
                      <ChevronDown size={16} />
                    </button>
                  </div>
                  <div className="flex gap-1">
                    <button
                      onClick={() => rotateItem(it.id)}
                      aria-label="Rotate 90°"
                      className="w-8 h-8 rounded-lg bg-black/55 text-white flex items-center justify-center active:bg-black/75"
                    >
                      <RotateCw size={16} />
                    </button>
                    <button
                      onClick={() => removeItem(it.id)}
                      aria-label="Remove"
                      className="w-8 h-8 rounded-lg bg-black/55 text-white flex items-center justify-center active:bg-black/75"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                <GripVertical size={14} className="absolute top-1 left-1 text-white/80" />
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="space-y-4">
        <OptionGroup
          label="Page size"
          value={pageSize}
          onChange={(v) => (setPageSize(v), setResult(null))}
          options={[
            { label: 'A4', value: 'A4' },
            { label: 'Letter', value: 'Letter' },
            { label: 'Fit to image', value: 'Fit to image' },
          ]}
        />
        <OptionGroup
          label="Orientation"
          value={orientation}
          onChange={(v) => (setOrientation(v), setResult(null))}
          options={[
            { label: 'Auto', value: 'auto' },
            { label: 'Portrait', value: 'portrait' },
            { label: 'Landscape', value: 'landscape' },
          ]}
        />
        <OptionGroup
          label="Margin"
          value={margin}
          onChange={(v) => (setMargin(v), setResult(null))}
          options={[
            { label: 'None', value: 'none' },
            { label: 'Small', value: 'small' },
            { label: 'Big', value: 'big' },
          ]}
        />
        <label className="block">
          <div className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-2 flex justify-between">
            <span>Image quality</span>
            <span className="tabular-nums">{Math.round(quality * 100)}%</span>
          </div>
          <input
            type="range"
            min="0.4"
            max="1"
            step="0.05"
            value={quality}
            onChange={(e) => (setQuality(+e.target.value), setResult(null))}
            className="w-full"
          />
        </label>
      </Card>

      <Button onClick={createPdf} disabled={!items.length || busy} className="w-full min-h-14">
        {busy ? 'Creating…' : 'Create PDF'}
      </Button>

      {result && (
        <Card className="flex items-center gap-3">
          <FileText size={28} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="font-medium truncate">{result.name}</div>
            <div className="text-sm text-slate-500 dark:text-slate-400">{formatBytes(result.blob.size)}</div>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button
              variant="secondary"
              className="min-h-11 px-3"
              title="Download"
              onClick={() => {
                const url = URL.createObjectURL(result.blob)
                const a = document.createElement('a')
                a.href = url
                a.download = result.name
                a.click()
                setTimeout(() => URL.revokeObjectURL(url), 10_000)
              }}
            >
              <Download size={16} />
            </Button>
            <Button
              className="min-h-11 px-3"
              title="Share"
              onClick={async () => {
                const { shared } = await shareOrDownload(result.blob, result.name)
                if (!shared) setError('Sharing is not available on this device — the file was downloaded instead.')
              }}
            >
              <Share2 size={16} />
            </Button>
          </div>
        </Card>
      )}
    </div>
  )
}
