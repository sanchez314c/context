import { useEffect } from 'react'
import { EVENTS } from '../../shared/constants'
import type {
  Message,
  Conversation,
  UnifiedContact,
  Protocol,
  AccountStatus
} from '../../shared/types'
import { useStore } from '../store'

export function useEvents(): void {
  const handleNewMessage = useStore((s) => s.handleNewMessage)
  const handleMessageUpdated = useStore((s) => s.handleMessageUpdated)
  const handleMessageDeleted = useStore((s) => s.handleMessageDeleted)
  const handleConversationUpdated = useStore((s) => s.handleConversationUpdated)
  const handleAccountStatusChanged = useStore((s) => s.handleAccountStatusChanged)
  const handleContactUpdated = useStore((s) => s.handleContactUpdated)

  useEffect(() => {
    const cleanups: Array<() => void> = []

    const unsub1 = window.context.on(EVENTS.NEW_MESSAGE, (...args: unknown[]) => {
      handleNewMessage(args[0] as Message)
    })
    cleanups.push(unsub1)

    const unsub2 = window.context.on(EVENTS.MESSAGE_UPDATED, (...args: unknown[]) => {
      handleMessageUpdated(args[0] as Message)
    })
    cleanups.push(unsub2)

    const unsub3 = window.context.on(EVENTS.MESSAGE_DELETED, (...args: unknown[]) => {
      handleMessageDeleted(args[0] as { messageId: string; conversationId: string })
    })
    cleanups.push(unsub3)

    const unsub4 = window.context.on(EVENTS.CONVERSATION_UPDATED, (...args: unknown[]) => {
      handleConversationUpdated(args[0] as Conversation)
    })
    cleanups.push(unsub4)

    const unsub5 = window.context.on(EVENTS.ACCOUNT_STATUS_CHANGED, (...args: unknown[]) => {
      handleAccountStatusChanged(
        args[0] as { protocol: Protocol; status: AccountStatus; error?: string }
      )
    })
    cleanups.push(unsub5)

    const unsub6 = window.context.on(EVENTS.CONTACT_UPDATED, (...args: unknown[]) => {
      handleContactUpdated(args[0] as UnifiedContact)
    })
    cleanups.push(unsub6)

    return () => {
      cleanups.forEach((fn) => fn())
    }
  }, [
    handleNewMessage,
    handleMessageUpdated,
    handleMessageDeleted,
    handleConversationUpdated,
    handleAccountStatusChanged,
    handleContactUpdated
  ])
}
