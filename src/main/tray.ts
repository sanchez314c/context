// ─── System Tray ───────────────────────────────────────────────────────────
// Context — System tray icon with context menu

import { Tray, Menu, nativeImage, app } from 'electron'
import { join } from 'path'
import { getMainWindow } from './window'

let tray: Tray | null = null

function createTrayIcon(): Electron.NativeImage {
  // Attempt to load icon from resources
  const iconPaths = [
    join(__dirname, '../../resources/icon.png'),
    join(__dirname, '../../resources/tray-icon.png'),
    join(__dirname, '../../build/icon.png')
  ]

  for (const iconPath of iconPaths) {
    try {
      const image = nativeImage.createFromPath(iconPath)
      if (!image.isEmpty()) {
        return image.resize({ width: 24, height: 24 })
      }
    } catch {
      // Icon not found at this path, continue
    }
  }

  // Programmatic fallback: 24x24 tray icon — a filled "C" shape in the Context brand color
  const size = 24
  const bytesPerPixel = 4
  const buffer = Buffer.alloc(size * size * bytesPerPixel, 0)

  const centerX = size / 2
  const centerY = size / 2
  const outerR = 10
  const innerR = 5

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - centerX
      const dy = y - centerY
      const dist = Math.sqrt(dx * dx + dy * dy)
      const offset = (y * size + x) * bytesPerPixel

      // Ring shape (outer radius - inner radius)
      if (dist <= outerR && dist >= innerR) {
        // Cut a gap on the right side to form a "C"
        const angle = Math.atan2(dy, dx)
        const angleDeg = (angle * 180) / Math.PI
        if (angleDeg > -40 && angleDeg < 40) {
          continue // Gap for the "C" opening
        }

        // Gradient from cyan to purple (#06b6d4 → #8b5cf6)
        const t = (dist - innerR) / (outerR - innerR)
        buffer[offset] = Math.round(6 + t * (139 - 6))       // R
        buffer[offset + 1] = Math.round(182 + t * (92 - 182)) // G
        buffer[offset + 2] = Math.round(212 + t * (246 - 212)) // B
        buffer[offset + 3] = 255                                // A
      }
    }
  }

  return nativeImage.createFromBuffer(buffer, { width: size, height: size })
}

export function createTray(): Tray {
  if (tray) return tray

  const icon = createTrayIcon()
  tray = new Tray(icon)
  tray.setToolTip('Context — Unified Messenger')

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Show/Hide',
      click: (): void => {
        const win = getMainWindow()
        if (!win) return
        if (win.isVisible()) {
          win.hide()
        } else {
          win.show()
          win.focus()
        }
      }
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: (): void => {
        app.quit()
      }
    }
  ])

  tray.setContextMenu(contextMenu)

  // Click on tray icon toggles visibility
  tray.on('click', () => {
    const win = getMainWindow()
    if (!win) return
    if (win.isVisible()) {
      win.hide()
    } else {
      win.show()
      win.focus()
    }
  })

  return tray
}

export function destroyTray(): void {
  if (tray) {
    tray.destroy()
    tray = null
  }
}
