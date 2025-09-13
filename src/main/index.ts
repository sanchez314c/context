// ─── Context — Main Process Entry Point ────────────────────────────────────
// Electron app initialization, database setup, IPC registration, window + tray

import { app, BrowserWindow } from 'electron'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { initDatabase, closeDatabase } from './database'
import { registerIPCHandlers } from './ipc'
import { ProtocolManager } from './protocol-manager'
import { createMainWindow, getMainWindow, destroyMainWindow } from './window'
import { createTray, destroyTray } from './tray'

// ─── Protocol Manager (global instance) ──────────────────────────────────────

const protocolManager = new ProtocolManager()

// ─── App Lifecycle ───────────────────────────────────────────────────────────

app.whenReady().then(() => {
  // Set app user model id for windows (no-op on Linux/Mac but good practice)
  electronApp.setAutoLaunch(false)

  // Optimize child window creation
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // Initialize database before anything else
  console.log('[Main] Initializing database...')
  initDatabase()
  console.log('[Main] Database initialized')

  // Register all IPC handlers
  console.log('[Main] Registering IPC handlers...')
  registerIPCHandlers(protocolManager)
  console.log('[Main] IPC handlers registered')

  // Create the main window
  console.log('[Main] Creating main window...')
  createMainWindow()
  console.log('[Main] Main window created')

  // Create system tray
  console.log('[Main] Creating system tray...')
  createTray()
  console.log('[Main] System tray created')

  // macOS: re-create window when dock icon clicked and no windows open
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow()
    } else {
      const win = getMainWindow()
      if (win) {
        win.show()
        win.focus()
      }
    }
  })

  console.log('[Main] Context app ready')
})

// Linux/Windows: quit when all windows are closed
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// Cleanup on quit
app.on('will-quit', async () => {
  console.log('[Main] Shutting down...')

  // Disconnect all protocols gracefully
  try {
    await protocolManager.disconnectAll()
  } catch (err) {
    console.error('[Main] Error disconnecting protocols:', err)
  }

  // Close database
  closeDatabase()

  // Destroy tray
  destroyTray()

  console.log('[Main] Shutdown complete')
})

// Prevent multiple instances
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const win = getMainWindow()
    if (win) {
      if (win.isMinimized()) win.restore()
      win.show()
      win.focus()
    }
  })
}
