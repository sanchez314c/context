// ─── Protocol Identifiers ───────────────────────────────────────────────────

export enum Protocol {
  iMessage = 'imessage',
  WhatsApp = 'whatsapp',
  Telegram = 'telegram',
  Signal = 'signal',
  Messenger = 'messenger'
}

export const PROTOCOL_LABELS: Record<Protocol, string> = {
  [Protocol.iMessage]: 'iMessage',
  [Protocol.WhatsApp]: 'WhatsApp',
  [Protocol.Telegram]: 'Telegram',
  [Protocol.Signal]: 'Signal',
  [Protocol.Messenger]: 'Messenger'
}

export const PROTOCOL_COLORS: Record<Protocol, string> = {
  [Protocol.iMessage]: '#34d399',
  [Protocol.WhatsApp]: '#25d366',
  [Protocol.Telegram]: '#2aabee',
  [Protocol.Signal]: '#3a76f0',
  [Protocol.Messenger]: '#0084ff'
}

// ─── Account / Auth ─────────────────────────────────────────────────────────

export type AccountStatus = 'disconnected' | 'connecting' | 'connected' | 'error'

export interface ProtocolAccount {
  id: string
  protocol: Protocol
  displayName: string
  phoneNumber?: string
  username?: string
  avatarUrl?: string
  status: AccountStatus
  lastConnected?: number
  config: Record<string, unknown>
}

// ─── Contacts ───────────────────────────────────────────────────────────────

export interface ProtocolContact {
  protocolId: string
  protocol: Protocol
  phoneNumber?: string
  username?: string
  displayName: string
  avatarUrl?: string
}

export interface UnifiedContact {
  id: string
  displayName: string
  phoneNumber?: string
  email?: string
  avatarUrl?: string
  protocols: ProtocolContact[]
  lastMessageAt?: number
}

// ─── Conversations ──────────────────────────────────────────────────────────

export interface Conversation {
  id: string
  protocol: Protocol
  protocolConversationId: string
  title: string
  isGroup: boolean
  participants: string[]
  avatarUrl?: string
  unifiedContactId?: string
  lastMessage?: Message
  lastMessageAt?: number
  unreadCount: number
  isPinned: boolean
  isMuted: boolean
  isArchived: boolean
}

// ─── Messages ───────────────────────────────────────────────────────────────

export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed'
export type MessageType = 'text' | 'image' | 'video' | 'audio' | 'file' | 'sticker' | 'location' | 'contact' | 'system'

export interface MessageAttachment {
  id: string
  type: 'image' | 'video' | 'audio' | 'file'
  url: string
  localPath?: string
  fileName: string
  mimeType: string
  size: number
  width?: number
  height?: number
  duration?: number
  thumbnail?: string
}

export interface MessageReaction {
  emoji: string
  senderId: string
  senderName: string
  timestamp: number
}

export interface Message {
  id: string
  conversationId: string
  protocol: Protocol
  protocolMessageId: string
  senderId: string
  senderName: string
  isOutgoing: boolean
  type: MessageType
  text?: string
  attachments: MessageAttachment[]
  reactions: MessageReaction[]
  replyToId?: string
  status: MessageStatus
  timestamp: number
  editedAt?: number
  isDeleted: boolean
}

// ─── IPC Channel Types ──────────────────────────────────────────────────────

export interface SendMessagePayload {
  conversationId: string
  protocol: Protocol
  text?: string
  attachments?: string[]
  replyToId?: string
}

export interface ConnectAccountPayload {
  protocol: Protocol
  config: Record<string, unknown>
}

export interface IPCChannels {
  // Accounts
  'account:connect': (payload: ConnectAccountPayload) => Promise<ProtocolAccount>
  'account:disconnect': (protocol: Protocol) => Promise<void>
  'account:list': () => Promise<ProtocolAccount[]>
  'account:status': (protocol: Protocol) => AccountStatus

  // Conversations
  'conversation:list': () => Promise<Conversation[]>
  'conversation:messages': (conversationId: string, before?: number, limit?: number) => Promise<Message[]>
  'conversation:markRead': (conversationId: string) => Promise<void>
  'conversation:pin': (conversationId: string, pinned: boolean) => Promise<void>
  'conversation:mute': (conversationId: string, muted: boolean) => Promise<void>
  'conversation:archive': (conversationId: string, archived: boolean) => Promise<void>

  // Messages
  'message:send': (payload: SendMessagePayload) => Promise<Message>
  'message:delete': (messageId: string) => Promise<void>
  'message:react': (messageId: string, emoji: string) => Promise<void>

  // Contacts
  'contact:list': () => Promise<UnifiedContact[]>
  'contact:search': (query: string) => Promise<UnifiedContact[]>
  'contact:sync': () => Promise<void>

  // App
  'app:getSettings': () => Promise<AppSettings>
  'app:updateSettings': (settings: Partial<AppSettings>) => Promise<void>
  'app:quit': () => void
}

// ─── Events (main → renderer) ───────────────────────────────────────────────

export interface AppEvents {
  'new-message': Message
  'message-updated': Message
  'message-deleted': { messageId: string; conversationId: string }
  'conversation-updated': Conversation
  'account-status-changed': { protocol: Protocol; status: AccountStatus; error?: string }
  'contact-updated': UnifiedContact
  'qr-code': { protocol: Protocol; qrData: string }
  'auth-code-required': { protocol: Protocol; phoneNumber: string }
}

// ─── Settings ───────────────────────────────────────────────────────────────

export interface AppSettings {
  theme: 'dark' | 'light' | 'system'
  notifications: boolean
  notificationSound: boolean
  startMinimized: boolean
  closeToTray: boolean
  fontSize: number
  language: string
  accounts: Record<Protocol, Record<string, unknown>>
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  notifications: true,
  notificationSound: true,
  startMinimized: false,
  closeToTray: true,
  fontSize: 14,
  language: 'en',
  accounts: {
    [Protocol.iMessage]: {},
    [Protocol.WhatsApp]: {},
    [Protocol.Telegram]: {},
    [Protocol.Signal]: {},
    [Protocol.Messenger]: {}
  }
}
