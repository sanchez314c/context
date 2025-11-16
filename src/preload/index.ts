import { contextBridge, ipcRenderer } from 'electron'
import { IPC, EVENTS } from '../shared/constants'

const api = {
  // Accounts
  connectAccount: (payload: unknown) => ipcRenderer.invoke(IPC.ACCOUNT_CONNECT, payload),
  disconnectAccount: (protocol: string) => ipcRenderer.invoke(IPC.ACCOUNT_DISCONNECT, protocol),
  listAccounts: () => ipcRenderer.invoke(IPC.ACCOUNT_LIST),
  getAccountStatus: (protocol: string) => ipcRenderer.invoke(IPC.ACCOUNT_STATUS, protocol),

  // Conversations
  listConversations: () => ipcRenderer.invoke(IPC.CONVERSATION_LIST),
  getMessages: (conversationId: string, before?: number, limit?: number) =>
    ipcRenderer.invoke(IPC.CONVERSATION_MESSAGES, conversationId, before, limit),
  markRead: (conversationId: string) => ipcRenderer.invoke(IPC.CONVERSATION_MARK_READ, conversationId),
  pinConversation: (conversationId: string, pinned: boolean) =>
    ipcRenderer.invoke(IPC.CONVERSATION_PIN, conversationId, pinned),
  muteConversation: (conversationId: string, muted: boolean) =>
    ipcRenderer.invoke(IPC.CONVERSATION_MUTE, conversationId, muted),
  archiveConversation: (conversationId: string, archived: boolean) =>
    ipcRenderer.invoke(IPC.CONVERSATION_ARCHIVE, conversationId, archived),

  // Messages
  sendMessage: (payload: unknown) => ipcRenderer.invoke(IPC.MESSAGE_SEND, payload),
  deleteMessage: (messageId: string) => ipcRenderer.invoke(IPC.MESSAGE_DELETE, messageId),
  reactToMessage: (messageId: string, emoji: string) =>
    ipcRenderer.invoke(IPC.MESSAGE_REACT, messageId, emoji),

  // Contacts
  listContacts: () => ipcRenderer.invoke(IPC.CONTACT_LIST),
  searchContacts: (query: string) => ipcRenderer.invoke(IPC.CONTACT_SEARCH, query),
  syncContacts: () => ipcRenderer.invoke(IPC.CONTACT_SYNC),

  // Settings
  getSettings: () => ipcRenderer.invoke(IPC.APP_GET_SETTINGS),
  updateSettings: (settings: unknown) => ipcRenderer.invoke(IPC.APP_UPDATE_SETTINGS, settings),
  quit: () => ipcRenderer.send(IPC.APP_QUIT),

  // Events (main → renderer)
  on: (channel: string, callback: (...args: unknown[]) => void) => {
    const validChannels = Object.values(EVENTS)
    if (validChannels.includes(channel as typeof validChannels[number])) {
      const listener = (_event: Electron.IpcRendererEvent, ...args: unknown[]) => callback(...args)
      ipcRenderer.on(channel, listener)
      return () => ipcRenderer.removeListener(channel, listener)
    }
    return () => {}
  },

  removeAllListeners: (channel: string) => {
    ipcRenderer.removeAllListeners(channel)
  }
}

export type ContextAPI = typeof api

contextBridge.exposeInMainWorld('context', api)
