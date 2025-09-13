// ─── Account CRUD Operations ─────────────────────────────────────────────────
// Protocol account management with JSON-serialized config

import type Database from 'better-sqlite3'
import type {
  ProtocolAccount,
  AccountStatus,
  Protocol
} from '../../shared/types'

// ─── Row Type ────────────────────────────────────────────────────────────────

interface AccountRow {
  id: string
  protocol: string
  display_name: string
  phone_number: string | null
  username: string | null
  avatar_url: string | null
  status: string
  last_connected: number | null
  config: string
}

// ─── Row ↔ Object Mapping ────────────────────────────────────────────────────

function rowToAccount(row: AccountRow): ProtocolAccount {
  return {
    id: row.id,
    protocol: row.protocol as Protocol,
    displayName: row.display_name,
    phoneNumber: row.phone_number ?? undefined,
    username: row.username ?? undefined,
    avatarUrl: row.avatar_url ?? undefined,
    status: row.status as AccountStatus,
    lastConnected: row.last_connected ?? undefined,
    config: JSON.parse(row.config) as Record<string, unknown>
  }
}

// ─── Upsert Account ─────────────────────────────────────────────────────────

export function upsertAccount(
  db: Database.Database,
  account: ProtocolAccount
): ProtocolAccount {
  const stmt = db.prepare(`
    INSERT INTO accounts (
      id, protocol, display_name, phone_number, username, avatar_url,
      status, last_connected, config
    ) VALUES (
      @id, @protocol, @display_name, @phone_number, @username, @avatar_url,
      @status, @last_connected, @config
    )
    ON CONFLICT(id) DO UPDATE SET
      protocol = @protocol,
      display_name = @display_name,
      phone_number = COALESCE(@phone_number, accounts.phone_number),
      username = COALESCE(@username, accounts.username),
      avatar_url = COALESCE(@avatar_url, accounts.avatar_url),
      status = @status,
      last_connected = @last_connected,
      config = @config
  `)

  stmt.run({
    id: account.id,
    protocol: account.protocol,
    display_name: account.displayName,
    phone_number: account.phoneNumber ?? null,
    username: account.username ?? null,
    avatar_url: account.avatarUrl ?? null,
    status: account.status,
    last_connected: account.lastConnected ?? null,
    config: JSON.stringify(account.config)
  })

  return getAccountById(db, account.id)!
}

// ─── Get All Accounts ────────────────────────────────────────────────────────

export function getAccounts(db: Database.Database): ProtocolAccount[] {
  const stmt = db.prepare('SELECT * FROM accounts ORDER BY protocol ASC')
  const rows = stmt.all() as AccountRow[]
  return rows.map(rowToAccount)
}

// ─── Get Account by ID ──────────────────────────────────────────────────────

export function getAccountById(
  db: Database.Database,
  accountId: string
): ProtocolAccount | null {
  const stmt = db.prepare('SELECT * FROM accounts WHERE id = ?')
  const row = stmt.get(accountId) as AccountRow | undefined
  return row ? rowToAccount(row) : null
}

// ─── Get Account by Protocol ─────────────────────────────────────────────────

export function getAccountByProtocol(
  db: Database.Database,
  protocol: Protocol
): ProtocolAccount | null {
  const stmt = db.prepare('SELECT * FROM accounts WHERE protocol = ? LIMIT 1')
  const row = stmt.get(protocol) as AccountRow | undefined
  return row ? rowToAccount(row) : null
}

// ─── Update Account Status ───────────────────────────────────────────────────

export function updateAccountStatus(
  db: Database.Database,
  accountId: string,
  status: AccountStatus
): boolean {
  const params: Record<string, unknown> = { status, id: accountId }

  let query: string
  if (status === 'connected') {
    query = 'UPDATE accounts SET status = @status, last_connected = @last_connected WHERE id = @id'
    params.last_connected = Date.now()
  } else {
    query = 'UPDATE accounts SET status = @status WHERE id = @id'
  }

  const stmt = db.prepare(query)
  const result = stmt.run(params)
  return result.changes > 0
}

// ─── Update Account Config ───────────────────────────────────────────────────

export function updateAccountConfig(
  db: Database.Database,
  accountId: string,
  config: Record<string, unknown>
): boolean {
  const stmt = db.prepare('UPDATE accounts SET config = ? WHERE id = ?')
  const result = stmt.run(JSON.stringify(config), accountId)
  return result.changes > 0
}

// ─── Delete Account ──────────────────────────────────────────────────────────

export function deleteAccount(
  db: Database.Database,
  accountId: string
): boolean {
  const stmt = db.prepare('DELETE FROM accounts WHERE id = ?')
  const result = stmt.run(accountId)
  return result.changes > 0
}

// ─── Delete Account by Protocol ──────────────────────────────────────────────

export function deleteAccountByProtocol(
  db: Database.Database,
  protocol: Protocol
): boolean {
  const stmt = db.prepare('DELETE FROM accounts WHERE protocol = ?')
  const result = stmt.run(protocol)
  return result.changes > 0
}
