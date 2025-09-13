// ─── Settings CRUD Operations ────────────────────────────────────────────────
// Key-value settings store backed by SQLite with AppSettings type mapping

import type Database from 'better-sqlite3'
import type { AppSettings } from '../../shared/types'
import { DEFAULT_SETTINGS } from '../../shared/types'

// ─── Initialize Default Settings ─────────────────────────────────────────────
// Called on first run to populate the settings table with defaults

export function initializeDefaultSettings(db: Database.Database): void {
  const countStmt = db.prepare('SELECT COUNT(*) as count FROM settings')
  const { count } = countStmt.get() as { count: number }

  // Only insert defaults if settings table is empty
  if (count === 0) {
    const insertStmt = db.prepare(
      'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
    )

    const insertAll = db.transaction(() => {
      for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
        insertStmt.run(key, JSON.stringify(value))
      }
    })

    insertAll()
  }
}

// ─── Get Single Setting ──────────────────────────────────────────────────────

export function getSetting<K extends keyof AppSettings>(
  db: Database.Database,
  key: K
): AppSettings[K] {
  const stmt = db.prepare('SELECT value FROM settings WHERE key = ?')
  const row = stmt.get(key) as { value: string } | undefined

  if (!row) {
    // Return default if not found in database
    return DEFAULT_SETTINGS[key]
  }

  return JSON.parse(row.value) as AppSettings[K]
}

// ─── Set Single Setting ──────────────────────────────────────────────────────

export function setSetting<K extends keyof AppSettings>(
  db: Database.Database,
  key: K,
  value: AppSettings[K]
): void {
  const stmt = db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = ?
  `)
  const serialized = JSON.stringify(value)
  stmt.run(key, serialized, serialized)
}

// ─── Get All Settings ────────────────────────────────────────────────────────

export function getAllSettings(db: Database.Database): AppSettings {
  const stmt = db.prepare('SELECT key, value FROM settings')
  const rows = stmt.all() as { key: string; value: string }[]

  // Start with defaults, then overlay stored values
  const settings: AppSettings = { ...DEFAULT_SETTINGS }

  for (const row of rows) {
    const key = row.key as keyof AppSettings
    if (key in DEFAULT_SETTINGS) {
      ;(settings as unknown as Record<string, unknown>)[key] = JSON.parse(row.value)
    }
  }

  return settings
}

// ─── Update Multiple Settings ────────────────────────────────────────────────

export function updateSettings(
  db: Database.Database,
  partial: Partial<AppSettings>
): AppSettings {
  const stmt = db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = ?
  `)

  const updateAll = db.transaction(() => {
    for (const [key, value] of Object.entries(partial)) {
      if (value !== undefined) {
        const serialized = JSON.stringify(value)
        stmt.run(key, serialized, serialized)
      }
    }
  })

  updateAll()

  return getAllSettings(db)
}

// ─── Delete Setting (reset to default) ──────────────────────────────────────

export function deleteSetting(db: Database.Database, key: keyof AppSettings): void {
  const stmt = db.prepare('DELETE FROM settings WHERE key = ?')
  stmt.run(key)
}

// ─── Reset All Settings to Defaults ──────────────────────────────────────────

export function resetAllSettings(db: Database.Database): AppSettings {
  const deleteStmt = db.prepare('DELETE FROM settings')
  const insertStmt = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?)'
  )

  const resetAll = db.transaction(() => {
    deleteStmt.run()
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      insertStmt.run(key, JSON.stringify(value))
    }
  })

  resetAll()

  return { ...DEFAULT_SETTINGS }
}
