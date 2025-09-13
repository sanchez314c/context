import { v4 as uuidv4 } from 'uuid'
import {
  Protocol,
  Message,
  Conversation,
  UnifiedContact,
  AccountStatus,
  MessageAttachment,
  MessageReaction,
  MessageStatus,
  MessageType
} from '../../shared/types'

// ─── ProtocolProvider Interface ──────────────────────────────────────────────

export interface ProtocolProvider {
  protocol: Protocol
  connect(config: Record<string, unknown>): Promise<void>
  disconnect(): Promise<void>
  isConnected(): boolean
  sendMessage(
    conversationId: string,
    text?: string,
    attachments?: string[],
    replyToId?: string
  ): Promise<Message>
  getConversations(): Promise<Conversation[]>
  getMessages(conversationId: string, before?: number, limit?: number): Promise<Message[]>
  syncContacts(): Promise<UnifiedContact[]>
  onMessage(handler: (message: Message) => void): void
  onStatusChange(handler: (status: AccountStatus, error?: string) => void): void
  onQRCode?(handler: (qrData: string) => void): void
}

// ─── BaseProvider Abstract Class ─────────────────────────────────────────────

export abstract class BaseProvider implements ProtocolProvider {
  abstract protocol: Protocol

  protected messageHandlers: ((message: Message) => void)[] = []
  protected statusHandlers: ((status: AccountStatus, error?: string) => void)[] = []
  protected qrHandlers: ((qrData: string) => void)[] = []

  abstract connect(config: Record<string, unknown>): Promise<void>
  abstract disconnect(): Promise<void>
  abstract isConnected(): boolean
  abstract sendMessage(
    conversationId: string,
    text?: string,
    attachments?: string[],
    replyToId?: string
  ): Promise<Message>
  abstract getConversations(): Promise<Conversation[]>
  abstract getMessages(conversationId: string, before?: number, limit?: number): Promise<Message[]>
  abstract syncContacts(): Promise<UnifiedContact[]>

  // ── Event Registration ───────────────────────────────────────────────────

  onMessage(handler: (message: Message) => void): void {
    this.messageHandlers.push(handler)
  }

  onStatusChange(handler: (status: AccountStatus, error?: string) => void): void {
    this.statusHandlers.push(handler)
  }

  onQRCode(handler: (qrData: string) => void): void {
    this.qrHandlers.push(handler)
  }

  // ── Event Emission ───────────────────────────────────────────────────────

  protected emitMessage(message: Message): void {
    for (const handler of this.messageHandlers) {
      try {
        handler(message)
      } catch (err) {
        console.error(`[${this.protocol}] Error in message handler:`, err)
      }
    }
  }

  protected emitStatus(status: AccountStatus, error?: string): void {
    for (const handler of this.statusHandlers) {
      try {
        handler(status, error)
      } catch (err) {
        console.error(`[${this.protocol}] Error in status handler:`, err)
      }
    }
  }

  protected emitQRCode(qrData: string): void {
    for (const handler of this.qrHandlers) {
      try {
        handler(qrData)
      } catch (err) {
        console.error(`[${this.protocol}] Error in QR handler:`, err)
      }
    }
  }

  // ── Helpers ──────────────────────────────────────────────────────────────

  protected generateMessageId(): string {
    return uuidv4()
  }

  protected mapToMessage(params: {
    protocolMessageId: string
    conversationId: string
    senderId: string
    senderName: string
    isOutgoing: boolean
    text?: string
    type?: MessageType
    attachments?: MessageAttachment[]
    reactions?: MessageReaction[]
    replyToId?: string
    status?: MessageStatus
    timestamp?: number
    editedAt?: number
    isDeleted?: boolean
  }): Message {
    return {
      id: this.generateMessageId(),
      conversationId: params.conversationId,
      protocol: this.protocol,
      protocolMessageId: params.protocolMessageId,
      senderId: params.senderId,
      senderName: params.senderName,
      isOutgoing: params.isOutgoing,
      type: params.type ?? 'text',
      text: params.text,
      attachments: params.attachments ?? [],
      reactions: params.reactions ?? [],
      replyToId: params.replyToId,
      status: params.status ?? 'sent',
      timestamp: params.timestamp ?? Date.now(),
      editedAt: params.editedAt,
      isDeleted: params.isDeleted ?? false
    }
  }
}
