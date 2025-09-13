import axios, { AxiosInstance } from 'axios'
import { v4 as uuidv4 } from 'uuid'
import {
  Protocol,
  Message,
  Conversation,
  UnifiedContact,
  MessageType,
  MessageAttachment
} from '../../shared/types'
import { BaseProvider } from './base'

// ─── BlueBubbles API Response Types ──────────────────────────────────────────

interface BBServerInfo {
  status: number
  message: string
  data: {
    os_version: string
    server_version: string
    private_api: boolean
    proxy_service: string
    helper_connected: boolean
  }
}

interface BBChat {
  guid: string
  chatIdentifier: string
  displayName: string | null
  participants: BBParticipant[]
  lastMessage?: BBMessage
  isArchived: boolean
  isPinned: boolean
  isFiltered: boolean
  style: number // 43 = group, 45 = individual
  autoSendReadReceipts: boolean
}

interface BBParticipant {
  address: string
  firstName?: string
  lastName?: string
  isMe: boolean
}

interface BBMessage {
  guid: string
  text: string | null
  subject: string | null
  dateCreated: number
  dateDelivered: number | null
  dateRead: number | null
  dateEdited: number | null
  isFromMe: boolean
  handle?: BBHandle
  handleId: number
  chats: BBChat[]
  attachments: BBAttachment[]
  associatedMessageGuid: string | null
  associatedMessageType: number | null
  threadOriginatorGuid: string | null
  hasPayloadData: boolean
  error: number
  itemType: number
  groupTitle: string | null
  groupActionType: number
}

interface BBHandle {
  address: string
  firstName?: string
  lastName?: string
  originalROWID: number
}

interface BBAttachment {
  guid: string
  originalROWID: number
  uti: string
  mimeType: string | null
  transferName: string
  totalBytes: number
  height: number
  width: number
  isOutgoing: boolean
}

interface BBContact {
  id: number
  firstName: string | null
  lastName: string | null
  displayName: string | null
  phoneNumbers: { address: string }[]
  emails: { address: string }[]
  avatar?: string | null
}

interface BBApiResponse<T> {
  status: number
  message: string
  data: T
  metadata?: {
    total?: number
    offset?: number
    limit?: number
  }
}

// ─── iMessage Provider ───────────────────────────────────────────────────────

export class iMessageProvider extends BaseProvider {
  protocol = Protocol.iMessage

  private api: AxiosInstance | null = null
  private serverUrl = ''
  private password = ''
  private connected = false
  private pollTimer: ReturnType<typeof setInterval> | null = null
  private lastMessageTimestamp = 0

  // ── Connection ─────────────────────────────────────────────────────────

  async connect(config: Record<string, unknown>): Promise<void> {
    this.serverUrl = config.serverUrl as string
    this.password = config.password as string

    if (!this.serverUrl || !this.password) {
      this.emitStatus('error', 'Missing serverUrl or password in configuration')
      throw new Error('Missing serverUrl or password')
    }

    // Strip trailing slash
    this.serverUrl = this.serverUrl.replace(/\/+$/, '')

    this.emitStatus('connecting')

    try {
      this.api = axios.create({
        baseURL: this.serverUrl,
        params: { password: this.password },
        timeout: 30000,
        headers: { 'Content-Type': 'application/json' }
      })

      // Validate connection with server info endpoint
      const response = await this.api.get<BBServerInfo>('/api/v1/server/info')

      if (response.data.status !== 200) {
        throw new Error('BlueBubbles server returned status: ' + response.data.status)
      }

      console.log(
        '[imessage] Connected to BlueBubbles server v' +
          response.data.data.server_version +
          ' (macOS ' +
          response.data.data.os_version +
          ')'
      )

      this.connected = true
      this.emitStatus('connected')

      // Initialize last message timestamp to now
      this.lastMessageTimestamp = Date.now()

      // Start polling for new messages
      this.startPolling()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      console.error('[imessage] Connection failed:', message)
      this.connected = false
      this.api = null
      this.emitStatus('error', message)
      throw err
    }
  }

  async disconnect(): Promise<void> {
    this.stopPolling()
    this.api = null
    this.connected = false
    this.emitStatus('disconnected')
  }

  isConnected(): boolean {
    return this.connected
  }

  // ── Send Message ───────────────────────────────────────────────────────

  async sendMessage(
    conversationId: string,
    text?: string,
    _attachments?: string[],
    _replyToId?: string
  ): Promise<Message> {
    if (!this.api) throw new Error('iMessage not connected')

    try {
      const response = await this.api.post<BBApiResponse<BBMessage>>(
        '/api/v1/message/text',
        {
          chatGuid: conversationId,
          message: text ?? '',
          tempGuid: uuidv4()
        }
      )

      const bbMsg = response.data.data
      return this.mapBBMessage(bbMsg, conversationId)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      console.error('[imessage] sendMessage failed:', message)
      throw err
    }
  }

  // ── Get Conversations ──────────────────────────────────────────────────

  async getConversations(): Promise<Conversation[]> {
    if (!this.api) throw new Error('iMessage not connected')

    try {
      const response = await this.api.get<BBApiResponse<BBChat[]>>('/api/v1/chat', {
        params: {
          password: this.password,
          limit: 100,
          offset: 0,
          with: 'lastMessage',
          sort: 'lastmessage'
        }
      })

      const chats = response.data.data
      const conversations: Conversation[] = []

      for (const chat of chats) {
        const isGroup = chat.style === 43 || chat.participants.length > 2
        const title =
          chat.displayName ??
          (chat.participants
            .filter((p) => !p.isMe)
            .map((p) => {
              if (p.firstName) {
                return [p.firstName, p.lastName].filter(Boolean).join(' ')
              }
              return p.address
            })
            .join(', ') ||
          chat.chatIdentifier)

        const participantIds = chat.participants.map((p) => p.address)

        let lastMessage: Message | undefined
        if (chat.lastMessage) {
          lastMessage = this.mapBBMessage(chat.lastMessage, chat.guid)
        }

        conversations.push({
          id: uuidv4(),
          protocol: Protocol.iMessage,
          protocolConversationId: chat.guid,
          title,
          isGroup,
          participants: participantIds,
          avatarUrl: undefined,
          lastMessage,
          lastMessageAt: chat.lastMessage
            ? chat.lastMessage.dateCreated
            : undefined,
          unreadCount: 0, // BlueBubbles doesn't expose unread counts directly
          isPinned: chat.isPinned ?? false,
          isMuted: false,
          isArchived: chat.isArchived ?? false
        })
      }

      return conversations
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      console.error('[imessage] getConversations failed:', message)
      throw err
    }
  }

  // ── Get Messages ───────────────────────────────────────────────────────

  async getMessages(
    conversationId: string,
    _before?: number,
    limit?: number
  ): Promise<Message[]> {
    if (!this.api) throw new Error('iMessage not connected')

    try {
      const response = await this.api.get<BBApiResponse<BBMessage[]>>(
        '/api/v1/chat/' + encodeURIComponent(conversationId) + '/message',
        {
          params: {
            password: this.password,
            limit: limit ?? 50,
            offset: 0,
            sort: 'DESC',
            with: 'attachment'
          }
        }
      )

      const messages = response.data.data
      return messages.map((msg) => this.mapBBMessage(msg, conversationId))
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      console.error('[imessage] getMessages failed:', message)
      throw err
    }
  }

  // ── Sync Contacts ──────────────────────────────────────────────────────

  async syncContacts(): Promise<UnifiedContact[]> {
    if (!this.api) throw new Error('iMessage not connected')

    try {
      const response = await this.api.get<BBApiResponse<BBContact[]>>('/api/v1/contact')

      const bbContacts = response.data.data
      const contacts: UnifiedContact[] = []

      for (const bbContact of bbContacts) {
        const displayName =
          bbContact.displayName ??
          ([bbContact.firstName, bbContact.lastName].filter(Boolean).join(' ') ||
          'Unknown')

        const phone = bbContact.phoneNumbers?.[0]?.address
        const email = bbContact.emails?.[0]?.address

        contacts.push({
          id: uuidv4(),
          displayName,
          phoneNumber: phone,
          email,
          avatarUrl: bbContact.avatar ?? undefined,
          protocols: [
            {
              protocolId: String(bbContact.id),
              protocol: Protocol.iMessage,
              phoneNumber: phone,
              displayName,
              avatarUrl: bbContact.avatar ?? undefined
            }
          ]
        })
      }

      return contacts
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      console.error('[imessage] syncContacts failed:', message)
      throw err
    }
  }

  // ── Polling ────────────────────────────────────────────────────────────

  private startPolling(): void {
    this.stopPolling()
    this.pollTimer = setInterval(() => {
      this.pollNewMessages().catch((err) => {
        console.error('[imessage] Poll error:', err)
      })
    }, 5000)
  }

  private stopPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer)
      this.pollTimer = null
    }
  }

  private async pollNewMessages(): Promise<void> {
    if (!this.api || !this.connected) return

    try {
      const response = await this.api.get<BBApiResponse<BBMessage[]>>(
        '/api/v1/message',
        {
          params: {
            password: this.password,
            after: this.lastMessageTimestamp,
            limit: 100,
            sort: 'ASC',
            with: 'chat,attachment'
          }
        }
      )

      const messages = response.data.data
      if (!messages || messages.length === 0) return

      for (const bbMsg of messages) {
        // Update last timestamp for next poll
        if (bbMsg.dateCreated > this.lastMessageTimestamp) {
          this.lastMessageTimestamp = bbMsg.dateCreated
        }

        // Determine conversation ID from the message's chat association
        const chatGuid = bbMsg.chats?.[0]?.guid
        if (!chatGuid) continue

        const mapped = this.mapBBMessage(bbMsg, chatGuid)
        this.emitMessage(mapped)
      }
    } catch (err: unknown) {
      // If server becomes unreachable, update status
      const message = err instanceof Error ? err.message : String(err)
      if (
        message.includes('ECONNREFUSED') ||
        message.includes('ETIMEDOUT') ||
        message.includes('ENOTFOUND')
      ) {
        this.connected = false
        this.emitStatus('error', 'Lost connection to BlueBubbles server')
        this.stopPolling()
      }
    }
  }

  // ── Message Mapping ────────────────────────────────────────────────────

  private mapBBMessage(bbMsg: BBMessage, conversationId: string): Message {
    const senderId = bbMsg.isFromMe
      ? 'self'
      : bbMsg.handle?.address ?? 'unknown'
    const senderName = bbMsg.isFromMe
      ? 'Me'
      : this.formatHandleName(bbMsg.handle)

    const { type, attachments } = this.extractBBAttachments(bbMsg)

    // Determine status
    let status: 'sending' | 'sent' | 'delivered' | 'read' | 'failed' = 'sent'
    if (bbMsg.error !== 0) {
      status = 'failed'
    } else if (bbMsg.dateRead) {
      status = 'read'
    } else if (bbMsg.dateDelivered) {
      status = 'delivered'
    }

    // Detect system messages (group actions, etc.)
    let msgType: MessageType = type
    if (bbMsg.itemType !== 0 || bbMsg.groupActionType !== 0) {
      msgType = 'system'
    }

    return this.mapToMessage({
      protocolMessageId: bbMsg.guid,
      conversationId,
      senderId,
      senderName,
      isOutgoing: bbMsg.isFromMe,
      text: bbMsg.text ?? undefined,
      type: msgType,
      attachments,
      status,
      timestamp: bbMsg.dateCreated,
      editedAt: bbMsg.dateEdited ?? undefined,
      replyToId: bbMsg.threadOriginatorGuid ?? undefined
    })
  }

  private extractBBAttachments(bbMsg: BBMessage): {
    type: MessageType
    attachments: MessageAttachment[]
  } {
    let type: MessageType = 'text'
    const attachments: MessageAttachment[] = []

    if (!bbMsg.attachments || bbMsg.attachments.length === 0) {
      return { type, attachments }
    }

    for (const att of bbMsg.attachments) {
      const mime = att.mimeType ?? 'application/octet-stream'
      let attachType: 'image' | 'video' | 'audio' | 'file' = 'file'

      if (mime.startsWith('image/')) {
        attachType = 'image'
        type = 'image'
      } else if (mime.startsWith('video/')) {
        attachType = 'video'
        type = 'video'
      } else if (mime.startsWith('audio/')) {
        attachType = 'audio'
        type = 'audio'
      } else {
        type = 'file'
      }

      // Build the attachment download URL via BlueBubbles API
      const downloadUrl = this.serverUrl +
        '/api/v1/attachment/' +
        encodeURIComponent(att.guid) +
        '/download?password=' +
        encodeURIComponent(this.password)

      attachments.push({
        id: uuidv4(),
        type: attachType,
        url: downloadUrl,
        fileName: att.transferName ?? 'attachment',
        mimeType: mime,
        size: att.totalBytes ?? 0,
        width: att.width > 0 ? att.width : undefined,
        height: att.height > 0 ? att.height : undefined
      })
    }

    // If there's text alongside the attachment, keep type as the attachment type
    // The text will be in the Message.text field as a caption
    return { type, attachments }
  }

  private formatHandleName(handle: BBHandle | undefined): string {
    if (!handle) return 'Unknown'
    if (handle.firstName) {
      return [handle.firstName, handle.lastName].filter(Boolean).join(' ')
    }
    return handle.address ?? 'Unknown'
  }
}
