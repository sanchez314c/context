export const APP_NAME = 'Context'
export const APP_VERSION = '0.1.0'

export const DB_FILENAME = 'context.db'

export const IPC = {
  ACCOUNT_CONNECT: 'account:connect',
  ACCOUNT_DISCONNECT: 'account:disconnect',
  ACCOUNT_LIST: 'account:list',
  ACCOUNT_STATUS: 'account:status',
  CONVERSATION_LIST: 'conversation:list',
  CONVERSATION_MESSAGES: 'conversation:messages',
  CONVERSATION_MARK_READ: 'conversation:markRead',
  CONVERSATION_PIN: 'conversation:pin',
  CONVERSATION_MUTE: 'conversation:mute',
  CONVERSATION_ARCHIVE: 'conversation:archive',
  MESSAGE_SEND: 'message:send',
  MESSAGE_DELETE: 'message:delete',
  MESSAGE_REACT: 'message:react',
  CONTACT_LIST: 'contact:list',
  CONTACT_SEARCH: 'contact:search',
  CONTACT_SYNC: 'contact:sync',
  APP_GET_SETTINGS: 'app:getSettings',
  APP_UPDATE_SETTINGS: 'app:updateSettings',
  APP_QUIT: 'app:quit'
} as const

export const EVENTS = {
  NEW_MESSAGE: 'new-message',
  MESSAGE_UPDATED: 'message-updated',
  MESSAGE_DELETED: 'message-deleted',
  CONVERSATION_UPDATED: 'conversation-updated',
  ACCOUNT_STATUS_CHANGED: 'account-status-changed',
  CONTACT_UPDATED: 'contact-updated',
  QR_CODE: 'qr-code',
  AUTH_CODE_REQUIRED: 'auth-code-required'
} as const

export const MESSAGES_PAGE_SIZE = 50
export const CONVERSATIONS_PAGE_SIZE = 100
