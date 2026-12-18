// Small shared UI primitives: buttons, option pills, section cards, error box.

export function Button({ children, variant = 'primary', className = '', ...props }) {
  const base =
    'inline-flex items-center justify-center gap-2 min-h-12 px-4 rounded-xl font-medium select-none transition active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none'
  const styles = {
    primary: 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm',
    secondary:
      'bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-600 dark:hover:bg-slate-700',
    danger: 'bg-red-600 text-white hover:bg-red-700',
  }
  return (
    <button className={`${base} ${styles[variant]} ${className}`} {...props}>
      {children}
    </button>
  )
}

export function OptionGroup({ label, options, value, onChange }) {
  return (
    <div>
      <div className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-2">{label}</div>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => (
          <button
            key={String(opt.value)}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`min-h-11 px-4 rounded-full text-sm font-medium border transition ${
              value === opt.value
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Card({ children, className = '' }) {
  return (
    <div
      className={`bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm ${className}`}
    >
      {children}
    </div>
  )
}

export function ErrorBox({ message }) {
  if (!message) return null
  return (
    <div className="rounded-xl bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 px-4 py-3 text-sm">
      {message}
    </div>
  )
}

export function FilePicker({ accept, multiple, onFiles, children }) {
  return (
    <label className="block">
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        onChange={(e) => {
          const files = Array.from(e.target.files || [])
          if (files.length) onFiles(files)
          e.target.value = ''
        }}
      />
      {children}
    </label>
  )
}

export function ProgressBar({ value }) {
  return (
    <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
      <div
        className="h-full bg-indigo-600 dark:bg-indigo-400 rounded-full transition-[width]"
        style={{ width: `${Math.round(value * 100)}%` }}
      />
    </div>
  )
}
