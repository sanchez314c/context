import React, { useCallback, useState } from 'react'
import { Minus, Square, X, Copy } from 'lucide-react'

export const TitleBar: React.FC = () => {
  const [isMaximized, setIsMaximized] = useState(false)

  const handleMinimize = useCallback(() => {
    // Electron BrowserWindow minimize via IPC - using basic approach
    // The window object is available; we use the electronAPI if exposed,
    // otherwise we rely on standard window controls
    const w = window as Window & { electron?: { minimize: () => void; maximize: () => void; close: () => void } }
    if (w.electron?.minimize) {
      w.electron.minimize()
    }
  }, [])

  const handleMaximize = useCallback(() => {
    const w = window as Window & { electron?: { maximize: () => void } }
    if (w.electron?.maximize) {
      w.electron.maximize()
    }
    setIsMaximized((prev) => !prev)
  }, [])

  const handleClose = useCallback(() => {
    window.context.quit()
  }, [])

  return (
    <div className="flex h-9 items-center bg-ctx-bg border-b border-ctx-border select-none shrink-0">
      {/* App title - left side */}
      <div className="flex items-center gap-2 px-4 no-drag">
        <div className="flex h-5 w-5 items-center justify-center rounded-md bg-ctx-accent">
          <span className="text-[10px] font-bold text-white leading-none">C</span>
        </div>
        <span className="text-xs font-semibold text-ctx-muted tracking-wide uppercase">
          Context
        </span>
      </div>

      {/* Drag region - center */}
      <div className="flex-1 h-full drag-region" />

      {/* Window controls - right side */}
      <div className="flex items-center no-drag">
        <button
          onClick={handleMinimize}
          className="flex h-9 w-12 items-center justify-center text-ctx-muted hover:bg-ctx-hover hover:text-ctx-text transition-colors"
          aria-label="Minimize"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          onClick={handleMaximize}
          className="flex h-9 w-12 items-center justify-center text-ctx-muted hover:bg-ctx-hover hover:text-ctx-text transition-colors"
          aria-label="Maximize"
        >
          {isMaximized ? (
            <Copy className="h-3.5 w-3.5" />
          ) : (
            <Square className="h-3.5 w-3.5" />
          )}
        </button>
        <button
          onClick={handleClose}
          className="flex h-9 w-12 items-center justify-center text-ctx-muted hover:bg-red-600 hover:text-white transition-colors"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
