import { useState } from 'react'
import { FileImage, Scaling, FileDown } from 'lucide-react'
import ImagesToPdf from './tools/ImagesToPdf.jsx'
import ImageResize from './tools/ImageResize.jsx'
import PdfCompress from './tools/PdfCompress.jsx'

const TABS = [
  { id: 'images-to-pdf', label: 'Images → PDF', icon: FileImage },
  { id: 'resize', label: 'Resize', icon: Scaling },
  { id: 'compress', label: 'Compress PDF', icon: FileDown },
]

export default function App() {
  const [tab, setTab] = useState('images-to-pdf')

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 flex flex-col">
      <main className="flex-1 w-full max-w-lg mx-auto px-4 pt-safe">
        <header className="pt-4 pb-2">
          <h1 className="text-xl font-bold tracking-tight">PDF Toolkit</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Everything runs on your device. Nothing is uploaded.
          </p>
        </header>
        {tab === 'images-to-pdf' && <ImagesToPdf />}
        {tab === 'resize' && <ImageResize />}
        {tab === 'compress' && <PdfCompress />}
      </main>

      <nav className="sticky bottom-0 w-full bg-white/90 dark:bg-slate-800/90 backdrop-blur border-t border-slate-200 dark:border-slate-700 pb-safe">
        <div className="max-w-lg mx-auto grid grid-cols-3">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              aria-current={tab === id ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-16 text-[11px] font-medium transition ${
                tab === id
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon size={22} strokeWidth={tab === id ? 2.4 : 1.8} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}
