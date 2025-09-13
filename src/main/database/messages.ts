// ─── Message CRUD Operations ─────────────────────────────────────────────────
// Handles message storage with JSON serialization for attachments and reactions

import type Database from 'better-sqlite3'
import type {
  Message,
  MessageAttachment,
  MessageReaction,
  MessageStatus,
  MessageType,
  Protocol
} from '../../shared/types'

// ─── Row ↔ Object Mapping ────────────────────────────────────────────────────

interface MessageRow {
  id: string
  conversation_id: string
  protocol: string
  protocol_message_id: string | null
  sender_id: string
  sender_name: string
  is_outgoing: number
  type: string
  text: string | null
  attachments: string
  reactions: string
  reply_to_id: string | null
  status: string
  timestamp: number
  edited_at: number | null
  is_deleted: number
}

function rowToMessage(row: MessageRow): Message {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    protocol: row.protocol as Protocol,
    protocolMessageId: row.protocol_message_id ?? '',
    senderId: row.sender_id,
    senderName: row.sender_name,
    isOutgoing: row.is_outgoing === 1,
    type: row.type as MessageType,
    text: row.text ?? undefined,
    attachments: JSON.parse(row.attachments) as MessageAttachment[],
    reactions: JSON.parse(row.reactions) as MessageReaction[],
    replyToId: row.reply_to_id ?? undefined,
    status: row.status as MessageStatus,
    timestamp: row.timestamp,
    editedAt: row.edited_at ?? undefined,
    isDeleted: row.is_deleted === 1
  }
}

// ─── Insert Message ──────────────────────────────────────────────────────────

export function insertMessage(db: Database.Database, message: Message): Message {
  const stmt = db.prepare(`
    INSERT INTO messages (
      id, conversation_id, protocol, protocol_message_id, sender_id, sender_name,
      is_outgoing, type, text, attachments, reactions, reply_to_id, status,
      timestamp, edited_at, is_deleted
    ) VALUES (
      @id, @conversation_id, @protocol, @protocol_message_id, @sender_id, @sender_name,
      @is_outgoing, @type, @text, @attachments, @reactions, @reply_to_id, @status,
      @timestamp, @edited_at, @is_deleted
    )
  `)

  stmt.run({
    id: message.id,
    conversation_id: message.conversationId,
    protocol: message.protocol,
    protocol_message_id: message.protocolMessageId || null,
    sender_id: message.senderId,
    sender_name: message.senderName,
    is_outgoing: message.isOutgoing ? 1 : 0,
    type: message.type,
    text: message.text ?? null,
    attachments: JSON.stringify(message.attachments),
    reactions: JSON.stringify(message.reactions),
    reply_to_id: message.replyToId ?? null,
    status: message.status,
    timestamp: message.timestamp,
    edited_at: message.editedAt ?? null,
    is_deleted: message.isDeleted ? 1 : 0
  })

  return message
}

// ─── Get Messages (paginated) ────────────────────────────────────────────────

export function getMessages(
  db: Database.Database,
  conversationId: string,
  before?: number,
  limit: number = 50
): Message[] {
  let stmt: Database.Statement

  if (before !== undefined) {
    stmt = db.prepare(`
      SELECT * FROM messages
      WHERE conversation_id = ? AND timestamp < ? AND is_deleted = 0
      ORDER BY timestamp DESC
      LIMIT ?
    `)
    const rows = stmt.all(conversationId, before, limit) as MessageRow[]
    return rows.map(rowToMessage).reverse()
  } else {
    stmt = db.prepare(`
      SELECT * FROM messages
      WHERE conversation_id = ? AND is_deleted = 0
      ORDER BY timestamp DESC
      LIMIT ?
    `)
    const rows = stmt.all(conversationId, limit) as MessageRow[]
    return rows.map(rowToMessage).reverse()
  }
}

// ─── Get Single Message ──────────────────────────────────────────────────────

export function getMessageById(db: Database.Database, messageId: string): Message | null {
  const stmt = db.prepare('SELECT * FROM messages WHERE id = ?')
  const row = stmt.get(messageId) as MessageRow | undefined
  return row ? rowToMessage(row) : null
}

// ─── Get Message by Protocol ID ──────────────────────────────────────────────

export function getMessageByProtocolId(
  db: Database.Database,
  protocol: Protocol,
  protocolMessageId: string
): Message | null {
  const stmt = db.prepare(
    'SELECT * FROM messages WHERE protocol = ? AND protocol_message_id = ?'
  )
  const row = stmt.get(protocol, protocolMessageId) as MessageRow | undefined
  return row ? rowToMessage(row) : null
}

// ─── Update Message Status ───────────────────────────────────────────────────

export function updateMessageStatus(
  db: Database.Database,
  messageId: string,
  status: MessageStatus
): boolean {
  const stmt = db.prepare('UPDATE messages SET status = ? WHERE id = ?')
  const result = stmt.run(status, messageId)
  return result.changes > 0
}

// ─── Update Message Text (edit) ──────────────────────────────────────────────

export function updateMessageText(
  db: Database.Database,
  messageId: string,
  text: string
): boolean {
  const stmt = db.prepare('UPDATE messages SET text = ?, edited_at = ? WHERE id = ?')
  const result = stmt.run(text, Date.now(), messageId)
  return result.changes > 0
}

// ─── Delete Message (soft delete) ────────────────────────────────────────────

export function deleteMessage(db: Database.Database, messageId: string): boolean {
  const stmt = db.prepare('UPDATE messages SET is_deleted = 1 WHERE id = ?')
  const result = stmt.run(messageId)
  return result.changes > 0
}

// ─── Add Reaction ────────────────────────────────────────────────────────────

export function addReaction(
  db: Database.Database,
  messageId: string,
  reaction: MessageReaction
): boolean {
  const msg = getMessageById(db, messageId)
  if (!msg) return false

  // Remove existing reaction from same sender, then add new one
  const reactions = msg.reactions.filter(
    (r) => !(r.senderId === reaction.senderId && r.emoji === reaction.emoji)
  )
  reactions.push(reaction)

  const stmt = db.prepare('UPDATE messages SET reactions = ? WHERE id = ?')
  const result = stmt.run(JSON.stringify(reactions), messageId)
  return result.changes > 0
}

// ─── Remove Reaction ─────────────────────────────────────────────────────────

export function removeReaction(
  db: Database.Database,
  messageId: string,
  senderId: string,
  emoji: string
): boolean {
  const msg = getMessageById(db, messageId)
  if (!msg) return false

  const reactions = msg.reactions.filter(
    (r) => !(r.senderId === senderId && r.emoji === emoji)
  )

  const stmt = db.prepare('UPDATE messages SET reactions = ? WHERE id = ?')
  const result = stmt.run(JSON.stringify(reactions), messageId)
  return result.changes > 0
}

// ─── Get Latest Message for Conversation ─────────────────────────────────────

export function getLatestMessage(
  db: Database.Database,
  conversationId: string
): Message | null {
  const stmt = db.prepare(`
    SELECT * FROM messages
    WHERE conversation_id = ? AND is_deleted = 0
    ORDER BY timestamp DESC
    LIMIT 1
  `)
  const row = stmt.get(conversationId) as MessageRow | undefined
  return row ? rowToMessage(row) : null
}

// ─── Count Messages in Conversation ──────────────────────────────────────────

export function countMessages(db: Database.Database, conversationId: string): number {
  const stmt = db.prepare(
    'SELECT COUNT(*) as count FROM messages WHERE conversation_id = ? AND is_deleted = 0'
  )
  const row = stmt.get(conversationId) as { count: number }
  return row.count
}
