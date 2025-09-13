// ─── Contact CRUD Operations ─────────────────────────────────────────────────
// Unified contact management with protocol-level linking and phone-based merging

import type Database from 'better-sqlite3'
import type {
  UnifiedContact,
  ProtocolContact,
  Protocol
} from '../../shared/types'
import { v4 as uuidv4 } from 'uuid'

// ─── Row Types ───────────────────────────────────────────────────────────────

interface ContactRow {
  id: string
  display_name: string
  phone_number: string | null
  email: string | null
  avatar_url: string | null
  last_message_at: number | null
}

interface ContactProtocolRow {
  id: number
  contact_id: string
  protocol: string
  protocol_id: string
  phone_number: string | null
  username: string | null
  display_name: string
  avatar_url: string | null
}

// ─── Row ↔ Object Mapping ────────────────────────────────────────────────────

function rowToProtocolContact(row: ContactProtocolRow): ProtocolContact {
  return {
    protocolId: row.protocol_id,
    protocol: row.protocol as Protocol,
    phoneNumber: row.phone_number ?? undefined,
    username: row.username ?? undefined,
    displayName: row.display_name,
    avatarUrl: row.avatar_url ?? undefined
  }
}

function buildUnifiedContact(
  contactRow: ContactRow,
  protocolRows: ContactProtocolRow[]
): UnifiedContact {
  return {
    id: contactRow.id,
    displayName: contactRow.display_name,
    phoneNumber: contactRow.phone_number ?? undefined,
    email: contactRow.email ?? undefined,
    avatarUrl: contactRow.avatar_url ?? undefined,
    protocols: protocolRows.map(rowToProtocolContact),
    lastMessageAt: contactRow.last_message_at ?? undefined
  }
}

// ─── Upsert Unified Contact ─────────────────────────────────────────────────

export function upsertUnifiedContact(
  db: Database.Database,
  contact: Omit<UnifiedContact, 'protocols'>
): UnifiedContact {
  const stmt = db.prepare(`
    INSERT INTO contacts (id, display_name, phone_number, email, avatar_url, last_message_at)
    VALUES (@id, @display_name, @phone_number, @email, @avatar_url, @last_message_at)
    ON CONFLICT(id) DO UPDATE SET
      display_name = COALESCE(@display_name, contacts.display_name),
      phone_number = COALESCE(@phone_number, contacts.phone_number),
      email = COALESCE(@email, contacts.email),
      avatar_url = COALESCE(@avatar_url, contacts.avatar_url),
      last_message_at = MAX(COALESCE(@last_message_at, 0), COALESCE(contacts.last_message_at, 0))
  `)

  stmt.run({
    id: contact.id,
    display_name: contact.displayName,
    phone_number: contact.phoneNumber ?? null,
    email: contact.email ?? null,
    avatar_url: contact.avatarUrl ?? null,
    last_message_at: contact.lastMessageAt ?? null
  })

  return getContactById(db, contact.id)!
}

// ─── Get All Contacts ────────────────────────────────────────────────────────

export function getContacts(db: Database.Database): UnifiedContact[] {
  const contactStmt = db.prepare(
    'SELECT * FROM contacts ORDER BY COALESCE(last_message_at, 0) DESC, display_name ASC'
  )
  const protocolStmt = db.prepare(
    'SELECT * FROM contact_protocols WHERE contact_id = ?'
  )

  const contactRows = contactStmt.all() as ContactRow[]

  return contactRows.map((row) => {
    const protocolRows = protocolStmt.all(row.id) as ContactProtocolRow[]
    return buildUnifiedContact(row, protocolRows)
  })
}

// ─── Get Contact by ID ───────────────────────────────────────────────────────

export function getContactById(
  db: Database.Database,
  contactId: string
): UnifiedContact | null {
  const contactStmt = db.prepare('SELECT * FROM contacts WHERE id = ?')
  const protocolStmt = db.prepare(
    'SELECT * FROM contact_protocols WHERE contact_id = ?'
  )

  const contactRow = contactStmt.get(contactId) as ContactRow | undefined
  if (!contactRow) return null

  const protocolRows = protocolStmt.all(contactId) as ContactProtocolRow[]
  return buildUnifiedContact(contactRow, protocolRows)
}

// ─── Search Contacts ─────────────────────────────────────────────────────────

export function searchContacts(
  db: Database.Database,
  query: string
): UnifiedContact[] {
  const searchPattern = `%${query}%`

  // Search across unified contacts and protocol contacts
  const stmt = db.prepare(`
    SELECT DISTINCT c.* FROM contacts c
    LEFT JOIN contact_protocols cp ON c.id = cp.contact_id
    WHERE c.display_name LIKE ?
       OR c.phone_number LIKE ?
       OR c.email LIKE ?
       OR cp.display_name LIKE ?
       OR cp.phone_number LIKE ?
       OR cp.username LIKE ?
    ORDER BY COALESCE(c.last_message_at, 0) DESC, c.display_name ASC
  `)

  const protocolStmt = db.prepare(
    'SELECT * FROM contact_protocols WHERE contact_id = ?'
  )

  const contactRows = stmt.all(
    searchPattern, searchPattern, searchPattern,
    searchPattern, searchPattern, searchPattern
  ) as ContactRow[]

  return contactRows.map((row) => {
    const protocolRows = protocolStmt.all(row.id) as ContactProtocolRow[]
    return buildUnifiedContact(row, protocolRows)
  })
}

// ─── Link Protocol Contact ───────────────────────────────────────────────────
// Merges into existing unified contact if phone number matches, otherwise creates new

export function linkProtocolContact(
  db: Database.Database,
  protocolContact: ProtocolContact,
  existingContactId?: string
): UnifiedContact {
  const linkTransaction = db.transaction(() => {
    let contactId = existingContactId

    // If no explicit contact ID, try to find by phone number
    if (!contactId && protocolContact.phoneNumber) {
      // Check if phone number exists in unified contacts
      const existingByPhone = db.prepare(
        'SELECT id FROM contacts WHERE phone_number = ?'
      ).get(protocolContact.phoneNumber) as { id: string } | undefined

      if (existingByPhone) {
        contactId = existingByPhone.id
      } else {
        // Check if phone number exists in any protocol contact
        const existingProtocol = db.prepare(
          'SELECT contact_id FROM contact_protocols WHERE phone_number = ?'
        ).get(protocolContact.phoneNumber) as { contact_id: string } | undefined

        if (existingProtocol) {
          contactId = existingProtocol.contact_id
        }
      }
    }

    // If still no contact ID, check if protocol contact already linked
    if (!contactId) {
      const existingLink = db.prepare(
        'SELECT contact_id FROM contact_protocols WHERE protocol = ? AND protocol_id = ?'
      ).get(protocolContact.protocol, protocolContact.protocolId) as { contact_id: string } | undefined

      if (existingLink) {
        contactId = existingLink.contact_id
      }
    }

    // Create new unified contact if no match found
    if (!contactId) {
      contactId = uuidv4()
      db.prepare(`
        INSERT INTO contacts (id, display_name, phone_number, avatar_url)
        VALUES (?, ?, ?, ?)
      `).run(
        contactId,
        protocolContact.displayName,
        protocolContact.phoneNumber ?? null,
        protocolContact.avatarUrl ?? null
      )
    }

    // Upsert the protocol contact link
    db.prepare(`
      INSERT INTO contact_protocols (
        contact_id, protocol, protocol_id, phone_number, username, display_name, avatar_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(protocol, protocol_id) DO UPDATE SET
        contact_id = ?,
        phone_number = COALESCE(?, contact_protocols.phone_number),
        username = COALESCE(?, contact_protocols.username),
        display_name = ?,
        avatar_url = COALESCE(?, contact_protocols.avatar_url)
    `).run(
      contactId,
      protocolContact.protocol,
      protocolContact.protocolId,
      protocolContact.phoneNumber ?? null,
      protocolContact.username ?? null,
      protocolContact.displayName,
      protocolContact.avatarUrl ?? null,
      // ON CONFLICT params
      contactId,
      protocolContact.phoneNumber ?? null,
      protocolContact.username ?? null,
      protocolContact.displayName,
      protocolContact.avatarUrl ?? null
    )

    return contactId
  })

  const finalContactId = linkTransaction()
  return getContactById(db, finalContactId)!
}

// ─── Get Contact by Protocol ID ──────────────────────────────────────────────

export function getContactByProtocolId(
  db: Database.Database,
  protocol: Protocol,
  protocolId: string
): UnifiedContact | null {
  const stmt = db.prepare(
    'SELECT contact_id FROM contact_protocols WHERE protocol = ? AND protocol_id = ?'
  )
  const row = stmt.get(protocol, protocolId) as { contact_id: string } | undefined

  if (!row) return null
  return getContactById(db, row.contact_id)
}

// ─── Update Contact Last Message Time ────────────────────────────────────────

export function updateContactLastMessageAt(
  db: Database.Database,
  contactId: string,
  timestamp: number
): boolean {
  const stmt = db.prepare(`
    UPDATE contacts SET last_message_at = MAX(COALESCE(last_message_at, 0), ?)
    WHERE id = ?
  `)
  const result = stmt.run(timestamp, contactId)
  return result.changes > 0
}

// ─── Delete Contact ──────────────────────────────────────────────────────────

export function deleteContact(db: Database.Database, contactId: string): boolean {
  // Foreign key cascade will handle contact_protocols
  const stmt = db.prepare('DELETE FROM contacts WHERE id = ?')
  const result = stmt.run(contactId)
  return result.changes > 0
}

// ─── Unlink Protocol Contact ─────────────────────────────────────────────────

export function unlinkProtocolContact(
  db: Database.Database,
  protocol: Protocol,
  protocolId: string
): boolean {
  const stmt = db.prepare(
    'DELETE FROM contact_protocols WHERE protocol = ? AND protocol_id = ?'
  )
  const result = stmt.run(protocol, protocolId)
  return result.changes > 0
}
