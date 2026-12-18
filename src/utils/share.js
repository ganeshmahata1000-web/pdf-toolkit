// Download and Web Share helpers.

export async function shareOrDownload(file, fallbackName) {
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name })
      return { shared: true }
    } catch (err) {
      if (err.name === 'AbortError') return { shared: true } // user dismissed the sheet
      // fall through to download
    }
  }
  downloadBlob(file, fallbackName || file.name)
  return { shared: false }
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
