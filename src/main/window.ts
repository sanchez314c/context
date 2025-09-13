// ─── Window Management ─────────────────────────────────────────────────────
// Context — BrowserWindow creation and lifecycle

import { BrowserWindow, shell, ipcMain, nativeImage } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'

let mainWindow: BrowserWindow | null = null

function getWindowIcon(): Electron.NativeImage | undefined {
  const iconPaths = [
    join(__dirname, '../../resources/icon.png'),
    join(__dirname, '../../build/icon.png')
  ]

  for (const iconPath of iconPaths) {
    try {
      const image = nativeImage.createFromPath(iconPath)
      if (!image.isEmpty()) {
        return image
      }
    } catch {
      // Not found, continue
    }
  }

  return undefined
}

export function createMainWindow(): BrowserWindow {
  const icon = getWindowIcon()

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    backgroundColor: '#0a0a0f',
    show: false,
    ...(icon ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true
    }
  })

  // Show window once content has loaded to avoid white flash
  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  // Open external links in system browser
  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // Load renderer
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  // Register frameless window control IPC handlers
  registerWindowControls()

  return mainWindow
}

export function getMainWindow(): BrowserWindow | null {
  return mainWindow
}

function registerWindowControls(): void {
  ipcMain.on('window:minimize', () => {
    mainWindow?.minimize()
  })

  ipcMain.on('window:maximize', () => {
    if (mainWindow?.isMaximized()) {
      mainWindow.unmaximize()
    } else {
      mainWindow?.maximize()
    }
  })

  ipcMain.on('window:close', () => {
    mainWindow?.close()
  })

  ipcMain.handle('window:isMaximized', () => {
    return mainWindow?.isMaximized() ?? false
  })
}

export function destroyMainWindow(): void {
  if (mainWindow) {
    mainWindow.destroy()
    mainWindow = null
  }
}
