import React, { useEffect, useRef, useMemo } from 'react'
import { format, isToday, isYesterday, isSameDay } from 'date-fns'
import { User, Hash, Lock } from 'lucide-react'
import { useStore } from '../../store'
import { PROTOCOL_COLORS, PROTOCOL_LABELS } from '../../../shared/types'
import { MessageBubble } from './MessageBubble'
import { Composer } from '../Composer/Composer'
import { EmptyState } from '../EmptyState'

function formatDateSeparator(timestamp: number): string {
  const date = new Date(timestamp)
  if (isToday(date)) return 'Today'
  if (isYesterday(date)) return 'Yesterday'
  return format(date, 'EEEE, MMMM d, yyyy')
}

export const ChatView: React.FC = () => {
  const activeConversationId = useStore((s) => s.activeConversationId)
  const conversations = useStore((s) => s.conversations)
  const messages = useStore((s) => s.messages)
  const accounts = useStore((s) => s.accounts)
  const isLoading = useStore((s) => s.isLoading)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const messageContainerRef = useRef<HTMLDivElement>(null)

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId),
    [conversations, activeConversationId]
  )

  const conversationMessages = useMemo(
    () => (activeConversationId ? messages[activeConversationId] || [] : []),
    [messages, activeConversationId]
  )

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [conversationMessages.length])

  // Show empty state if no conversation selected
  if (!activeConversationId || !activeConversation) {
    return <EmptyState hasAccounts={accounts.length > 0} />
  }

  const protocolColor = PROTOCOL_COLORS[activeConversation.protocol]
  const protocolLabel = PROTOCOL_LABELS[activeConversation.protocol]

  // Group messages by date for separators
  const messagesWithSeparators = useMemo(() => {
    const result: Array<{ type: 'separator'; date: string } | { type: 'message'; message: (typeof conversationMessages)[0]; showSender: boolean }> = []

    for (let i = 0; i < conversationMessages.length; i++) {
      const msg = conversationMessages[i]
      const prevMsg = i > 0 ? conversationMessages[i - 1] : null

      // Add date separator if this is a new day
      if (!prevMsg || !isSameDay(new Date(msg.timestamp), new Date(prevMsg.timestamp))) {
        result.push({ type: 'separator', date: formatDateSeparator(msg.timestamp) })
      }

      // Show sender name in group chats when sender changes
      const showSender =
        activeConversation.isGroup &&
        !msg.isOutgoing &&
        (!prevMsg || prevMsg.senderId !== msg.senderId || !isSameDay(new Date(msg.timestamp), new Date(prevMsg.timestamp)))

      result.push({ type: 'message', message: msg, showSender })
    }

    return result
  }, [conversationMessages, activeConversation.isGroup])

  return (
    <div className="flex flex-1 flex-col bg-ctx-bg min-w-0">
      {/* Chat header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-ctx-border bg-ctx-surface/50 backdrop-blur-sm shrink-0">
        {/* Avatar */}
        <div className="relative shrink-0">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-full bg-ctx-card border-2"
            style={{ borderColor: protocolColor + '60' }}
          >
            {activeConversation.avatarUrl ? (
              <img
                src={activeConversation.avatarUrl}
                alt={activeConversation.title}
                className="h-full w-full rounded-full object-cover"
              />
            ) : activeConversation.isGroup ? (
              <Hash className="h-4 w-4 text-ctx-muted" />
            ) : (
              <User className="h-4 w-4 text-ctx-muted" />
            )}
          </div>
        </div>

        {/* Info */}
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-ctx-text truncate">
              {activeConversation.title}
            </span>
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium text-white"
              style={{ backgroundColor: protocolColor }}
            >
              {protocolLabel}
            </span>
          </div>
          {activeConversation.isGroup && (
            <span className="text-[11px] text-ctx-muted">
              {activeConversation.participants.length} participants
            </span>
          )}
        </div>

        {/* Right side status */}
        <div className="ml-auto flex items-center gap-2">
          {activeConversation.protocol === 'signal' && (
            <div className="flex items-center gap-1 text-ctx-signal">
              <Lock className="h-3 w-3" />
              <span className="text-[10px] font-medium">Encrypted</span>
            </div>
          )}
        </div>
      </div>

      {/* Messages area */}
      <div
        ref={messageContainerRef}
        className="flex-1 overflow-y-auto scrollbar-thin py-4"
      >
        {isLoading && conversationMessages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="flex flex-col items-center gap-3">
              <div className="h-6 w-6 border-2 border-ctx-accent border-t-transparent rounded-full animate-spin" />
              <span className="text-xs text-ctx-muted">Loading messages...</span>
            </div>
          </div>
        ) : conversationMessages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <p className="text-sm text-ctx-muted">No messages yet</p>
              <p className="text-xs text-ctx-muted/60 mt-1">Start the conversation</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col">
            {messagesWithSeparators.map((item, index) => {
              if (item.type === 'separator') {
                return (
                  <div
                    key={`sep-${index}`}
                    className="flex items-center justify-center my-4 px-4"
                  >
                    <div className="h-px flex-1 bg-ctx-border/50" />
                    <span className="px-3 text-[11px] font-medium text-ctx-muted/70">
                      {item.date}
                    </span>
                    <div className="h-px flex-1 bg-ctx-border/50" />
                  </div>
                )
              }
              return (
                <MessageBubble
                  key={item.message.id}
                  message={item.message}
                  showSender={item.showSender}
                />
              )
            })}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Composer */}
      <Composer />
    </div>
  )
}
