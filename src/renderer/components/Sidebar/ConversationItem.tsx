import React from 'react'
import { formatDistanceToNowStrict } from 'date-fns'
import type { Conversation } from '../../../shared/types'
import { Protocol, PROTOCOL_COLORS, PROTOCOL_LABELS } from '../../../shared/types'
import { User } from 'lucide-react'

interface ConversationItemProps {
  conversation: Conversation
  isActive: boolean
  onClick: () => void
}

const protocolInitials: Record<Protocol, string> = {
  [Protocol.iMessage]: 'iM',
  [Protocol.WhatsApp]: 'W',
  [Protocol.Telegram]: 'T',
  [Protocol.Signal]: 'S',
  [Protocol.Messenger]: 'M'
}

function formatTimestamp(ts: number): string {
  const now = Date.now()
  const diff = now - ts

  // Less than 1 minute
  if (diff < 60_000) return 'now'

  // Less than 1 hour
  if (diff < 3_600_000) {
    const mins = Math.floor(diff / 60_000)
    return `${mins}m`
  }

  // Less than 24 hours
  if (diff < 86_400_000) {
    const hours = Math.floor(diff / 3_600_000)
    return `${hours}h`
  }

  // Less than 7 days
  if (diff < 604_800_000) {
    return formatDistanceToNowStrict(new Date(ts), { addSuffix: false, unit: 'day' })
      .replace(' days', 'd')
      .replace(' day', 'd')
  }

  // Older
  const date = new Date(ts)
  const month = date.toLocaleString('en', { month: 'short' })
  const day = date.getDate()
  return `${month} ${day}`
}

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text
  return text.slice(0, maxLen).trimEnd() + '...'
}

export const ConversationItem: React.FC<ConversationItemProps> = ({
  conversation,
  isActive,
  onClick
}) => {
  const protocolColor = PROTOCOL_COLORS[conversation.protocol]
  const protocolLabel = PROTOCOL_LABELS[conversation.protocol]
  const protocolInitial = protocolInitials[conversation.protocol]
  const lastMessageText = conversation.lastMessage?.text || ''
  const lastMessageTime = conversation.lastMessageAt

  return (
    <button
      onClick={onClick}
      className={`
        flex w-full items-center gap-3 px-3 py-3 text-left transition-colors rounded-lg mx-1
        ${isActive
          ? 'bg-ctx-accent/15 border border-ctx-accent/30'
          : 'hover:bg-ctx-hover border border-transparent'
        }
      `}
    >
      {/* Avatar */}
      <div className="relative shrink-0">
        <div
          className="flex h-11 w-11 items-center justify-center rounded-full bg-ctx-surface border-2"
          style={{ borderColor: protocolColor + '40' }}
        >
          {conversation.avatarUrl ? (
            <img
              src={conversation.avatarUrl}
              alt={conversation.title}
              className="h-full w-full rounded-full object-cover"
            />
          ) : (
            <User className="h-5 w-5 text-ctx-muted" />
          )}
        </div>
        {/* Protocol badge */}
        <div
          className="absolute -bottom-0.5 -right-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full text-[7px] font-bold text-white border-2 border-ctx-bg"
          style={{ backgroundColor: protocolColor, width: '18px', height: '18px' }}
          title={protocolLabel}
        >
          {protocolInitial}
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`text-sm font-medium truncate ${
              isActive ? 'text-ctx-text' : 'text-ctx-text'
            }`}
          >
            {conversation.title || 'Unknown'}
          </span>
          {lastMessageTime && (
            <span className="text-[11px] text-ctx-muted shrink-0">
              {formatTimestamp(lastMessageTime)}
            </span>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 mt-0.5">
          <span className="text-xs text-ctx-muted truncate">
            {lastMessageText
              ? truncateText(lastMessageText, 45)
              : conversation.isGroup
                ? `${conversation.participants.length} participants`
                : 'No messages yet'
            }
          </span>
          {conversation.unreadCount > 0 && (
            <span
              className="flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold text-white shrink-0"
              style={{ backgroundColor: protocolColor }}
            >
              {conversation.unreadCount > 99 ? '99+' : conversation.unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  )
}
