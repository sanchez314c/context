// ─── Protocol Manager ──────────────────────────────────────────────────────
// Context — Unified protocol management layer
// Routes IPC commands to the correct protocol provider

import type {
  Protocol,
  AccountStatus,
  Message,
  Conversation,
  UnifiedContact
} from '../shared/types'

// ─── Provider Interface ──────────────────────────────────────────────────────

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
  onMessage?: (handler: (message: Message) => void) => void
  onStatusChange?: (handler: (status: AccountStatus) => void) => void
}

// ─── Protocol Manager ────────────────────────────────────────────────────────

export class ProtocolManager {
  private providers: Map<Protocol, ProtocolProvider> = new Map()
  private statusListeners: Array<(protocol: Protocol, status: AccountStatus, error?: string) => void> = []
  private messageListeners: Array<(message: Message) => void> = []

  register(protocol: Protocol, provider: ProtocolProvider): void {
    this.providers.set(protocol, provider)

    // Wire up event handlers if the provider supports them
    if (provider.onMessage) {
      provider.onMessage((message: Message) => {
        for (const listener of this.messageListeners) {
          listener(message)
        }
      })
    }

    if (provider.onStatusChange) {
      provider.onStatusChange((status: AccountStatus) => {
        for (const listener of this.statusListeners) {
          listener(protocol, status)
        }
      })
    }

    console.log(`[ProtocolManager] Registered provider: ${protocol}`)
  }

  get(protocol: Protocol): ProtocolProvider | undefined {
    return this.providers.get(protocol)
  }

  getAll(): Map<Protocol, ProtocolProvider> {
    return this.providers
  }

  async connectAccount(protocol: Protocol, config: Record<string, unknown>): Promise<void> {
    const provider = this.providers.get(protocol)
    if (!provider) {
      console.warn(`[ProtocolManager] No provider registered for protocol: ${protocol}`)
      return
    }
    console.log(`[ProtocolManager] Connecting account: ${protocol}`)
    await provider.connect(config)
  }

  async disconnectAccount(protocol: Protocol): Promise<void> {
    const provider = this.providers.get(protocol)
    if (!provider) {
      console.warn(`[ProtocolManager] No provider registered for protocol: ${protocol}`)
      return
    }
    console.log(`[ProtocolManager] Disconnecting account: ${protocol}`)
    await provider.disconnect()
  }

  async sendMessage(
    protocol: Protocol,
    conversationId: string,
    text?: string,
    attachments?: string[],
    replyToId?: string
  ): Promise<Message> {
    const provider = this.providers.get(protocol)
    if (!provider) {
      throw new Error(`[ProtocolManager] No provider registered for protocol: ${protocol}`)
    }
    return provider.sendMessage(conversationId, text, attachments, replyToId)
  }

  async getConversations(protocol: Protocol): Promise<Conversation[]> {
    const provider = this.providers.get(protocol)
    if (!provider) {
      return []
    }
    return provider.getConversations()
  }

  async getMessages(
    protocol: Protocol,
    conversationId: string,
    before?: number,
    limit?: number
  ): Promise<Message[]> {
    const provider = this.providers.get(protocol)
    if (!provider) {
      return []
    }
    return provider.getMessages(conversationId, before, limit)
  }

  async syncContacts(protocol: Protocol): Promise<UnifiedContact[]> {
    const provider = this.providers.get(protocol)
    if (!provider) {
      return []
    }
    return provider.syncContacts()
  }

  isConnected(protocol: Protocol): boolean {
    const provider = this.providers.get(protocol)
    return provider ? provider.isConnected() : false
  }

  onMessage(handler: (message: Message) => void): void {
    this.messageListeners.push(handler)
  }

  onStatusChange(handler: (protocol: Protocol, status: AccountStatus, error?: string) => void): void {
    this.statusListeners.push(handler)
  }

  async disconnectAll(): Promise<void> {
    const disconnects: Promise<void>[] = []
    for (const [protocol, provider] of this.providers) {
      if (provider.isConnected()) {
        console.log(`[ProtocolManager] Disconnecting: ${protocol}`)
        disconnects.push(provider.disconnect())
      }
    }
    await Promise.allSettled(disconnects)
  }
}
