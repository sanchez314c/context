// ─── Database Initialization ─────────────────────────────────────────────────
// Context — SQLite database layer using better-sqlite3
// WAL mode enabled for concurrent read performance

import Database from 'better-sqlite3'
import { app } from 'electron'
import path from 'path'

let db: Database.Database | null = null

const MIGRATIONS = `
-- Accounts table
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  protocol TEXT NOT NULL,
  display_name TEXT NOT NULL,
  phone_number TEXT,
  username TEXT,
  avatar_url TEXT,
  status TEXT NOT NULL DEFAULT 'disconnected',
  last_connected INTEGER,
  config TEXT NOT NULL DEFAULT '{}'
);

-- Unified contacts
CREATE TABLE IF NOT EXISTS contacts (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  phone_number TEXT,
  email TEXT,
  avatar_url TEXT,
  last_message_at INTEGER
);

-- Protocol-specific contact entries linked to unified contacts
CREATE TABLE IF NOT EXISTS contact_protocols (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contact_id TEXT NOT NULL,
  protocol TEXT NOT NULL,
  protocol_id TEXT NOT NULL,
  phone_number TEXT,
  username TEXT,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  UNIQUE(protocol, protocol_id),
  FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
);

-- Conversations
CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  protocol TEXT NOT NULL,
  protocol_conversation_id TEXT NOT NULL,
  title TEXT NOT NULL,
  is_group INTEGER NOT NULL DEFAULT 0,
  participants TEXT NOT NULL DEFAULT '[]',
  avatar_url TEXT,
  unified_contact_id TEXT,
  last_message_at INTEGER,
  unread_count INTEGER NOT NULL DEFAULT 0,
  is_pinned INTEGER NOT NULL DEFAULT 0,
  is_muted INTEGER NOT NULL DEFAULT 0,
  is_archived INTEGER NOT NULL DEFAULT 0
);

-- Messages
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  protocol TEXT NOT NULL,
  protocol_message_id TEXT,
  sender_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  is_outgoing INTEGER NOT NULL DEFAULT 0,
  type TEXT NOT NULL DEFAULT 'text',
  text TEXT,
  attachments TEXT NOT NULL DEFAULT '[]',
  reactions TEXT NOT NULL DEFAULT '[]',
  reply_to_id TEXT,
  status TEXT NOT NULL DEFAULT 'sent',
  timestamp INTEGER NOT NULL,
  edited_at INTEGER,
  is_deleted INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
);

-- Settings key-value store
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_messages_conversation_timestamp
  ON messages(conversation_id, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_messages_protocol_message_id
  ON messages(protocol, protocol_message_id);

CREATE INDEX IF NOT EXISTS idx_conversations_last_message
  ON conversations(last_message_at DESC);

CREATE INDEX IF NOT EXISTS idx_conversations_protocol
  ON conversations(protocol, protocol_conversation_id);

CREATE INDEX IF NOT EXISTS idx_contact_protocols_contact
  ON contact_protocols(contact_id);

CREATE INDEX IF NOT EXISTS idx_contact_protocols_phone
  ON contact_protocols(phone_number);

CREATE INDEX IF NOT EXISTS idx_contacts_phone
  ON contacts(phone_number);

CREATE INDEX IF NOT EXISTS idx_accounts_protocol
  ON accounts(protocol);
`

export function initDatabase(): Database.Database {
  if (db) return db

  const dbPath = path.join(app.getPath('userData'), 'context.db')
  db = new Database(dbPath)

  // Enable WAL mode for performance
  db.pragma('journal_mode = WAL')
  db.pragma('synchronous = NORMAL')
  db.pragma('foreign_keys = ON')
  db.pragma('cache_size = -64000') // 64MB cache

  // Run migrations
  db.exec(MIGRATIONS)

  return db
}

export function getDatabase(): Database.Database {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase() first.')
  }
  return db
}

export function closeDatabase(): void {
  if (db) {
    db.close()
    db = null
  }
}

export { db }
