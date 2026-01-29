import React, { useState, useRef, useCallback, useEffect } from 'react'
import { Send, Paperclip, X } from 'lucide-react'
import { useStore } from '../../store'

export const Composer: React.FC = () => {
  const activeConversationId = useStore((s) => s.activeConversationId)
  const sendMessage = useStore((s) => s.sendMessage)

  const [text, setText] = useState('')
  const [attachments, setAttachments] = useState<string[]>([])
  const [isSending, setIsSending] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const isDisabled = !activeConversationId
  const canSend = (text.trim().length > 0 || attachments.length > 0) && !isSending && !isDisabled

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = 'auto'
    const maxHeight = 6 * 24 // ~6 lines
    textarea.style.height = `${Math.min(textarea.scrollHeight, maxHeight)}px`
  }, [text])

  // Focus textarea when active conversation changes
  useEffect(() => {
    if (activeConversationId && textareaRef.current) {
      textareaRef.current.focus()
    }
  }, [activeConversationId])

  const handleSend = useCallback(async () => {
    if (!canSend) return
    const messageText = text.trim()
    const messageAttachments = [...attachments]

    setText('')
    setAttachments([])
    setIsSending(true)

    try {
      await sendMessage(messageText, messageAttachments.length > 0 ? messageAttachments : undefined)
    } catch (err) {
      console.error('Failed to send message:', err)
      // Restore text on failure
      setText(messageText)
      setAttachments(messageAttachments)
    } finally {
      setIsSending(false)
      textareaRef.current?.focus()
    }
  }, [canSend, text, attachments, sendMessage])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        handleSend()
      }
    },
    [handleSend]
  )

  const handleAttachClick = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return

    const paths: string[] = []
    for (let i = 0; i < files.length; i++) {
      // In Electron, file objects have a 'path' property
      const file = files[i] as File & { path?: string }
      if (file.path) {
        paths.push(file.path)
      }
    }

    setAttachments((prev) => [...prev, ...paths])

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [])

  const removeAttachment = useCallback((index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index))
  }, [])

  return (
    <div className="border-t border-ctx-border bg-ctx-surface/50 backdrop-blur-sm shrink-0">
      {/* Attachment previews */}
      {attachments.length > 0 && (
        <div className="flex items-center gap-2 px-4 pt-2 flex-wrap">
          {attachments.map((path, index) => {
            const fileName = path.split('/').pop() || path.split('\\').pop() || 'file'
            return (
              <div
                key={`${path}-${index}`}
                className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-ctx-card border border-ctx-border text-xs"
              >
                <Paperclip className="h-3 w-3 text-ctx-muted" />
                <span className="text-ctx-text max-w-32 truncate">{fileName}</span>
                <button
                  onClick={() => removeAttachment(index)}
                  className="flex items-center justify-center h-4 w-4 rounded-full hover:bg-ctx-hover text-ctx-muted hover:text-ctx-text transition-colors"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )
          })}
        </div>
      )}

      {/* Input row */}
      <div className="flex items-end gap-2 px-4 py-3">
        {/* Attachment button */}
        <button
          onClick={handleAttachClick}
          disabled={isDisabled}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ctx-muted hover:bg-ctx-hover hover:text-ctx-text transition-colors disabled:opacity-30 disabled:pointer-events-none"
          title="Attach file"
        >
          <Paperclip className="h-5 w-5" />
        </button>

        {/* Textarea */}
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isDisabled ? 'Select a conversation...' : 'Type a message...'}
            disabled={isDisabled}
            rows={1}
            className="w-full resize-none rounded-xl bg-ctx-card border border-ctx-border px-4 py-2.5 text-sm text-ctx-text placeholder:text-ctx-muted/50 focus:outline-none focus:ring-1 focus:ring-ctx-accent/50 focus:border-ctx-accent/50 transition-colors disabled:opacity-40 disabled:pointer-events-none scrollbar-thin"
            style={{ maxHeight: `${6 * 24}px` }}
          />
        </div>

        {/* Send button */}
        <button
          onClick={handleSend}
          disabled={!canSend}
          className={`
            flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-all
            ${canSend
              ? 'bg-ctx-accent hover:bg-ctx-accent-hover text-white shadow-lg shadow-ctx-accent/20'
              : 'text-ctx-muted/30 pointer-events-none'
            }
          `}
          title="Send message"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleFileSelect}
        className="hidden"
      />
    </div>
  )
}
