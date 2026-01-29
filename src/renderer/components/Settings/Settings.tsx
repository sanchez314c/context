import React, { useEffect, useState, useCallback } from 'react'
import {
  ArrowLeft,
  User,
  Palette,
  Bell,
  Info,
  Unplug,
  Plus,
  Monitor,
  Moon,
  Sun,
  Volume2,
  VolumeX,
  MinusCircle,
  Loader2
} from 'lucide-react'
import { Protocol, PROTOCOL_LABELS, PROTOCOL_COLORS } from '../../../shared/types'
import type { ProtocolAccount, AppSettings } from '../../../shared/types'
import { useStore } from '../../store'
import { APP_NAME, APP_VERSION } from '../../../shared/constants'

type SettingsSection = 'accounts' | 'appearance' | 'notifications' | 'about'

export const Settings: React.FC = () => {
  const setView = useStore((s) => s.setView)
  const accounts = useStore((s) => s.accounts)
  const settings = useStore((s) => s.settings)
  const loadSettings = useStore((s) => s.loadSettings)
  const loadAccounts = useStore((s) => s.loadAccounts)
  const updateSettings = useStore((s) => s.updateSettings)
  const disconnectAccount = useStore((s) => s.disconnectAccount)

  const [activeSection, setActiveSection] = useState<SettingsSection>('accounts')
  const [disconnecting, setDisconnecting] = useState<Protocol | null>(null)

  useEffect(() => {
    loadSettings()
    loadAccounts()
  }, [loadSettings, loadAccounts])

  const handleDisconnect = useCallback(
    async (protocol: Protocol) => {
      setDisconnecting(protocol)
      try {
        await disconnectAccount(protocol)
      } finally {
        setDisconnecting(null)
      }
    },
    [disconnectAccount]
  )

  const handleThemeChange = useCallback(
    (theme: AppSettings['theme']) => {
      updateSettings({ theme })
    },
    [updateSettings]
  )

  const handleFontSizeChange = useCallback(
    (fontSize: number) => {
      updateSettings({ fontSize })
    },
    [updateSettings]
  )

  const handleNotificationsToggle = useCallback(
    (enabled: boolean) => {
      updateSettings({ notifications: enabled })
    },
    [updateSettings]
  )

  const handleNotificationSoundToggle = useCallback(
    (enabled: boolean) => {
      updateSettings({ notificationSound: enabled })
    },
    [updateSettings]
  )

  const sections: Array<{ id: SettingsSection; label: string; icon: React.ReactNode }> = [
    { id: 'accounts', label: 'Accounts', icon: <User className="h-4 w-4" /> },
    { id: 'appearance', label: 'Appearance', icon: <Palette className="h-4 w-4" /> },
    { id: 'notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
    { id: 'about', label: 'About', icon: <Info className="h-4 w-4" /> }
  ]

  return (
    <div className="flex h-full w-full bg-ctx-bg">
      {/* Sidebar nav */}
      <div className="flex w-56 flex-col bg-ctx-surface border-r border-ctx-border shrink-0">
        {/* Back button */}
        <button
          onClick={() => setView('chat')}
          className="flex items-center gap-2 px-4 py-3 text-sm text-ctx-muted hover:text-ctx-text transition-colors border-b border-ctx-border"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to chats
        </button>

        {/* Section links */}
        <nav className="flex flex-col gap-1 p-2 mt-2">
          {sections.map((section) => (
            <button
              key={section.id}
              onClick={() => setActiveSection(section.id)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                activeSection === section.id
                  ? 'bg-ctx-accent/15 text-ctx-accent font-medium'
                  : 'text-ctx-muted hover:bg-ctx-hover hover:text-ctx-text'
              }`}
            >
              {section.icon}
              {section.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Content area */}
      <div className="flex-1 overflow-y-auto scrollbar-thin p-8 max-w-2xl">
        {activeSection === 'accounts' && (
          <AccountsSection
            accounts={accounts}
            disconnecting={disconnecting}
            onDisconnect={handleDisconnect}
            onAddAccount={() => setView('setup')}
          />
        )}

        {activeSection === 'appearance' && (
          <AppearanceSection
            settings={settings}
            onThemeChange={handleThemeChange}
            onFontSizeChange={handleFontSizeChange}
          />
        )}

        {activeSection === 'notifications' && (
          <NotificationsSection
            settings={settings}
            onNotificationsToggle={handleNotificationsToggle}
            onSoundToggle={handleNotificationSoundToggle}
          />
        )}

        {activeSection === 'about' && <AboutSection />}
      </div>
    </div>
  )
}

// ── Accounts Section ─────────────────────────────────────────────────────────

interface AccountsSectionProps {
  accounts: ProtocolAccount[]
  disconnecting: Protocol | null
  onDisconnect: (protocol: Protocol) => void
  onAddAccount: () => void
}

const AccountsSection: React.FC<AccountsSectionProps> = ({
  accounts,
  disconnecting,
  onDisconnect,
  onAddAccount
}) => {
  const connectedAccounts = accounts.filter((a) => a.status !== 'disconnected')

  return (
    <div>
      <h2 className="text-xl font-bold text-ctx-text mb-1">Accounts</h2>
      <p className="text-sm text-ctx-muted mb-6">Manage your connected messaging accounts</p>

      {connectedAccounts.length === 0 ? (
        <div className="flex flex-col items-center py-12 text-center">
          <Unplug className="h-10 w-10 text-ctx-muted/30 mb-3" />
          <p className="text-sm text-ctx-muted">No accounts connected</p>
          <p className="text-xs text-ctx-muted/60 mt-1 mb-4">
            Connect a messaging service to get started
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3 mb-6">
          {connectedAccounts.map((account) => {
            const color = PROTOCOL_COLORS[account.protocol]
            const label = PROTOCOL_LABELS[account.protocol]
            const isDisconnecting = disconnecting === account.protocol

            return (
              <div
                key={account.id}
                className="flex items-center gap-4 p-4 rounded-xl bg-ctx-surface border border-ctx-border"
              >
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white font-bold text-sm"
                  style={{ backgroundColor: color }}
                >
                  {label.charAt(0)}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-ctx-text">{label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                        account.status === 'connected'
                          ? 'bg-green-500/10 text-green-400'
                          : account.status === 'connecting'
                            ? 'bg-yellow-500/10 text-yellow-400'
                            : 'bg-red-500/10 text-red-400'
                      }`}
                    >
                      {account.status}
                    </span>
                  </div>
                  <p className="text-xs text-ctx-muted mt-0.5">
                    {account.displayName || account.phoneNumber || account.username || 'Connected'}
                  </p>
                </div>

                <button
                  onClick={() => onDisconnect(account.protocol)}
                  disabled={isDisconnecting}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                >
                  {isDisconnecting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <MinusCircle className="h-3.5 w-3.5" />
                  )}
                  Disconnect
                </button>
              </div>
            )
          })}
        </div>
      )}

      <button
        onClick={onAddAccount}
        className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-ctx-card border border-ctx-border hover:bg-ctx-hover text-sm font-medium text-ctx-text transition-colors"
      >
        <Plus className="h-4 w-4" />
        Add account
      </button>
    </div>
  )
}

// ── Appearance Section ───────────────────────────────────────────────────────

interface AppearanceSectionProps {
  settings: AppSettings | null
  onThemeChange: (theme: AppSettings['theme']) => void
  onFontSizeChange: (size: number) => void
}

const AppearanceSection: React.FC<AppearanceSectionProps> = ({
  settings,
  onThemeChange,
  onFontSizeChange
}) => {
  const currentTheme = settings?.theme || 'dark'
  const currentFontSize = settings?.fontSize || 14

  const themes: Array<{ value: AppSettings['theme']; label: string; icon: React.ReactNode }> = [
    { value: 'dark', label: 'Dark', icon: <Moon className="h-5 w-5" /> },
    { value: 'light', label: 'Light', icon: <Sun className="h-5 w-5" /> },
    { value: 'system', label: 'System', icon: <Monitor className="h-5 w-5" /> }
  ]

  return (
    <div>
      <h2 className="text-xl font-bold text-ctx-text mb-1">Appearance</h2>
      <p className="text-sm text-ctx-muted mb-6">Customize the look and feel</p>

      {/* Theme selector */}
      <div className="mb-8">
        <h3 className="text-sm font-medium text-ctx-text mb-3">Theme</h3>
        <div className="grid grid-cols-3 gap-3">
          {themes.map((theme) => (
            <button
              key={theme.value}
              onClick={() => onThemeChange(theme.value)}
              className={`flex flex-col items-center gap-2 p-4 rounded-xl border transition-colors ${
                currentTheme === theme.value
                  ? 'bg-ctx-accent/10 border-ctx-accent/40 text-ctx-accent'
                  : 'bg-ctx-surface border-ctx-border text-ctx-muted hover:bg-ctx-hover'
              }`}
            >
              {theme.icon}
              <span className="text-xs font-medium">{theme.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Font size */}
      <div>
        <h3 className="text-sm font-medium text-ctx-text mb-3">
          Font size: {currentFontSize}px
        </h3>
        <div className="flex items-center gap-4">
          <span className="text-xs text-ctx-muted">A</span>
          <input
            type="range"
            min={12}
            max={20}
            step={1}
            value={currentFontSize}
            onChange={(e) => onFontSizeChange(Number(e.target.value))}
            className="flex-1 h-1.5 rounded-full bg-ctx-card appearance-none cursor-pointer accent-ctx-accent"
          />
          <span className="text-lg text-ctx-muted">A</span>
        </div>
      </div>
    </div>
  )
}

// ── Notifications Section ────────────────────────────────────────────────────

interface NotificationsSectionProps {
  settings: AppSettings | null
  onNotificationsToggle: (enabled: boolean) => void
  onSoundToggle: (enabled: boolean) => void
}

const NotificationsSection: React.FC<NotificationsSectionProps> = ({
  settings,
  onNotificationsToggle,
  onSoundToggle
}) => {
  const notificationsEnabled = settings?.notifications ?? true
  const soundEnabled = settings?.notificationSound ?? true

  return (
    <div>
      <h2 className="text-xl font-bold text-ctx-text mb-1">Notifications</h2>
      <p className="text-sm text-ctx-muted mb-6">Control how you receive notifications</p>

      <div className="flex flex-col gap-4">
        <ToggleRow
          label="Desktop notifications"
          description="Show notifications for new messages"
          enabled={notificationsEnabled}
          onToggle={onNotificationsToggle}
          icon={<Bell className="h-5 w-5" />}
        />
        <ToggleRow
          label="Notification sounds"
          description="Play a sound when a notification arrives"
          enabled={soundEnabled}
          onToggle={onSoundToggle}
          icon={soundEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
        />
      </div>
    </div>
  )
}

interface ToggleRowProps {
  label: string
  description: string
  enabled: boolean
  onToggle: (enabled: boolean) => void
  icon: React.ReactNode
}

const ToggleRow: React.FC<ToggleRowProps> = ({ label, description, enabled, onToggle, icon }) => (
  <div className="flex items-center gap-4 p-4 rounded-xl bg-ctx-surface border border-ctx-border">
    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ctx-card text-ctx-muted shrink-0">
      {icon}
    </div>
    <div className="flex-1">
      <p className="text-sm font-medium text-ctx-text">{label}</p>
      <p className="text-xs text-ctx-muted mt-0.5">{description}</p>
    </div>
    <button
      onClick={() => onToggle(!enabled)}
      className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
        enabled ? 'bg-ctx-accent' : 'bg-ctx-card border border-ctx-border'
      }`}
    >
      <div
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
          enabled ? 'translate-x-5' : 'translate-x-0.5'
        }`}
      />
    </button>
  </div>
)

// ── About Section ────────────────────────────────────────────────────────────

const AboutSection: React.FC = () => (
  <div>
    <h2 className="text-xl font-bold text-ctx-text mb-1">About</h2>
    <p className="text-sm text-ctx-muted mb-6">Application information</p>

    <div className="flex flex-col items-center py-8 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-ctx-accent/10 border border-ctx-accent/20 mb-4">
        <span className="text-2xl font-bold text-ctx-accent">C</span>
      </div>
      <h3 className="text-lg font-bold text-ctx-text">{APP_NAME}</h3>
      <p className="text-xs text-ctx-muted mt-1">Version {APP_VERSION}</p>
      <p className="text-xs text-ctx-muted mt-4 max-w-sm leading-relaxed">
        A unified messenger that brings all your conversations together.
        Built with Electron, React, and TypeScript.
      </p>

      <div className="flex items-center gap-4 mt-6">
        {Object.values(Protocol).map((protocol) => (
          <div
            key={protocol}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-white text-[10px] font-bold"
            style={{ backgroundColor: PROTOCOL_COLORS[protocol] }}
          >
            {PROTOCOL_LABELS[protocol].charAt(0)}
          </div>
        ))}
      </div>
    </div>
  </div>
)
