import React from 'react'
import { MessageSquare, ArrowRight } from 'lucide-react'
import { useStore } from '../store'

interface EmptyStateProps {
  hasAccounts: boolean
}

export const EmptyState: React.FC<EmptyStateProps> = ({ hasAccounts }) => {
  const setView = useStore((s) => s.setView)

  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-ctx-bg">
      <div className="flex flex-col items-center gap-6 max-w-sm text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-ctx-surface border border-ctx-border">
          <MessageSquare className="h-10 w-10 text-ctx-accent" />
        </div>

        {hasAccounts ? (
          <>
            <div>
              <h2 className="text-xl font-semibold text-ctx-text mb-2">
                Select a conversation
              </h2>
              <p className="text-sm text-ctx-muted leading-relaxed">
                Choose a conversation from the sidebar to start chatting, or search for a
                contact to begin a new one.
              </p>
            </div>
          </>
        ) : (
          <>
            <div>
              <h2 className="text-xl font-semibold text-ctx-text mb-2">
                Welcome to Context
              </h2>
              <p className="text-sm text-ctx-muted leading-relaxed">
                Connect a messaging service to get started. Bring all your conversations
                together in one place.
              </p>
            </div>
            <button
              onClick={() => setView('setup')}
              className="flex items-center gap-2 px-6 py-3 rounded-lg bg-ctx-accent hover:bg-ctx-accent-hover text-white font-medium text-sm transition-smooth"
            >
              Connect an account
              <ArrowRight className="h-4 w-4" />
            </button>
          </>
        )}
      </div>
    </div>
  )
}
