// ─── IPC Handler Registration ──────────────────────────────────────────────
// Context — All main-process IPC handlers, wired to database + protocol manager

import { ipcMain, app } from 'electron'
import { IPC } from '../shared/constants'
import type {
  Protocol,
  SendMessagePayload,
  ConnectAccountPayload,
  ProtocolAccount,
  Conversation,
  Message,
  UnifiedContact,
  AppSettings,
  AccountStatus
} from '../shared/types'
import { DEFAULT_SETTINGS } from '../shared/types'
import { getDatabase } from './database'
import { ProtocolManager } from './protocol-manager'
import { getMainWindow } from './window'
import { EVENTS } from '../shared/constants'

let protocolManager: ProtocolManager

// ─── Database Helpers ────────────────────────────────────────────────────────

function getAccounts(): ProtocolAccount[] {
  const db = getDatabase()
  const rows = db.prepare('SELECT * FROM accounts').all() as Array<Record<string, unknown>>
  return rows.map(rowToAccount)
}

function rowToAccount(row: Record<string, unknown>): ProtocolAccount {
  return {
    id: row.id as string,
    protocol: row.protocol as Protocol,
    displayName: row.display_name as string,
    phoneNumber: (row.phone_number as string) || undefined,
    username: (row.username as string) || undefined,
    avatarUrl: (row.avatar_url as string) || undefined,
    status: row.status as AccountStatus,
    lastConnected: (row.last_connected as number) || undefined,
    config: JSON.parse((row.config as string) || '{}')
  }
}

function getConversations(): Conversation[] {
  const db = getDatabase()
  const rows = db
    .prepare('SELECT * FROM conversations WHERE is_archived = 0 ORDER BY is_pinned DESC, last_message_at DESC')
    .all() as Array<Record<string, unknown>>
  return rows.map(rowToConversation)
}

function rowToConversation(row: Record<string, unknown>): Conversation {
  return {
    id: row.id as string,
    protocol: row.protocol as Protocol,
    protocolConversationId: row.protocol_conversation_id as string,
    title: row.title as string,
    isGroup: (row.is_group as number) === 1,
    participants: JSON.parse((row.participants as string) || '[]'),
    avatarUrl: (row.avatar_url as string) || undefined,
    unifiedContactId: (row.unified_contact_id as string) || undefined,
    lastMessageAt: (row.last_message_at as number) || undefined,
    unreadCount: (row.unread_count as number) || 0,
    isPinned: (row.is_pinned as number) === 1,
    isMuted: (row.is_muted as number) === 1,
    isArchived: (row.is_archived as number) === 1
  }
}

function getMessagesForConversation(
  conversationId: string,
  before?: number,
  limit: number = 50
): Message[] {
  const db = getDatabase()
  let query: string
  let params: unknown[]

  if (before) {
    query =
      'SELECT * FROM messages WHERE conversation_id = ? AND timestamp < ? AND is_deleted = 0 ORDER BY timestamp DESC LIMIT ?'
    params = [conversationId, before, limit]
  } else {
    query =
      'SELECT * FROM messages WHERE conversation_id = ? AND is_deleted = 0 ORDER BY timestamp DESC LIMIT ?'
    params = [conversationId, limit]
  }

  const rows = db.prepare(query).all(...params) as Array<Record<string, unknown>>
  return rows.map(rowToMessage).reverse()
}

function rowToMessage(row: Record<string, unknown>): Message {
  return {
    id: row.id as string,
    conversationId: row.conversation_id as string,
    protocol: row.protocol as Protocol,
    protocolMessageId: (row.protocol_message_id as string) || '',
    senderId: row.sender_id as string,
    senderName: row.sender_name as string,
    isOutgoing: (row.is_outgoing as number) === 1,
    type: row.type as Message['type'],
    text: (row.text as string) || undefined,
    attachments: JSON.parse((row.attachments as string) || '[]'),
    reactions: JSON.parse((row.reactions as string) || '[]'),
    replyToId: (row.reply_to_id as string) || undefined,
    status: row.status as Message['status'],
    timestamp: row.timestamp as number,
    editedAt: (row.edited_at as number) || undefined,
    isDeleted: (row.is_deleted as number) === 1
  }
}

function getContacts(): UnifiedContact[] {
  const db = getDatabase()
  const rows = db.prepare('SELECT * FROM contacts ORDER BY display_name ASC').all() as Array<
    Record<string, unknown>
  >

  return rows.map((row) => {
    const contactId = row.id as string
    const protocolRows = db
      .prepare('SELECT * FROM contact_protocols WHERE contact_id = ?')
      .all(contactId) as Array<Record<string, unknown>>

    return {
      id: contactId,
      displayName: row.display_name as string,
      phoneNumber: (row.phone_number as string) || undefined,
      email: (row.email as string) || undefined,
      avatarUrl: (row.avatar_url as string) || undefined,
      lastMessageAt: (row.last_message_at as number) || undefined,
      protocols: protocolRows.map((pr) => ({
        protocolId: pr.protocol_id as string,
        protocol: pr.protocol as Protocol,
        phoneNumber: (pr.phone_number as string) || undefined,
        username: (pr.username as string) || undefined,
        displayName: pr.display_name as string,
        avatarUrl: (pr.avatar_url as string) || undefined
      }))
    }
  })
}

function searchContacts(query: string): UnifiedContact[] {
  const db = getDatabase()
  const searchTerm = `%${query}%`
  const rows = db
    .prepare(
      'SELECT * FROM contacts WHERE display_name LIKE ? OR phone_number LIKE ? OR email LIKE ? ORDER BY display_name ASC'
    )
    .all(searchTerm, searchTerm, searchTerm) as Array<Record<string, unknown>>

  return rows.map((row) => {
    const contactId = row.id as string
    const protocolRows = db
      .prepare('SELECT * FROM contact_protocols WHERE contact_id = ?')
      .all(contactId) as Array<Record<string, unknown>>

    return {
      id: contactId,
      displayName: row.display_name as string,
      phoneNumber: (row.phone_number as string) || undefined,
      email: (row.email as string) || undefined,
      avatarUrl: (row.avatar_url as string) || undefined,
      lastMessageAt: (row.last_message_at as number) || undefined,
      protocols: protocolRows.map((pr) => ({
        protocolId: pr.protocol_id as string,
        protocol: pr.protocol as Protocol,
        phoneNumber: (pr.phone_number as string) || undefined,
        username: (pr.username as string) || undefined,
        displayName: pr.display_name as string,
        avatarUrl: (pr.avatar_url as string) || undefined
      }))
    }
  })
}

function getSettings(): AppSettings {
  const db = getDatabase()
  const row = db.prepare("SELECT value FROM settings WHERE key = 'app_settings'").get() as
    | { value: string }
    | undefined
  if (row) {
    try {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(row.value) }
    } catch {
      return { ...DEFAULT_SETTINGS }
    }
  }
  return { ...DEFAULT_SETTINGS }
}

function updateSettings(partial: Partial<AppSettings>): AppSettings {
  const db = getDatabase()
  const current = getSettings()
  const merged = { ...current, ...partial }
  db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('app_settings', ?)").run(
    JSON.stringify(merged)
  )
  return merged
}

// ─── Event Emission Helpers ──────────────────────────────────────────────────

function emitToRenderer(channel: string, ...args: unknown[]): void {
  const win = getMainWindow()
  if (win && !win.isDestroyed()) {
    win.webContents.send(channel, ...args)
  }
}

// ─── IPC Registration ────────────────────────────────────────────────────────

export function registerIPCHandlers(manager: ProtocolManager): void {
  protocolManager = manager

  // Wire up protocol manager events to renderer
  protocolManager.onMessage((message: Message) => {
    emitToRenderer(EVENTS.NEW_MESSAGE, message)
  })

  protocolManager.onStatusChange((protocol: Protocol, status: AccountStatus, error?: string) => {
    emitToRenderer(EVENTS.ACCOUNT_STATUS_CHANGED, { protocol, status, error })
  })

  // ── Accounts ──

  ipcMain.handle(IPC.ACCOUNT_CONNECT, async (_event, payload: ConnectAccountPayload) => {
    const { protocol, config } = payload
    const db = getDatabase()

    // Upsert account record
    const accountId = `${protocol}-account`
    const displayName = config.displayName as string || protocol
    db.prepare(
      `INSERT OR REPLACE INTO accounts (id, protocol, display_name, status, config)
       VALUES (?, ?, ?, 'connecting', ?)`
    ).run(accountId, protocol, displayName, JSON.stringify(config))

    try {
      await protocolManager.connectAccount(protocol, config)
      db.prepare("UPDATE accounts SET status = 'connected', last_connected = ? WHERE id = ?").run(
        Date.now(),
        accountId
      )
    } catch (err) {
      db.prepare("UPDATE accounts SET status = 'error' WHERE id = ?").run(accountId)
      throw err
    }

    return rowToAccount(
      db.prepare('SELECT * FROM accounts WHERE id = ?').get(accountId) as Record<string, unknown>
    )
  })

  ipcMain.handle(IPC.ACCOUNT_DISCONNECT, async (_event, protocol: Protocol) => {
    await protocolManager.disconnectAccount(protocol)
    const db = getDatabase()
    const accountId = `${protocol}-account`
    db.prepare("UPDATE accounts SET status = 'disconnected' WHERE id = ?").run(accountId)
  })

  ipcMain.handle(IPC.ACCOUNT_LIST, async () => {
    return getAccounts()
  })

  ipcMain.handle(IPC.ACCOUNT_STATUS, (_event, protocol: Protocol) => {
    const connected = protocolManager.isConnected(protocol)
    if (connected) return 'connected'
    const db = getDatabase()
    const accountId = `${protocol}-account`
    const row = db.prepare('SELECT status FROM accounts WHERE id = ?').get(accountId) as
      | { status: string }
      | undefined
    return row?.status || 'disconnected'
  })

  // ── Conversations ──

  ipcMain.handle(IPC.CONVERSATION_LIST, async () => {
    return getConversations()
  })

  ipcMain.handle(
    IPC.CONVERSATION_MESSAGES,
    async (_event, conversationId: string, before?: number, limit?: number) => {
      return getMessagesForConversation(conversationId, before, limit)
    }
  )

  ipcMain.handle(IPC.CONVERSATION_MARK_READ, async (_event, conversationId: string) => {
    const db = getDatabase()
    db.prepare('UPDATE conversations SET unread_count = 0 WHERE id = ?').run(conversationId)
  })

  ipcMain.handle(
    IPC.CONVERSATION_PIN,
    async (_event, conversationId: string, pinned: boolean) => {
      const db = getDatabase()
      db.prepare('UPDATE conversations SET is_pinned = ? WHERE id = ?').run(
        pinned ? 1 : 0,
        conversationId
      )
    }
  )

  ipcMain.handle(
    IPC.CONVERSATION_MUTE,
    async (_event, conversationId: string, muted: boolean) => {
      const db = getDatabase()
      db.prepare('UPDATE conversations SET is_muted = ? WHERE id = ?').run(
        muted ? 1 : 0,
        conversationId
      )
    }
  )

  ipcMain.handle(
    IPC.CONVERSATION_ARCHIVE,
    async (_event, conversationId: string, archived: boolean) => {
      const db = getDatabase()
      db.prepare('UPDATE conversations SET is_archived = ? WHERE id = ?').run(
        archived ? 1 : 0,
        conversationId
      )
    }
  )

  // ── Messages ──

  ipcMain.handle(IPC.MESSAGE_SEND, async (_event, payload: SendMessagePayload) => {
    const { conversationId, protocol, text, attachments, replyToId } = payload

    // Send through protocol manager
    const message = await protocolManager.sendMessage(
      protocol,
      conversationId,
      text,
      attachments,
      replyToId
    )

    // Persist to local database
    const db = getDatabase()
    db.prepare(
      `INSERT INTO messages (id, conversation_id, protocol, protocol_message_id, sender_id, sender_name,
        is_outgoing, type, text, attachments, reactions, reply_to_id, status, timestamp)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, '[]', ?, ?, ?)`
    ).run(
      message.id,
      message.conversationId,
      message.protocol,
      message.protocolMessageId,
      message.senderId,
      message.senderName,
      message.type,
      message.text || null,
      JSON.stringify(message.attachments),
      message.replyToId || null,
      message.status,
      message.timestamp
    )

    // Update conversation last message timestamp
    db.prepare('UPDATE conversations SET last_message_at = ? WHERE id = ?').run(
      message.timestamp,
      conversationId
    )

    return message
  })

  ipcMain.handle(IPC.MESSAGE_DELETE, async (_event, messageId: string) => {
    const db = getDatabase()
    db.prepare('UPDATE messages SET is_deleted = 1 WHERE id = ?').run(messageId)
  })

  ipcMain.handle(IPC.MESSAGE_REACT, async (_event, messageId: string, emoji: string) => {
    const db = getDatabase()
    const row = db.prepare('SELECT reactions FROM messages WHERE id = ?').get(messageId) as
      | { reactions: string }
      | undefined
    if (!row) return

    const reactions = JSON.parse(row.reactions || '[]')
    reactions.push({
      emoji,
      senderId: 'self',
      senderName: 'You',
      timestamp: Date.now()
    })
    db.prepare('UPDATE messages SET reactions = ? WHERE id = ?').run(
      JSON.stringify(reactions),
      messageId
    )
  })

  // ── Contacts ──

  ipcMain.handle(IPC.CONTACT_LIST, async () => {
    return getContacts()
  })

  ipcMain.handle(IPC.CONTACT_SEARCH, async (_event, query: string) => {
    return searchContacts(query)
  })

  ipcMain.handle(IPC.CONTACT_SYNC, async () => {
    // Sync from all connected providers
    for (const [protocol, provider] of protocolManager.getAll()) {
      if (provider.isConnected()) {
        try {
          const contacts = await provider.syncContacts()
          console.log(`[IPC] Synced ${contacts.length} contacts from ${protocol}`)
        } catch (err) {
          console.error(`[IPC] Failed to sync contacts from ${protocol}:`, err)
        }
      }
    }
  })

  // ── Settings ──

  ipcMain.handle(IPC.APP_GET_SETTINGS, async () => {
    return getSettings()
  })

  ipcMain.handle(IPC.APP_UPDATE_SETTINGS, async (_event, settings: Partial<AppSettings>) => {
    return updateSettings(settings)
  })

  // ── App Control ──

  ipcMain.on(IPC.APP_QUIT, () => {
    app.quit()
  })

  console.log('[IPC] All handlers registered')
}
