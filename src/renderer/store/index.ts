import { create } from 'zustand'
import type {
  Conversation,
  Message,
  UnifiedContact,
  ProtocolAccount,
  AppSettings,
  Protocol,
  SendMessagePayload,
  ConnectAccountPayload
} from '../../shared/types'

interface AppState {
  // Conversations
  conversations: Conversation[]
  activeConversationId: string | null

  // Messages (keyed by conversationId)
  messages: Record<string, Message[]>

  // Contacts
  contacts: UnifiedContact[]

  // Accounts
  accounts: ProtocolAccount[]

  // UI State
  view: 'chat' | 'setup' | 'settings'
  searchQuery: string
  isLoading: boolean

  // Settings
  settings: AppSettings | null

  // Actions
  loadConversations: () => Promise<void>
  setActiveConversation: (id: string) => Promise<void>
  loadMessages: (conversationId: string) => Promise<void>
  sendMessage: (text: string, attachments?: string[]) => Promise<void>
  loadAccounts: () => Promise<void>
  connectAccount: (protocol: Protocol, config: Record<string, unknown>) => Promise<void>
  disconnectAccount: (protocol: Protocol) => Promise<void>
  loadSettings: () => Promise<void>
  updateSettings: (settings: Partial<AppSettings>) => Promise<void>
  setView: (view: 'chat' | 'setup' | 'settings') => void
  setSearchQuery: (query: string) => void

  // Event handlers (called from useEvents hook)
  handleNewMessage: (message: Message) => void
  handleMessageUpdated: (message: Message) => void
  handleMessageDeleted: (data: { messageId: string; conversationId: string }) => void
  handleConversationUpdated: (conversation: Conversation) => void
  handleAccountStatusChanged: (data: { protocol: Protocol; status: string; error?: string }) => void
  handleContactUpdated: (contact: UnifiedContact) => void
}

export const useStore = create<AppState>((set, get) => ({
  // Initial state
  conversations: [],
  activeConversationId: null,
  messages: {},
  contacts: [],
  accounts: [],
  view: 'chat',
  searchQuery: '',
  isLoading: false,
  settings: null,

  // Actions
  loadConversations: async () => {
    try {
      const conversations = await window.context.listConversations()
      set({ conversations: conversations || [] })
    } catch (err) {
      console.error('Failed to load conversations:', err)
    }
  },

  setActiveConversation: async (id: string) => {
    set({ activeConversationId: id })

    // Load messages for this conversation if not already loaded
    const state = get()
    if (!state.messages[id] || state.messages[id].length === 0) {
      await state.loadMessages(id)
    }

    // Mark as read
    try {
      await window.context.markRead(id)
      set((s) => ({
        conversations: s.conversations.map((c) =>
          c.id === id ? { ...c, unreadCount: 0 } : c
        )
      }))
    } catch (err) {
      console.error('Failed to mark conversation as read:', err)
    }
  },

  loadMessages: async (conversationId: string) => {
    try {
      set({ isLoading: true })
      const messages = await window.context.getMessages(conversationId)
      set((state) => ({
        messages: {
          ...state.messages,
          [conversationId]: messages || []
        },
        isLoading: false
      }))
    } catch (err) {
      console.error('Failed to load messages:', err)
      set({ isLoading: false })
    }
  },

  sendMessage: async (text: string, attachments?: string[]) => {
    const state = get()
    if (!state.activeConversationId) return

    const activeConversation = state.conversations.find(
      (c) => c.id === state.activeConversationId
    )
    if (!activeConversation) return

    const payload: SendMessagePayload = {
      conversationId: state.activeConversationId,
      protocol: activeConversation.protocol,
      text,
      attachments
    }

    try {
      const message = await window.context.sendMessage(payload)
      if (message) {
        set((s) => ({
          messages: {
            ...s.messages,
            [state.activeConversationId!]: [
              ...(s.messages[state.activeConversationId!] || []),
              message
            ]
          }
        }))
      }
    } catch (err) {
      console.error('Failed to send message:', err)
    }
  },

  loadAccounts: async () => {
    try {
      const accounts = await window.context.listAccounts()
      set({ accounts: accounts || [] })
    } catch (err) {
      console.error('Failed to load accounts:', err)
    }
  },

  connectAccount: async (protocol: Protocol, config: Record<string, unknown>) => {
    const payload: ConnectAccountPayload = { protocol, config }
    try {
      const account = await window.context.connectAccount(payload)
      if (account) {
        set((state) => ({
          accounts: [...state.accounts.filter((a) => a.protocol !== protocol), account]
        }))
      }
    } catch (err) {
      console.error('Failed to connect account:', err)
    }
  },

  disconnectAccount: async (protocol: Protocol) => {
    try {
      await window.context.disconnectAccount(protocol)
      set((state) => ({
        accounts: state.accounts.map((a) =>
          a.protocol === protocol ? { ...a, status: 'disconnected' as const } : a
        )
      }))
    } catch (err) {
      console.error('Failed to disconnect account:', err)
    }
  },

  loadSettings: async () => {
    try {
      const settings = await window.context.getSettings()
      set({ settings })
    } catch (err) {
      console.error('Failed to load settings:', err)
    }
  },

  updateSettings: async (settings: Partial<AppSettings>) => {
    try {
      await window.context.updateSettings(settings)
      set((state) => ({
        settings: state.settings ? { ...state.settings, ...settings } : null
      }))
    } catch (err) {
      console.error('Failed to update settings:', err)
    }
  },

  setView: (view) => set({ view }),
  setSearchQuery: (query) => set({ searchQuery: query }),

  // Event handlers
  handleNewMessage: (message: Message) => {
    set((state) => {
      const convMessages = state.messages[message.conversationId] || []
      // Prevent duplicates
      if (convMessages.some((m) => m.id === message.id)) return state

      const updatedMessages = {
        ...state.messages,
        [message.conversationId]: [...convMessages, message]
      }

      // Update conversation lastMessage and unreadCount
      const updatedConversations = state.conversations.map((c) => {
        if (c.id === message.conversationId) {
          return {
            ...c,
            lastMessage: message,
            lastMessageAt: message.timestamp,
            unreadCount:
              state.activeConversationId === message.conversationId
                ? c.unreadCount
                : c.unreadCount + 1
          }
        }
        return c
      })

      return {
        messages: updatedMessages,
        conversations: updatedConversations
      }
    })
  },

  handleMessageUpdated: (message: Message) => {
    set((state) => ({
      messages: {
        ...state.messages,
        [message.conversationId]: (state.messages[message.conversationId] || []).map((m) =>
          m.id === message.id ? message : m
        )
      }
    }))
  },

  handleMessageDeleted: (data: { messageId: string; conversationId: string }) => {
    set((state) => ({
      messages: {
        ...state.messages,
        [data.conversationId]: (state.messages[data.conversationId] || []).map((m) =>
          m.id === data.messageId ? { ...m, isDeleted: true, text: '' } : m
        )
      }
    }))
  },

  handleConversationUpdated: (conversation: Conversation) => {
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === conversation.id ? conversation : c
      )
    }))
  },

  handleAccountStatusChanged: (data: { protocol: Protocol; status: string; error?: string }) => {
    set((state) => ({
      accounts: state.accounts.map((a) =>
        a.protocol === data.protocol
          ? { ...a, status: data.status as ProtocolAccount['status'] }
          : a
      )
    }))
  },

  handleContactUpdated: (contact: UnifiedContact) => {
    set((state) => ({
      contacts: state.contacts.map((c) =>
        c.id === contact.id ? contact : c
      )
    }))
  }
}))
