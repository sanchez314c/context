import { TelegramClient } from 'telegram'
import { StringSession } from 'telegram/sessions'
import { NewMessage, NewMessageEvent } from 'telegram/events'
import { Api } from 'telegram/tl'
import { v4 as uuidv4 } from 'uuid'
import bigInt from 'big-integer'
import {
  Protocol,
  Message,
  Conversation,
  UnifiedContact,
  MessageType,
  MessageAttachment
} from '../../shared/types'
import { BaseProvider } from './base'

export class TelegramProvider extends BaseProvider {
  protocol = Protocol.Telegram

  private client: TelegramClient | null = null
  private connected = false
  private sessionString = ''
  private apiId = 0
  private apiHash = ''

  // Auth flow resolvers — the UI provides input via these
  private codeResolver: ((code: string) => void) | null = null
  private passwordResolver: ((password: string) => void) | null = null
  private phoneNumberResolver: ((phone: string) => void) | null = null

  // ── Connection ─────────────────────────────────────────────────────────

  async connect(config: Record<string, unknown>): Promise<void> {
    this.apiId = config.apiId as number
    this.apiHash = config.apiHash as string
    const phoneNumber = config.phoneNumber as string | undefined
    const botToken = config.botToken as string | undefined
    const existingSession = config.session as string | undefined

    if (!this.apiId || !this.apiHash) {
      this.emitStatus('error', 'Missing apiId or apiHash in configuration')
      throw new Error('Missing apiId or apiHash')
    }

    this.emitStatus('connecting')

    try {
      const session = new StringSession(existingSession ?? '')
      this.client = new TelegramClient(session, this.apiId, this.apiHash, {
        connectionRetries: 5
      })

      if (botToken) {
        // Bot auth — straightforward, no interactive input needed
        await this.client.start({
          botAuthToken: botToken
        })
      } else {
        // User auth — requires interactive phone number + code flow
        await this.client.start({
          phoneNumber: phoneNumber
            ? () => Promise.resolve(phoneNumber)
            : async () => {
                this.emitStatus('connecting', 'phone_number_required')
                return new Promise<string>((resolve) => {
                  this.phoneNumberResolver = resolve
                })
              },
          phoneCode: async (_isCodeViaApp?: boolean) => {
            this.emitStatus('connecting', 'auth_code_required')
            return new Promise<string>((resolve) => {
              this.codeResolver = resolve
            })
          },
          password: async (hint?: string) => {
            this.emitStatus('connecting', `password_required${hint ? ':' + hint : ''}`)
            return new Promise<string>((resolve) => {
              this.passwordResolver = resolve
            })
          },
          onError: (err: Error) => {
            console.error('[telegram] Auth error:', err.message)
            this.emitStatus('error', err.message)
          }
        })
      }

      // Store session string for persistence
      this.sessionString = (this.client.session as StringSession).save()
      this.connected = true
      this.emitStatus('connected')

      // Register incoming message handler
      this.client.addEventHandler(
        (event: NewMessageEvent) => this.handleNewMessage(event),
        new NewMessage({})
      )

      console.log('[telegram] Connected successfully')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      console.error('[telegram] Connection failed:', message)
      this.connected = false
      this.emitStatus('error', message)
      throw err
    }
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      try {
        await this.client.disconnect()
      } catch (err: unknown) {
        console.error('[telegram] Disconnect error:', err)
      }
      this.client = null
      this.connected = false
      this.emitStatus('disconnected')
    }
  }

  isConnected(): boolean {
    return this.connected
  }

  // ── Auth Helpers (called by UI via IPC) ────────────────────────────────

  submitPhoneNumber(phone: string): void {
    if (this.phoneNumberResolver) {
      this.phoneNumberResolver(phone)
      this.phoneNumberResolver = null
    }
  }

  submitAuthCode(code: string): void {
    if (this.codeResolver) {
      this.codeResolver(code)
      this.codeResolver = null
    }
  }

  submitPassword(password: string): void {
    if (this.passwordResolver) {
      this.passwordResolver(password)
      this.passwordResolver = null
    }
  }

  getSessionString(): string {
    return this.sessionString
  }

  // ── Send Message ───────────────────────────────────────────────────────

  async sendMessage(
    conversationId: string,
    text?: string,
    _attachments?: string[],
    replyToId?: string
  ): Promise<Message> {
    if (!this.client) throw new Error('Telegram client not connected')

    try {
      const entity = await this.client.getEntity(conversationId)
      const result = await this.client.sendMessage(entity, {
        message: text ?? '',
        replyTo: replyToId ? parseInt(replyToId, 10) : undefined
      })

      const me = await this.client.getMe()
      const meId = me?.id?.toString() ?? 'self'
      const meName =
        (me as Api.User)?.firstName ??
        (me as Api.User)?.username ??
        'Me'

      return this.mapToMessage({
        protocolMessageId: result.id.toString(),
        conversationId,
        senderId: meId,
        senderName: meName,
        isOutgoing: true,
        text: text ?? '',
        status: 'sent',
        timestamp: (result.date ?? Math.floor(Date.now() / 1000)) * 1000
      })
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      console.error('[telegram] sendMessage failed:', message)
      throw err
    }
  }

  // ── Get Conversations ──────────────────────────────────────────────────

  async getConversations(): Promise<Conversation[]> {
    if (!this.client) throw new Error('Telegram client not connected')

    try {
      const dialogs = await this.client.getDialogs({ limit: 100 })
      const conversations: Conversation[] = []

      for (const dialog of dialogs) {
        const entityId = dialog.id?.toString() ?? dialog.entity?.id?.toString() ?? ''
        const title =
          dialog.title ??
          dialog.name ??
          (dialog.entity as Api.User)?.firstName ??
          'Unknown'

        const isGroup = dialog.isGroup || dialog.isChannel

        let lastMessage: Message | undefined
        if (dialog.message) {
          const msg = dialog.message
          const senderId = msg.fromId
            ? this.extractPeerId(msg.fromId)
            : entityId
          const senderName = await this.resolveSenderName(msg.fromId)

          lastMessage = this.mapToMessage({
            protocolMessageId: msg.id.toString(),
            conversationId: entityId,
            senderId,
            senderName,
            isOutgoing: msg.out ?? false,
            text: msg.message ?? '',
            type: this.getMessageType(msg),
            timestamp: (msg.date ?? Math.floor(Date.now() / 1000)) * 1000
          })
        }

        const participants: string[] = []
        if (dialog.entity && 'participantsCount' in dialog.entity) {
          // Groups/channels — we track the count but don't enumerate here
        }

        conversations.push({
          id: uuidv4(),
          protocol: Protocol.Telegram,
          protocolConversationId: entityId,
          title,
          isGroup,
          participants,
          avatarUrl: undefined,
          lastMessage,
          lastMessageAt: lastMessage?.timestamp,
          unreadCount: dialog.unreadCount ?? 0,
          isPinned: dialog.pinned ?? false,
          isMuted: false,
          isArchived: dialog.archived ?? false
        })
      }

      return conversations
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      console.error('[telegram] getConversations failed:', message)
      throw err
    }
  }

  // ── Get Messages ───────────────────────────────────────────────────────

  async getMessages(
    conversationId: string,
    _before?: number,
    limit?: number
  ): Promise<Message[]> {
    if (!this.client) throw new Error('Telegram client not connected')

    try {
      const entity = await this.client.getEntity(conversationId)
      const messages = await this.client.getMessages(entity, {
        limit: limit ?? 50
      })

      const result: Message[] = []

      for (const msg of messages) {
        if (!msg || msg.id === undefined) continue

        const senderId = msg.fromId
          ? this.extractPeerId(msg.fromId)
          : conversationId
        const senderName = await this.resolveSenderName(msg.fromId)

        const attachments = this.extractAttachments(msg)

        result.push(
          this.mapToMessage({
            protocolMessageId: msg.id.toString(),
            conversationId,
            senderId,
            senderName,
            isOutgoing: msg.out ?? false,
            text: msg.message ?? undefined,
            type: this.getMessageType(msg),
            attachments,
            timestamp: (msg.date ?? Math.floor(Date.now() / 1000)) * 1000,
            editedAt: msg.editDate ? msg.editDate * 1000 : undefined,
            replyToId: msg.replyTo?.replyToMsgId?.toString()
          })
        )
      }

      return result
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      console.error('[telegram] getMessages failed:', message)
      throw err
    }
  }

  // ── Sync Contacts ──────────────────────────────────────────────────────

  async syncContacts(): Promise<UnifiedContact[]> {
    if (!this.client) throw new Error('Telegram client not connected')

    try {
      const result = await this.client.invoke(
        new Api.contacts.GetContacts({ hash: bigInt(0) })
      )

      if (!(result instanceof Api.contacts.Contacts)) {
        return []
      }

      const contacts: UnifiedContact[] = []

      for (const user of result.users) {
        if (!(user instanceof Api.User)) continue

        const displayName = [user.firstName, user.lastName]
          .filter(Boolean)
          .join(' ') || user.username || 'Unknown'

        contacts.push({
          id: uuidv4(),
          displayName,
          phoneNumber: user.phone ?? undefined,
          avatarUrl: undefined,
          protocols: [
            {
              protocolId: user.id.toString(),
              protocol: Protocol.Telegram,
              phoneNumber: user.phone ?? undefined,
              username: user.username ?? undefined,
              displayName,
              avatarUrl: undefined
            }
          ]
        })
      }

      return contacts
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      console.error('[telegram] syncContacts failed:', message)
      throw err
    }
  }

  // ── Internal Handlers ──────────────────────────────────────────────────

  private async handleNewMessage(event: NewMessageEvent): Promise<void> {
    try {
      const msg = event.message
      if (!msg) return

      const chatId = msg.chatId?.toString() ?? msg.peerId
        ? this.extractPeerId(msg.peerId)
        : 'unknown'
      const senderId = msg.fromId
        ? this.extractPeerId(msg.fromId)
        : chatId
      const senderName = await this.resolveSenderName(msg.fromId)

      const attachments = this.extractAttachments(msg)

      const message = this.mapToMessage({
        protocolMessageId: msg.id.toString(),
        conversationId: chatId,
        senderId,
        senderName,
        isOutgoing: msg.out ?? false,
        text: msg.message ?? undefined,
        type: this.getMessageType(msg),
        attachments,
        timestamp: (msg.date ?? Math.floor(Date.now() / 1000)) * 1000,
        replyToId: msg.replyTo?.replyToMsgId?.toString()
      })

      this.emitMessage(message)
    } catch (err: unknown) {
      console.error('[telegram] handleNewMessage error:', err)
    }
  }

  // ── Utility Methods ────────────────────────────────────────────────────

  private extractPeerId(peer: Api.TypePeer | undefined): string {
    if (!peer) return 'unknown'
    if (peer instanceof Api.PeerUser) return peer.userId.toString()
    if (peer instanceof Api.PeerChat) return peer.chatId.toString()
    if (peer instanceof Api.PeerChannel) return peer.channelId.toString()
    // Fallback for raw objects with known shape
    if ('userId' in peer) return String((peer as Api.PeerUser).userId)
    if ('chatId' in peer) return String((peer as Api.PeerChat).chatId)
    if ('channelId' in peer) return String((peer as Api.PeerChannel).channelId)
    return 'unknown'
  }

  private async resolveSenderName(fromId: Api.TypePeer | undefined): Promise<string> {
    if (!fromId || !this.client) return 'Unknown'

    try {
      const id = this.extractPeerId(fromId)
      const entity = await this.client.getEntity(id)
      if (entity instanceof Api.User) {
        return [entity.firstName, entity.lastName].filter(Boolean).join(' ') ||
          entity.username ||
          'Unknown'
      }
      if (entity instanceof Api.Chat) return entity.title ?? 'Unknown'
      if (entity instanceof Api.Channel) return entity.title ?? 'Unknown'
      return 'Unknown'
    } catch {
      return 'Unknown'
    }
  }

  private getMessageType(msg: Api.Message): MessageType {
    if (!msg.media) return 'text'
    if (msg.media instanceof Api.MessageMediaPhoto) return 'image'
    if (msg.media instanceof Api.MessageMediaDocument) {
      const doc = msg.media.document
      if (doc instanceof Api.Document) {
        for (const attr of doc.attributes) {
          if (attr instanceof Api.DocumentAttributeVideo) return 'video'
          if (attr instanceof Api.DocumentAttributeAudio) return 'audio'
          if (attr instanceof Api.DocumentAttributeSticker) return 'sticker'
        }
      }
      return 'file'
    }
    if (msg.media instanceof Api.MessageMediaGeo) return 'location'
    if (msg.media instanceof Api.MessageMediaGeoLive) return 'location'
    if (msg.media instanceof Api.MessageMediaContact) return 'contact'
    return 'text'
  }

  private extractAttachments(msg: Api.Message): MessageAttachment[] {
    const attachments: MessageAttachment[] = []

    if (!msg.media) return attachments

    if (msg.media instanceof Api.MessageMediaPhoto) {
      attachments.push({
        id: uuidv4(),
        type: 'image',
        url: '',
        fileName: 'photo.jpg',
        mimeType: 'image/jpeg',
        size: 0
      })
    } else if (msg.media instanceof Api.MessageMediaDocument) {
      const doc = msg.media.document
      if (doc instanceof Api.Document) {
        let fileName = 'document'
        let attachType: 'image' | 'video' | 'audio' | 'file' = 'file'

        for (const attr of doc.attributes) {
          if (attr instanceof Api.DocumentAttributeFilename) {
            fileName = attr.fileName
          }
          if (attr instanceof Api.DocumentAttributeVideo) attachType = 'video'
          if (attr instanceof Api.DocumentAttributeAudio) attachType = 'audio'
        }

        attachments.push({
          id: uuidv4(),
          type: attachType,
          url: '',
          fileName,
          mimeType: doc.mimeType ?? 'application/octet-stream',
          size: typeof doc.size === 'object'
            ? (doc.size as bigInt.BigInteger).toJSNumber()
            : Number(doc.size ?? 0)
        })
      }
    }

    return attachments
  }
}
