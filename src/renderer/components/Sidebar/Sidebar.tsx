import React, { useMemo } from 'react'
import { Search, Settings, Plus } from 'lucide-react'
import { useStore } from '../../store'
import { ConversationItem } from './ConversationItem'

export const Sidebar: React.FC = () => {
  const conversations = useStore((s) => s.conversations)
  const activeConversationId = useStore((s) => s.activeConversationId)
  const setActiveConversation = useStore((s) => s.setActiveConversation)
  const searchQuery = useStore((s) => s.searchQuery)
  const setSearchQuery = useStore((s) => s.setSearchQuery)
  const setView = useStore((s) => s.setView)

  const filteredConversations = useMemo(() => {
    let filtered = conversations.filter((c) => !c.isArchived)

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      filtered = filtered.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          (c.lastMessage?.text && c.lastMessage.text.toLowerCase().includes(q))
      )
    }

    // Sort: pinned first, then by lastMessageAt DESC
    return [...filtered].sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1
      if (!a.isPinned && b.isPinned) return 1
      return (b.lastMessageAt || 0) - (a.lastMessageAt || 0)
    })
  }, [conversations, searchQuery])

  return (
    <div className="flex h-full w-80 flex-col bg-ctx-surface border-r border-ctx-border shrink-0">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 shrink-0">
        <h2 className="text-base font-semibold text-ctx-text">Messages</h2>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setView('setup')}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-ctx-muted hover:bg-ctx-hover hover:text-ctx-text transition-colors"
            title="Add account"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            onClick={() => setView('settings')}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-ctx-muted hover:bg-ctx-hover hover:text-ctx-text transition-colors"
            title="Settings"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="px-3 pb-2 shrink-0">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ctx-muted" />
          <input
            type="text"
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg bg-ctx-card border border-ctx-border py-2 pl-9 pr-3 text-sm text-ctx-text placeholder:text-ctx-muted/60 focus:outline-none focus:ring-1 focus:ring-ctx-accent/50 focus:border-ctx-accent/50 transition-colors"
          />
        </div>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto scrollbar-thin px-1 py-1">
        {filteredConversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
            {searchQuery ? (
              <>
                <Search className="h-8 w-8 text-ctx-muted/40 mb-3" />
                <p className="text-sm text-ctx-muted">No conversations found</p>
                <p className="text-xs text-ctx-muted/60 mt-1">Try a different search term</p>
              </>
            ) : (
              <>
                <p className="text-sm text-ctx-muted">No conversations yet</p>
                <p className="text-xs text-ctx-muted/60 mt-1">
                  Connect an account to see your messages
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-0.5">
            {filteredConversations.map((conversation) => (
              <ConversationItem
                key={conversation.id}
                conversation={conversation}
                isActive={conversation.id === activeConversationId}
                onClick={() => setActiveConversation(conversation.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Footer - account status indicators */}
      <div className="flex items-center gap-2 px-4 py-2 border-t border-ctx-border shrink-0">
        <AccountDots />
      </div>
    </div>
  )
}

const AccountDots: React.FC = () => {
  const accounts = useStore((s) => s.accounts)

  if (accounts.length === 0) return null

  return (
    <div className="flex items-center gap-1.5">
      {accounts.map((account) => {
        const isConnected = account.status === 'connected'
        const isConnecting = account.status === 'connecting'
        const colorMap: Record<string, string> = {
          imessage: '#34d399',
          whatsapp: '#25d366',
          telegram: '#2aabee',
          signal: '#3a76f0',
          messenger: '#0084ff'
        }
        const color = colorMap[account.protocol] || '#6366f1'

        return (
          <div
            key={account.protocol}
            className="relative flex items-center gap-1"
            title={`${account.displayName || account.protocol} - ${account.status}`}
          >
            <div
              className="h-2 w-2 rounded-full"
              style={{
                backgroundColor: isConnected ? color : isConnecting ? color : '#4a4a5a',
                opacity: isConnected ? 1 : isConnecting ? 0.5 : 0.3
              }}
            />
            {isConnecting && (
              <div
                className="absolute inset-0 h-2 w-2 rounded-full animate-ping"
                style={{ backgroundColor: color, opacity: 0.3 }}
              />
            )}
          </div>
        )
      })}
      <span className="text-[10px] text-ctx-muted ml-1">
        {accounts.filter((a) => a.status === 'connected').length}/{accounts.length} connected
      </span>
    </div>
  )
}
