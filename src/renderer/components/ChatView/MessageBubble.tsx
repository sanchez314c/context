import React from 'react'
import { format } from 'date-fns'
import { Check, CheckCheck, Clock, AlertCircle, FileIcon, Image as ImageIcon } from 'lucide-react'
import type { Message, MessageAttachment } from '../../../shared/types'

interface MessageBubbleProps {
  message: Message
  showSender: boolean
}

function linkify(text: string): React.ReactNode[] {
  const urlRegex = /(https?:\/\/[^\s<]+[^<.,:;"')\]\s])/g
  const parts = text.split(urlRegex)
  const result: React.ReactNode[] = []

  parts.forEach((part, i) => {
    if (urlRegex.test(part)) {
      result.push(
        <a
          key={i}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-ctx-accent hover:text-ctx-accent-hover underline break-all"
          onClick={(e) => e.stopPropagation()}
        >
          {part}
        </a>
      )
    } else if (part) {
      result.push(<span key={i}>{part}</span>)
    }
  })

  return result
}

function StatusIcon({ status }: { status: Message['status'] }) {
  switch (status) {
    case 'sending':
      return <Clock className="h-3 w-3 text-ctx-muted/60" />
    case 'sent':
      return <Check className="h-3 w-3 text-ctx-muted/60" />
    case 'delivered':
      return <CheckCheck className="h-3 w-3 text-ctx-muted/60" />
    case 'read':
      return <CheckCheck className="h-3 w-3 text-ctx-accent" />
    case 'failed':
      return <AlertCircle className="h-3 w-3 text-red-400" />
    default:
      return null
  }
}

function AttachmentPreview({ attachment }: { attachment: MessageAttachment }) {
  if (attachment.type === 'image') {
    const src = attachment.localPath || attachment.url || attachment.thumbnail
    return (
      <div className="mt-1 overflow-hidden rounded-lg max-w-xs">
        {src ? (
          <img
            src={src}
            alt={attachment.fileName}
            className="w-full h-auto max-h-64 object-cover rounded-lg"
            loading="lazy"
          />
        ) : (
          <div className="flex items-center gap-2 p-3 bg-ctx-surface/50 rounded-lg">
            <ImageIcon className="h-5 w-5 text-ctx-muted" />
            <span className="text-xs text-ctx-muted">{attachment.fileName}</span>
          </div>
        )}
      </div>
    )
  }

  if (attachment.type === 'video') {
    const src = attachment.localPath || attachment.url
    return (
      <div className="mt-1 overflow-hidden rounded-lg max-w-xs">
        {src ? (
          <video
            src={src}
            controls
            className="w-full h-auto max-h-64 rounded-lg"
            preload="metadata"
          />
        ) : (
          <div className="flex items-center gap-2 p-3 bg-ctx-surface/50 rounded-lg">
            <FileIcon className="h-5 w-5 text-ctx-muted" />
            <span className="text-xs text-ctx-muted">{attachment.fileName}</span>
          </div>
        )}
      </div>
    )
  }

  if (attachment.type === 'audio') {
    const src = attachment.localPath || attachment.url
    return (
      <div className="mt-1 max-w-xs">
        {src ? (
          <audio src={src} controls className="w-full h-8" preload="metadata" />
        ) : (
          <div className="flex items-center gap-2 p-3 bg-ctx-surface/50 rounded-lg">
            <FileIcon className="h-5 w-5 text-ctx-muted" />
            <span className="text-xs text-ctx-muted">{attachment.fileName}</span>
          </div>
        )}
      </div>
    )
  }

  // Generic file
  const sizeStr = attachment.size
    ? attachment.size > 1_048_576
      ? `${(attachment.size / 1_048_576).toFixed(1)} MB`
      : `${(attachment.size / 1024).toFixed(0)} KB`
    : ''

  return (
    <div className="mt-1 flex items-center gap-3 p-3 bg-ctx-surface/50 rounded-lg max-w-xs">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-ctx-accent/20">
        <FileIcon className="h-4 w-4 text-ctx-accent" />
      </div>
      <div className="flex flex-col min-w-0">
        <span className="text-xs font-medium text-ctx-text truncate">{attachment.fileName}</span>
        {sizeStr && <span className="text-[10px] text-ctx-muted">{sizeStr}</span>}
      </div>
    </div>
  )
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ message, showSender }) => {
  if (message.isDeleted) {
    return (
      <div
        className={`flex ${message.isOutgoing ? 'justify-end' : 'justify-start'} px-4 mb-1 message-enter`}
      >
        <div className="max-w-[70%] px-3 py-2 rounded-2xl bg-ctx-card/50 border border-ctx-border/50">
          <p className="text-xs text-ctx-muted italic">This message was deleted</p>
        </div>
      </div>
    )
  }

  if (message.type === 'system') {
    return (
      <div className="flex justify-center px-4 my-2 message-enter">
        <span className="text-[11px] text-ctx-muted bg-ctx-surface/50 px-3 py-1 rounded-full">
          {message.text}
        </span>
      </div>
    )
  }

  const isOutgoing = message.isOutgoing
  const time = format(new Date(message.timestamp), 'HH:mm')

  return (
    <div
      className={`flex ${isOutgoing ? 'justify-end' : 'justify-start'} px-4 mb-1 message-enter`}
    >
      <div className={`max-w-[70%] ${isOutgoing ? 'items-end' : 'items-start'}`}>
        {/* Sender name (group chats) */}
        {showSender && !isOutgoing && (
          <p className="text-[11px] font-medium text-ctx-accent mb-0.5 px-1">
            {message.senderName}
          </p>
        )}

        {/* Reply preview */}
        {message.replyToId && (
          <div
            className={`mb-1 px-3 py-1.5 rounded-lg border-l-2 border-ctx-accent bg-ctx-surface/60 ${
              isOutgoing ? 'ml-auto' : ''
            }`}
          >
            <p className="text-[10px] text-ctx-muted truncate">Replying to a message</p>
          </div>
        )}

        {/* Message bubble */}
        <div
          className={`
            px-3 py-2 rounded-2xl inline-block
            ${isOutgoing
              ? 'bg-ctx-accent text-white rounded-br-md'
              : 'bg-ctx-card text-ctx-text rounded-bl-md border border-ctx-border/50'
            }
          `}
        >
          {/* Text content */}
          {message.text && (
            <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
              {linkify(message.text)}
            </p>
          )}

          {/* Attachments */}
          {message.attachments.length > 0 && (
            <div className="flex flex-col gap-1">
              {message.attachments.map((att) => (
                <AttachmentPreview key={att.id} attachment={att} />
              ))}
            </div>
          )}

          {/* Footer: time + status */}
          <div
            className={`flex items-center gap-1 mt-1 ${
              isOutgoing ? 'justify-end' : 'justify-start'
            }`}
          >
            <span
              className={`text-[10px] ${
                isOutgoing ? 'text-white/60' : 'text-ctx-muted/60'
              }`}
            >
              {time}
            </span>
            {message.editedAt && (
              <span
                className={`text-[10px] ${
                  isOutgoing ? 'text-white/40' : 'text-ctx-muted/40'
                }`}
              >
                (edited)
              </span>
            )}
            {isOutgoing && <StatusIcon status={message.status} />}
          </div>
        </div>

        {/* Reactions */}
        {message.reactions.length > 0 && (
          <div className={`flex gap-1 mt-0.5 ${isOutgoing ? 'justify-end' : 'justify-start'}`}>
            {groupReactions(message.reactions).map(({ emoji, count }) => (
              <span
                key={emoji}
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-ctx-surface border border-ctx-border text-[11px]"
              >
                <span>{emoji}</span>
                {count > 1 && (
                  <span className="text-[9px] text-ctx-muted">{count}</span>
                )}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function groupReactions(reactions: Message['reactions']): Array<{ emoji: string; count: number }> {
  const map = new Map<string, number>()
  for (const r of reactions) {
    map.set(r.emoji, (map.get(r.emoji) || 0) + 1)
  }
  return Array.from(map.entries()).map(([emoji, count]) => ({ emoji, count }))
}
