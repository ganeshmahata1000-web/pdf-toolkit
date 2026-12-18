import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import pdfjs from '../utils/pdfjs.js'
import { FileDown, AlertTriangle, Download, Share2 } from 'lucide-react'
import { Button, Card, OptionGroup, ErrorBox, FilePicker, ProgressBar } from '../components/ui.jsx'
import { canvasToBlob, freeCanvas, formatBytes } from '../utils/canvas.js'
import { shareOrDownload, downloadBlob } from '../utils/share.js'

// Scale factors per preset: how large to render each page before JPEG-encoding.
const PRESETS = [
  { label: 'Low compression', scale: 2.0, quality: 0.85 },
  { label: 'Medium', scale: 1.5, quality: 0.7 },
  { label: 'High compression', scale: 1.0, quality: 0.5 },
]

export default function PdfCompress() {
  const [file, setFile] = useState(null)
  const [preset, setPreset] = useState(1)
  const [customScale, setCustomScale] = useState(null) // when set, overrides preset
  const [customQuality, setCustomQuality] = useState(0.7)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [pageInfo, setPageInfo] = useState(null) // { page, total }
  const [result, setResult] = useState(null) // { blob, name, origSize, larger }
  const [dismissedWarning, setDismissedWarning] = useState(false)

  function pickFiles(files) {
    setError('')
    setResult(null)
    setDismissedWarning(false)
    const pdf = files[0]
    if (!pdf) return
    if (pdf.type !== 'application/pdf' && !/\.pdf$/i.test(pdf.name)) {
      setError('That is not a PDF file. Please pick a .pdf document.')
      return
    }
    if (pdf.size > 100 * 1024 * 1024) {
      setError('This PDF is very large (over 100 MB) and may fail on this device. Try a smaller file.')
      return
    }
    setFile(pdf)
  }

  async function compress() {
    if (!file) return
    setBusy(true)
    setError('')
    setResult(null)
    setDismissedWarning(false)
    const isCustom = customScale != null
    const scale = isCustom ? customScale : PRESETS[preset].scale
    const quality = isCustom ? customQuality : PRESETS[preset].quality

    const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
    const outPdf = await PDFDocument.create()
    try {
      for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
        setPageInfo({ page: pageNum, total: doc.numPages })
        const page = await doc.getPage(pageNum)
        const viewport = page.getViewport({ scale })
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.floor(viewport.width))
        canvas.height = Math.max(1, Math.floor(viewport.height))
        const ctx = canvas.getContext('2d', { alpha: false })
        ctx.fillStyle = '#fff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        await page.render({ canvasContext: ctx, viewport }).promise

        const blob = await canvasToBlob(canvas, 'image/jpeg', quality)
        freeCanvas(canvas)
        page.cleanup()

        const img = await outPdf.embedJpg(await blob.arrayBuffer())
        // Keep the original page size in PDF points (viewport at scale 1).
        const base = page.getViewport({ scale: 1 })
        const pdfPage = outPdf.addPage([base.width, base.height])
        pdfPage.drawImage(img, { x: 0, y: 0, width: base.width, height: base.height })
      }

      const bytes = await outPdf.save()
      const blob = new Blob([bytes], { type: 'application/pdf' })
      const larger = blob.size >= file.size
      setResult({
        blob,
        name: file.name.replace(/\.pdf$/i, '') + '-compressed.pdf',
        origSize: file.size,
        larger,
      })
    } catch (err) {
      console.error(err)
      setError(
        /out of memory|Allocation/i.test(err.message)
          ? 'Ran out of memory while compressing. Try a lower quality or a smaller PDF.'
          : 'Something went wrong while reading or compressing this PDF. It may be corrupted or password-protected.',
      )
    } finally {
      setPageInfo(null)
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4 py-2 pb-8">
      <ErrorBox message={error} />

      <div className="rounded-xl bg-amber-50 dark:bg-amber-900/25 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 px-4 py-3 text-sm flex gap-2">
        <AlertTriangle size={18} className="shrink-0 mt-0.5" />
        <span>
          This method turns each page into an image. The PDF gets smaller, but <strong>text becomes
          non-selectable</strong> and slightly less sharp.
        </span>
      </div>

      <FilePicker accept="application/pdf,.pdf" onFiles={pickFiles}>
        <Button variant="secondary" className="w-full min-h-14">
          <FileDown size={18} /> Pick a PDF
        </Button>
      </FilePicker>

      {file && (
        <Card className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="font-medium truncate">{file.name}</div>
            <div className="text-sm text-slate-500 dark:text-slate-400">{formatBytes(file.size)}</div>
          </div>
          <Button variant="secondary" className="min-h-11 px-3" onClick={() => (setFile(null), setResult(null))}>
            Remove
          </Button>
        </Card>
      )}

      <Card className="space-y-4">
        <OptionGroup
          label="Compression level"
          value={customScale != null ? 'custom' : preset}
          onChange={(v) => {
            setCustomScale(v === 'custom' ? 1.5 : null)
            if (v !== 'custom') setPreset(v)
          }}
          options={[
            ...PRESETS.map((p, i) => ({ label: p.label, value: i })),
            { label: 'Custom', value: 'custom' },
          ]}
        />

        {customScale != null && (
          <div className="space-y-4">
            <label className="block">
              <div className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-2 flex justify-between">
                <span>Resolution</span>
                <span className="tabular-nums">{Math.round(customScale * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="2.5"
                step="0.1"
                value={customScale}
                onChange={(e) => setCustomScale(+e.target.value)}
                className="w-full"
              />
            </label>
            <label className="block">
              <div className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-2 flex justify-between">
                <span>JPEG quality</span>
                <span className="tabular-nums">{Math.round(customQuality * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.2"
                max="1"
                step="0.05"
                value={customQuality}
                onChange={(e) => setCustomQuality(+e.target.value)}
                className="w-full"
              />
            </label>
          </div>
        )}
      </Card>

      <Button onClick={compress} disabled={!file || busy} className="w-full min-h-14">
        {busy ? (pageInfo ? `Page ${pageInfo.page} of ${pageInfo.total}…` : 'Starting…') : 'Compress PDF'}
      </Button>
      {busy && pageInfo && <ProgressBar value={pageInfo.page / pageInfo.total} />}

      {result && (
        <Card className="space-y-3">
          {result.larger && !dismissedWarning ? (
            <div className="space-y-3">
              <div className="text-sm text-red-600 dark:text-red-400">
                The compressed file ({formatBytes(result.blob.size)}) is bigger than the original
                ({formatBytes(result.origSize)}). This can happen with PDFs that are already heavily
                compressed.
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" className="flex-1" onClick={() => setResult(null)}>
                  Keep original
                </Button>
                <Button className="flex-1" onClick={() => setDismissedWarning(true)}>
                  Keep compressed anyway
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div>
                <div className="font-medium truncate">{result.name}</div>
                <div className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                  {formatBytes(result.origSize)} → {formatBytes(result.blob.size)} · saved{' '}
                  {Math.max(0, Math.round((1 - result.blob.size / result.origSize) * 100))}%
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  className="flex-1"
                  onClick={() => downloadBlob(result.blob, result.name)}
                >
                  <Download size={16} /> Download
                </Button>
                <Button
                  className="flex-1"
                  onClick={async () => {
                    const { shared } = await shareOrDownload(result.blob, result.name)
                    if (!shared) downloadBlob(result.blob, result.name)
                  }}
                >
                  <Share2 size={16} /> Share
                </Button>
              </div>
            </>
          )}
        </Card>
      )}
    </div>
  )
}
