// ─── Conversation CRUD Operations ────────────────────────────────────────────
// Manages conversations with JSON-serialized participants array

import type Database from 'better-sqlite3'
import type {
  Conversation,
  Message,
  Protocol
} from '../../shared/types'
import { getLatestMessage } from './messages'

// ─── Row Type ────────────────────────────────────────────────────────────────

interface ConversationRow {
  id: string
  protocol: string
  protocol_conversation_id: string
  title: string
  is_group: number
  participants: string
  avatar_url: string | null
  unified_contact_id: string | null
  last_message_at: number | null
  unread_count: number
  is_pinned: number
  is_muted: number
  is_archived: number
}

// ─── Row ↔ Object Mapping ────────────────────────────────────────────────────

function rowToConversation(
  row: ConversationRow,
  lastMessage?: Message | null
): Conversation {
  return {
    id: row.id,
    protocol: row.protocol as Protocol,
    protocolConversationId: row.protocol_conversation_id,
    title: row.title,
    isGroup: row.is_group === 1,
    participants: JSON.parse(row.participants) as string[],
    avatarUrl: row.avatar_url ?? undefined,
    unifiedContactId: row.unified_contact_id ?? undefined,
    lastMessage: lastMessage ?? undefined,
    lastMessageAt: row.last_message_at ?? undefined,
    unreadCount: row.unread_count,
    isPinned: row.is_pinned === 1,
    isMuted: row.is_muted === 1,
    isArchived: row.is_archived === 1
  }
}

// ─── Upsert Conversation ────────────────────────────────────────────────────

export function upsertConversation(
  db: Database.Database,
  conversation: Omit<Conversation, 'lastMessage'>
): Conversation {
  const stmt = db.prepare(`
    INSERT INTO conversations (
      id, protocol, protocol_conversation_id, title, is_group, participants,
      avatar_url, unified_contact_id, last_message_at, unread_count,
      is_pinned, is_muted, is_archived
    ) VALUES (
      @id, @protocol, @protocol_conversation_id, @title, @is_group, @participants,
      @avatar_url, @unified_contact_id, @last_message_at, @unread_count,
      @is_pinned, @is_muted, @is_archived
    )
    ON CONFLICT(id) DO UPDATE SET
      protocol = @protocol,
      protocol_conversation_id = @protocol_conversation_id,
      title = @title,
      is_group = @is_group,
      participants = @participants,
      avatar_url = COALESCE(@avatar_url, conversations.avatar_url),
      unified_contact_id = COALESCE(@unified_contact_id, conversations.unified_contact_id),
      last_message_at = MAX(COALESCE(@last_message_at, 0), COALESCE(conversations.last_message_at, 0)),
      unread_count = @unread_count,
      is_pinned = @is_pinned,
      is_muted = @is_muted,
      is_archived = @is_archived
  `)

  stmt.run({
    id: conversation.id,
    protocol: conversation.protocol,
    protocol_conversation_id: conversation.protocolConversationId,
    title: conversation.title,
    is_group: conversation.isGroup ? 1 : 0,
    participants: JSON.stringify(conversation.participants),
    avatar_url: conversation.avatarUrl ?? null,
    unified_contact_id: conversation.unifiedContactId ?? null,
    last_message_at: conversation.lastMessageAt ?? null,
    unread_count: conversation.unreadCount,
    is_pinned: conversation.isPinned ? 1 : 0,
    is_muted: conversation.isMuted ? 1 : 0,
    is_archived: conversation.isArchived ? 1 : 0
  })

  return getConversationById(db, conversation.id)!
}

// ─── Get All Conversations (sorted by last_message_at DESC) ──────────────────

export function getConversations(
  db: Database.Database,
  includeArchived: boolean = false
): Conversation[] {
  let query: string
  if (includeArchived) {
    query = 'SELECT * FROM conversations ORDER BY is_pinned DESC, last_message_at DESC'
  } else {
    query = 'SELECT * FROM conversations WHERE is_archived = 0 ORDER BY is_pinned DESC, last_message_at DESC'
  }

  const stmt = db.prepare(query)
  const rows = stmt.all() as ConversationRow[]

  return rows.map((row) => {
    const lastMsg = getLatestMessage(db, row.id)
    return rowToConversation(row, lastMsg)
  })
}

// ─── Get Conversation by ID ──────────────────────────────────────────────────

export function getConversationById(
  db: Database.Database,
  conversationId: string
): Conversation | null {
  const stmt = db.prepare('SELECT * FROM conversations WHERE id = ?')
  const row = stmt.get(conversationId) as ConversationRow | undefined
  if (!row) return null

  const lastMsg = getLatestMessage(db, row.id)
  return rowToConversation(row, lastMsg)
}

// ─── Get Conversation by Protocol ID ─────────────────────────────────────────

export function getConversationByProtocolId(
  db: Database.Database,
  protocol: Protocol,
  protocolConversationId: string
): Conversation | null {
  const stmt = db.prepare(
    'SELECT * FROM conversations WHERE protocol = ? AND protocol_conversation_id = ?'
  )
  const row = stmt.get(protocol, protocolConversationId) as ConversationRow | undefined
  if (!row) return null

  const lastMsg = getLatestMessage(db, row.id)
  return rowToConversation(row, lastMsg)
}

// ─── Update Unread Count ─────────────────────────────────────────────────────

export function updateUnreadCount(
  db: Database.Database,
  conversationId: string,
  count: number
): boolean {
  const stmt = db.prepare('UPDATE conversations SET unread_count = ? WHERE id = ?')
  const result = stmt.run(count, conversationId)
  return result.changes > 0
}

// ─── Increment Unread Count ──────────────────────────────────────────────────

export function incrementUnreadCount(
  db: Database.Database,
  conversationId: string
): boolean {
  const stmt = db.prepare(
    'UPDATE conversations SET unread_count = unread_count + 1 WHERE id = ?'
  )
  const result = stmt.run(conversationId)
  return result.changes > 0
}

// ─── Mark Conversation Read ──────────────────────────────────────────────────

export function markConversationRead(
  db: Database.Database,
  conversationId: string
): boolean {
  const stmt = db.prepare('UPDATE conversations SET unread_count = 0 WHERE id = ?')
  const result = stmt.run(conversationId)
  return result.changes > 0
}

// ─── Pin Conversation ────────────────────────────────────────────────────────

export function pinConversation(
  db: Database.Database,
  conversationId: string,
  pinned: boolean
): boolean {
  const stmt = db.prepare('UPDATE conversations SET is_pinned = ? WHERE id = ?')
  const result = stmt.run(pinned ? 1 : 0, conversationId)
  return result.changes > 0
}

// ─── Mute Conversation ──────────────────────────────────────────────────────

export function muteConversation(
  db: Database.Database,
  conversationId: string,
  muted: boolean
): boolean {
  const stmt = db.prepare('UPDATE conversations SET is_muted = ? WHERE id = ?')
  const result = stmt.run(muted ? 1 : 0, conversationId)
  return result.changes > 0
}

// ─── Archive Conversation ────────────────────────────────────────────────────

export function archiveConversation(
  db: Database.Database,
  conversationId: string,
  archived: boolean
): boolean {
  const stmt = db.prepare('UPDATE conversations SET is_archived = ? WHERE id = ?')
  const result = stmt.run(archived ? 1 : 0, conversationId)
  return result.changes > 0
}

// ─── Update Last Message Timestamp ───────────────────────────────────────────

export function updateConversationLastMessageAt(
  db: Database.Database,
  conversationId: string,
  timestamp: number
): boolean {
  const stmt = db.prepare(
    'UPDATE conversations SET last_message_at = MAX(COALESCE(last_message_at, 0), ?) WHERE id = ?'
  )
  const result = stmt.run(timestamp, conversationId)
  return result.changes > 0
}

// ─── Delete Conversation ─────────────────────────────────────────────────────

export function deleteConversation(
  db: Database.Database,
  conversationId: string
): boolean {
  // Foreign key cascade will handle messages
  const stmt = db.prepare('DELETE FROM conversations WHERE id = ?')
  const result = stmt.run(conversationId)
  return result.changes > 0
}

// ─── Get Conversations by Protocol ───────────────────────────────────────────

export function getConversationsByProtocol(
  db: Database.Database,
  protocol: Protocol
): Conversation[] {
  const stmt = db.prepare(
    'SELECT * FROM conversations WHERE protocol = ? ORDER BY is_pinned DESC, last_message_at DESC'
  )
  const rows = stmt.all(protocol) as ConversationRow[]

  return rows.map((row) => {
    const lastMsg = getLatestMessage(db, row.id)
    return rowToConversation(row, lastMsg)
  })
}
