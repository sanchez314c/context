import React, { useEffect } from 'react'
import { useStore } from './store'
import { useEvents } from './hooks/useEvents'
import { TitleBar } from './components/TitleBar/TitleBar'
import { Sidebar } from './components/Sidebar/Sidebar'
import { ChatView } from './components/ChatView/ChatView'
import { SetupWizard } from './components/Setup/SetupWizard'
import { Settings } from './components/Settings/Settings'

const ChatLayout: React.FC = () => (
  <div className="flex flex-1 min-h-0">
    <Sidebar />
    <ChatView />
  </div>
)

const App: React.FC = () => {
  const view = useStore((s) => s.view)
  const setView = useStore((s) => s.setView)
  const loadAccounts = useStore((s) => s.loadAccounts)
  const loadConversations = useStore((s) => s.loadConversations)
  const loadSettings = useStore((s) => s.loadSettings)
  const accounts = useStore((s) => s.accounts)

  // Subscribe to main process events
  useEvents()

  // Initial data load
  useEffect(() => {
    const initialize = async () => {
      await Promise.all([
        loadAccounts(),
        loadSettings()
      ])
    }
    initialize()
  }, [loadAccounts, loadSettings])

  // After accounts load, check if we should show setup or load conversations
  useEffect(() => {
    const connectedAccounts = accounts.filter((a) => a.status === 'connected')

    if (accounts.length === 0) {
      // No accounts at all - might still be loading, or genuinely empty
      // If loadAccounts resolved and accounts is empty, show setup
      // We do a one-time check after initial load
    } else if (connectedAccounts.length === 0 && view === 'chat') {
      setView('setup')
    } else if (connectedAccounts.length > 0 && view !== 'settings') {
      loadConversations()
    }
  }, [accounts, view, setView, loadConversations])

  // After initial load, if no accounts exist, show setup
  useEffect(() => {
    const timer = setTimeout(async () => {
      const currentAccounts = useStore.getState().accounts
      if (currentAccounts.length === 0) {
        setView('setup')
      }
    }, 500)

    return () => clearTimeout(timer)
  }, [setView])

  return (
    <div className="flex h-screen w-screen flex-col bg-ctx-bg overflow-hidden">
      <TitleBar />
      <div className="flex flex-1 min-h-0">
        {view === 'setup' && <SetupWizard />}
        {view === 'settings' && <Settings />}
        {view === 'chat' && <ChatLayout />}
      </div>
    </div>
  )
}

export default App
