import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  WASocket,
  proto,
  Chat,
  Contact
} from '@whiskeysockets/baileys'
import { Boom } from '@hapi/boom'
import { v4 as uuidv4 } from 'uuid'
import { app } from 'electron'
import * as path from 'path'
import {
  Protocol,
  Message,
  Conversation,
  UnifiedContact,
  MessageType,
  MessageAttachment
} from '../../shared/types'
import { BaseProvider } from './base'

export class WhatsAppProvider extends BaseProvider {
  protocol = Protocol.WhatsApp

  private socket: WASocket | null = null
  private connected = false
  private authDir = ''
  private saveCreds: (() => Promise<void>) | null = null

  // Local caches populated from Baileys events
  private chatCache: Map<string, Chat> = new Map()
  private contactCache: Map<string, Contact> = new Map()

  // ── Connection ─────────────────────────────────────────────────────────

  async connect(config: Record<string, unknown>): Promise<void> {
    this.authDir =
      (config.authDir as string) ||
      path.join(app.getPath('userData'), 'whatsapp-auth')

    this.emitStatus('connecting')

    try {
      const { state, saveCreds } = await useMultiFileAuthState(this.authDir)
      this.saveCreds = saveCreds

      this.socket = makeWASocket({
        auth: state,
        printQRInTerminal: false
      })

      this.bindSocketEvents()

      console.log('[whatsapp] Socket created, waiting for connection...')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      console.error('[whatsapp] Connection failed:', message)
      this.connected = false
      this.emitStatus('error', message)
      throw err
    }
  }

  async disconnect(): Promise<void> {
    if (this.socket) {
      try {
        await this.socket.logout()
      } catch (err: unknown) {
        // logout may throw if already disconnected
        console.warn('[whatsapp] Logout warning:', err)
      }
      try {
        this.socket.end(undefined)
      } catch {
        // end may throw
      }
      this.socket = null
      this.connected = false
      this.emitStatus('disconnected')
    }
  }

  isConnected(): boolean {
    return this.connected
  }

  // ── Socket Event Binding ───────────────────────────────────────────────

  private bindSocketEvents(): void {
    if (!this.socket) return

    // Connection state updates
    this.socket.ev.on('connection.update', (update) => {
      this.handleConnectionUpdate(update)
    })

    // Credential persistence
    this.socket.ev.on('creds.update', () => {
      if (this.saveCreds) {
        this.saveCreds().catch((err) => {
          console.error('[whatsapp] Failed to save credentials:', err)
        })
      }
    })

    // Incoming messages
    this.socket.ev.on('messages.upsert', (upsert) => {
      if (upsert.type !== 'notify') return
      for (const waMsg of upsert.messages) {
        try {
          const mapped = this.mapWAMessage(waMsg)
          if (mapped) {
            this.emitMessage(mapped)
          }
        } catch (err: unknown) {
          console.error('[whatsapp] Error mapping incoming message:', err)
        }
      }
    })

    // Chat upserts — maintain local chat list
    this.socket.ev.on('chats.upsert', (chats) => {
      for (const chat of chats) {
        if (chat.id) {
          this.chatCache.set(chat.id, chat)
        }
      }
    })

    // Chat updates
    this.socket.ev.on('chats.update', (updates) => {
      for (const update of updates) {
        if (update.id) {
          const existing = this.chatCache.get(update.id)
          if (existing) {
            this.chatCache.set(update.id, { ...existing, ...update })
          } else {
            this.chatCache.set(update.id, update as Chat)
          }
        }
      }
    })

    // Contact upserts
    this.socket.ev.on('contacts.upsert', (contacts) => {
      for (const contact of contacts) {
        if (contact.id) {
          this.contactCache.set(contact.id, contact)
        }
      }
    })

    // History sync — populate caches on initial connection
    this.socket.ev.on('messaging-history.set', ({ chats, contacts }) => {
      for (const chat of chats) {
        if (chat.id) {
          this.chatCache.set(chat.id, chat)
        }
      }
      for (const contact of contacts) {
        if (contact.id) {
          this.contactCache.set(contact.id, contact)
        }
      }
    })
  }

  private handleConnectionUpdate(
    update: Partial<{
      connection: 'open' | 'connecting' | 'close'
      lastDisconnect?: { error: Boom | Error | undefined; date: Date }
      isNewLogin?: boolean
      qr?: string
    }>
  ): void {
    const { connection, lastDisconnect, qr } = update

    // QR code for pairing
    if (qr) {
      this.emitQRCode(qr)
    }

    if (connection === 'open') {
      this.connected = true
      this.emitStatus('connected')
      console.log('[whatsapp] Connected successfully')
    } else if (connection === 'close') {
      this.connected = false

      const statusCode =
        lastDisconnect?.error instanceof Boom
          ? lastDisconnect.error.output?.statusCode
          : undefined

      const shouldReconnect = statusCode !== DisconnectReason.loggedOut

      if (shouldReconnect) {
        console.log(
          '[whatsapp] Connection closed (code=' + statusCode + '), reconnecting...'
        )
        this.emitStatus('connecting', 'Reconnecting after disconnect')
        // Re-initiate connection
        this.connect({ authDir: this.authDir }).catch((err) => {
          console.error('[whatsapp] Reconnection failed:', err)
          this.emitStatus('error', 'Reconnection failed: ' + String(err))
        })
      } else {
        console.log('[whatsapp] Logged out by server, not reconnecting')
        this.emitStatus('disconnected')
      }
    } else if (connection === 'connecting') {
      this.emitStatus('connecting')
    }
  }

  // ── Send Message ───────────────────────────────────────────────────────

  async sendMessage(
    conversationId: string,
    text?: string,
    _attachments?: string[],
    replyToId?: string
  ): Promise<Message> {
    if (!this.socket) throw new Error('WhatsApp socket not connected')

    try {
      const jid = this.normalizeJid(conversationId)

      const result = await this.socket.sendMessage(jid, { text: text ?? '' }, {
        quoted: replyToId ? await this.findQuotedMessage(jid, replyToId) : undefined
      })

      const meJid = this.socket.user?.id ?? 'self'
      const meName = this.socket.user?.name ?? 'Me'

      return this.mapToMessage({
        protocolMessageId: result?.key?.id ?? uuidv4(),
        conversationId: jid,
        senderId: meJid,
        senderName: meName,
        isOutgoing: true,
        text: text ?? '',
        status: 'sent',
        timestamp: Date.now()
      })
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      console.error('[whatsapp] sendMessage failed:', message)
      throw err
    }
  }

  // ── Get Conversations ──────────────────────────────────────────────────

  async getConversations(): Promise<Conversation[]> {
    const conversations: Conversation[] = []

    for (const [jid, chat] of this.chatCache) {
      const contact = this.contactCache.get(jid)
      const isGroup = jid.endsWith('@g.us')
      const chatName = chat.name ?? chat.displayName ?? null
      const title =
        chatName ??
        contact?.name ??
        contact?.notify ??
        contact?.verifiedName ??
        jid.replace('@s.whatsapp.net', '').replace('@g.us', '')

      conversations.push({
        id: uuidv4(),
        protocol: Protocol.WhatsApp,
        protocolConversationId: jid,
        title,
        isGroup,
        participants: [],
        avatarUrl: contact?.imgUrl ?? undefined,
        lastMessage: undefined,
        lastMessageAt: chat.lastMessageRecvTimestamp
          ? chat.lastMessageRecvTimestamp * 1000
          : undefined,
        unreadCount: chat.unreadCount ?? 0,
        isPinned: (chat.pinned ?? 0) > 0,
        isMuted: (chat.muteEndTime != null) && (Number(chat.muteEndTime) > 0),
        isArchived: chat.archived ?? false
      })
    }

    // Sort by last message time, most recent first
    conversations.sort((a, b) => (b.lastMessageAt ?? 0) - (a.lastMessageAt ?? 0))

    return conversations
  }

  // ── Get Messages ───────────────────────────────────────────────────────

  async getMessages(
    _conversationId: string,
    _before?: number,
    _limit?: number
  ): Promise<Message[]> {
    // Baileys does not provide a direct fetchMessageHistory equivalent
    // that returns messages from a conversation. Messages are obtained
    // through the messages.upsert event during history sync.
    // For now, return an empty array — the real-time message handler
    // populates the message store via emitMessage, and the database
    // layer in the app will cache messages for retrieval.
    console.warn(
      '[whatsapp] getMessages: Baileys does not support on-demand message fetch. Messages arrive via events.'
    )
    return []
  }

  // ── Sync Contacts ──────────────────────────────────────────────────────

  async syncContacts(): Promise<UnifiedContact[]> {
    const contacts: UnifiedContact[] = []

    for (const [jid, contact] of this.contactCache) {
      // Skip groups and status broadcast
      if (jid.endsWith('@g.us') || jid === 'status@broadcast') continue

      const displayName =
        contact.name ?? contact.notify ?? contact.verifiedName ?? jid.replace('@s.whatsapp.net', '')

      const phoneNumber = jid.replace('@s.whatsapp.net', '').replace('@lid', '')

      contacts.push({
        id: uuidv4(),
        displayName,
        phoneNumber: phoneNumber.includes('+') ? phoneNumber : '+' + phoneNumber,
        avatarUrl: contact.imgUrl ?? undefined,
        protocols: [
          {
            protocolId: jid,
            protocol: Protocol.WhatsApp,
            phoneNumber,
            displayName,
            avatarUrl: contact.imgUrl ?? undefined
          }
        ]
      })
    }

    return contacts
  }

  // ── Internal Mapping ───────────────────────────────────────────────────

  private mapWAMessage(waMsg: proto.IWebMessageInfo): Message | null {
    if (!waMsg.key || !waMsg.message) return null

    const jid = waMsg.key.remoteJid ?? 'unknown'
    const isOutgoing = waMsg.key.fromMe ?? false
    const senderId = isOutgoing
      ? (this.socket?.user?.id ?? 'self')
      : (waMsg.key.participant ?? waMsg.key.remoteJid ?? 'unknown')

    const contact = this.contactCache.get(senderId)
    const senderName = isOutgoing
      ? (this.socket?.user?.name ?? 'Me')
      : (contact?.name ?? contact?.notify ?? senderId.replace('@s.whatsapp.net', ''))

    const { text, type, attachments } = this.extractMessageContent(waMsg.message)

    const timestamp = waMsg.messageTimestamp
      ? typeof waMsg.messageTimestamp === 'number'
        ? waMsg.messageTimestamp * 1000
        : Number(waMsg.messageTimestamp) * 1000
      : Date.now()

    // Map WhatsApp message status
    let status: 'sending' | 'sent' | 'delivered' | 'read' | 'failed' = 'sent'
    if (waMsg.status === proto.WebMessageInfo.Status.PENDING) status = 'sending'
    else if (waMsg.status === proto.WebMessageInfo.Status.SERVER_ACK) status = 'sent'
    else if (waMsg.status === proto.WebMessageInfo.Status.DELIVERY_ACK) status = 'delivered'
    else if (waMsg.status === proto.WebMessageInfo.Status.READ) status = 'read'
    else if (waMsg.status === proto.WebMessageInfo.Status.ERROR) status = 'failed'

    const replyToId =
      waMsg.message?.extendedTextMessage?.contextInfo?.stanzaId ??
      undefined

    return this.mapToMessage({
      protocolMessageId: waMsg.key.id ?? uuidv4(),
      conversationId: jid,
      senderId,
      senderName,
      isOutgoing,
      text,
      type,
      attachments,
      replyToId,
      status,
      timestamp
    })
  }

  private extractMessageContent(msg: proto.IMessage): {
    text: string | undefined
    type: MessageType
    attachments: MessageAttachment[]
  } {
    const attachments: MessageAttachment[] = []
    let text: string | undefined
    let type: MessageType = 'text'

    if (msg.conversation) {
      text = msg.conversation
      type = 'text'
    } else if (msg.extendedTextMessage) {
      text = msg.extendedTextMessage.text ?? undefined
      type = 'text'
    } else if (msg.imageMessage) {
      type = 'image'
      text = msg.imageMessage.caption ?? undefined
      attachments.push({
        id: uuidv4(),
        type: 'image',
        url: msg.imageMessage.url ?? '',
        fileName: 'image.jpg',
        mimeType: msg.imageMessage.mimetype ?? 'image/jpeg',
        size: msg.imageMessage.fileLength
          ? Number(msg.imageMessage.fileLength)
          : 0,
        width: msg.imageMessage.width ?? undefined,
        height: msg.imageMessage.height ?? undefined
      })
    } else if (msg.videoMessage) {
      type = 'video'
      text = msg.videoMessage.caption ?? undefined
      attachments.push({
        id: uuidv4(),
        type: 'video',
        url: msg.videoMessage.url ?? '',
        fileName: 'video.mp4',
        mimeType: msg.videoMessage.mimetype ?? 'video/mp4',
        size: msg.videoMessage.fileLength
          ? Number(msg.videoMessage.fileLength)
          : 0,
        width: msg.videoMessage.width ?? undefined,
        height: msg.videoMessage.height ?? undefined,
        duration: msg.videoMessage.seconds ?? undefined
      })
    } else if (msg.audioMessage) {
      type = 'audio'
      attachments.push({
        id: uuidv4(),
        type: 'audio',
        url: msg.audioMessage.url ?? '',
        fileName: msg.audioMessage.ptt ? 'voice.ogg' : 'audio.ogg',
        mimeType: msg.audioMessage.mimetype ?? 'audio/ogg',
        size: msg.audioMessage.fileLength
          ? Number(msg.audioMessage.fileLength)
          : 0,
        duration: msg.audioMessage.seconds ?? undefined
      })
    } else if (msg.documentMessage) {
      type = 'file'
      text = msg.documentMessage.caption ?? undefined
      attachments.push({
        id: uuidv4(),
        type: 'file',
        url: msg.documentMessage.url ?? '',
        fileName: msg.documentMessage.fileName ?? 'document',
        mimeType: msg.documentMessage.mimetype ?? 'application/octet-stream',
        size: msg.documentMessage.fileLength
          ? Number(msg.documentMessage.fileLength)
          : 0
      })
    } else if (msg.stickerMessage) {
      type = 'sticker'
      attachments.push({
        id: uuidv4(),
        type: 'image',
        url: msg.stickerMessage.url ?? '',
        fileName: 'sticker.webp',
        mimeType: msg.stickerMessage.mimetype ?? 'image/webp',
        size: msg.stickerMessage.fileLength
          ? Number(msg.stickerMessage.fileLength)
          : 0,
        width: msg.stickerMessage.width ?? undefined,
        height: msg.stickerMessage.height ?? undefined
      })
    } else if (msg.locationMessage) {
      type = 'location'
      text =
        'Location: ' +
        (msg.locationMessage.degreesLatitude ?? 0) +
        ', ' +
        (msg.locationMessage.degreesLongitude ?? 0)
    } else if (msg.contactMessage) {
      type = 'contact'
      text = msg.contactMessage.displayName ?? 'Contact'
    } else if (msg.contactsArrayMessage) {
      type = 'contact'
      text =
        (msg.contactsArrayMessage.contacts ?? [])
          .map((c) => c.displayName)
          .join(', ') || 'Contacts'
    }

    return { text, type, attachments }
  }

  // ── Utilities ──────────────────────────────────────────────────────────

  private normalizeJid(jid: string): string {
    if (jid.includes('@')) return jid
    // If bare number, assume individual chat
    return jid + '@s.whatsapp.net'
  }

  private async findQuotedMessage(
    _jid: string,
    _messageId: string
  ): Promise<proto.IWebMessageInfo | undefined> {
    // Baileys requires the original WAMessage object for quoting.
    // Without a local message store, we cannot resolve this.
    // The caller should maintain a message cache for reply support.
    return undefined
  }
}
