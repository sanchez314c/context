import React, { useState, useEffect, useCallback } from 'react'
import {
  MessageSquare,
  ArrowRight,
  ArrowLeft,
  Check,
  Phone,
  QrCode,
  Server,
  Lock,
  Loader2,
  X
} from 'lucide-react'
import { Protocol, PROTOCOL_LABELS, PROTOCOL_COLORS } from '../../../shared/types'
import type { AccountStatus } from '../../../shared/types'
import { EVENTS } from '../../../shared/constants'
import { useStore } from '../../store'

type SetupStep = 'welcome' | 'protocols' | 'done'

interface ProtocolCardData {
  protocol: Protocol
  description: string
  connectMethod: 'phone' | 'qr' | 'server'
}

const protocolCards: ProtocolCardData[] = [
  {
    protocol: Protocol.Telegram,
    description: 'Cloud-based messaging with end-to-end encrypted secret chats.',
    connectMethod: 'phone'
  },
  {
    protocol: Protocol.WhatsApp,
    description: 'End-to-end encrypted messaging for over 2 billion users.',
    connectMethod: 'qr'
  },
  {
    protocol: Protocol.Signal,
    description: 'Private messenger with state-of-the-art encryption.',
    connectMethod: 'phone'
  },
  {
    protocol: Protocol.iMessage,
    description: 'Apple\'s messaging platform via BlueBubbles bridge server.',
    connectMethod: 'server'
  },
  {
    protocol: Protocol.Messenger,
    description: 'Facebook Messenger for friends and communities.',
    connectMethod: 'phone'
  }
]

export const SetupWizard: React.FC = () => {
  const [step, setStep] = useState<SetupStep>('welcome')
  const [connectingProtocol, setConnectingProtocol] = useState<Protocol | null>(null)
  const [connectedProtocols, setConnectedProtocols] = useState<Set<Protocol>>(new Set())

  const connectAccount = useStore((s) => s.connectAccount)
  const setView = useStore((s) => s.setView)
  const accounts = useStore((s) => s.accounts)
  const loadAccounts = useStore((s) => s.loadAccounts)
  const loadConversations = useStore((s) => s.loadConversations)

  // Sync connected protocols from accounts
  useEffect(() => {
    const connected = new Set<Protocol>()
    accounts.forEach((a) => {
      if (a.status === 'connected') connected.add(a.protocol)
    })
    setConnectedProtocols(connected)
  }, [accounts])

  const handleFinish = useCallback(async () => {
    await loadAccounts()
    await loadConversations()
    setView('chat')
  }, [loadAccounts, loadConversations, setView])

  return (
    <div className="flex h-full w-full items-center justify-center bg-ctx-bg overflow-y-auto">
      <div className="w-full max-w-2xl px-6 py-12">
        {step === 'welcome' && (
          <WelcomeStep onNext={() => setStep('protocols')} />
        )}

        {step === 'protocols' && (
          <ProtocolsStep
            connectingProtocol={connectingProtocol}
            connectedProtocols={connectedProtocols}
            onConnect={(protocol) => setConnectingProtocol(protocol)}
            onConnectDone={() => {
              setConnectingProtocol(null)
              loadAccounts()
            }}
            onBack={() => setStep('welcome')}
            onNext={() => setStep('done')}
            connectAccount={connectAccount}
          />
        )}

        {step === 'done' && (
          <DoneStep
            connectedCount={connectedProtocols.size}
            onFinish={handleFinish}
          />
        )}
      </div>
    </div>
  )
}

// ── Welcome Step ─────────────────────────────────────────────────────────────

interface WelcomeStepProps {
  onNext: () => void
}

const WelcomeStep: React.FC<WelcomeStepProps> = ({ onNext }) => (
  <div className="flex flex-col items-center text-center gap-8 animate-in">
    <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-ctx-accent/10 border border-ctx-accent/20">
      <MessageSquare className="h-12 w-12 text-ctx-accent" />
    </div>

    <div>
      <h1 className="text-3xl font-bold text-ctx-text mb-3">Welcome to Context</h1>
      <p className="text-base text-ctx-muted max-w-md leading-relaxed">
        Your unified messenger. Connect iMessage, WhatsApp, Telegram, Signal, and Messenger
        in one beautiful interface.
      </p>
    </div>

    <button
      onClick={onNext}
      className="flex items-center gap-2 px-8 py-3 rounded-xl bg-ctx-accent hover:bg-ctx-accent-hover text-white font-semibold transition-colors"
    >
      Get started
      <ArrowRight className="h-4 w-4" />
    </button>

    <p className="text-xs text-ctx-muted/60">
      Your data stays on your device. No third-party servers.
    </p>
  </div>
)

// ── Protocols Step ───────────────────────────────────────────────────────────

interface ProtocolsStepProps {
  connectingProtocol: Protocol | null
  connectedProtocols: Set<Protocol>
  onConnect: (protocol: Protocol) => void
  onConnectDone: () => void
  onBack: () => void
  onNext: () => void
  connectAccount: (protocol: Protocol, config: Record<string, unknown>) => Promise<void>
}

const ProtocolsStep: React.FC<ProtocolsStepProps> = ({
  connectingProtocol,
  connectedProtocols,
  onConnect,
  onConnectDone,
  onBack,
  onNext,
  connectAccount
}) => {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex items-center gap-1 text-sm text-ctx-muted hover:text-ctx-text transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
        <button
          onClick={onNext}
          className="flex items-center gap-1 text-sm text-ctx-accent hover:text-ctx-accent-hover font-medium transition-colors"
        >
          {connectedProtocols.size > 0 ? 'Continue' : 'Skip for now'}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      <div className="text-center mb-2">
        <h2 className="text-2xl font-bold text-ctx-text mb-2">Connect your accounts</h2>
        <p className="text-sm text-ctx-muted">Choose which services to connect</p>
      </div>

      {/* Protocol cards */}
      <div className="grid gap-3">
        {protocolCards.map((card) => {
          const isConnected = connectedProtocols.has(card.protocol)
          const isConnecting = connectingProtocol === card.protocol

          if (isConnecting) {
            return (
              <ConnectForm
                key={card.protocol}
                card={card}
                onCancel={onConnectDone}
                onSuccess={onConnectDone}
                connectAccount={connectAccount}
              />
            )
          }

          return (
            <ProtocolCard
              key={card.protocol}
              card={card}
              isConnected={isConnected}
              onConnect={() => onConnect(card.protocol)}
            />
          )
        })}
      </div>
    </div>
  )
}

// ── Protocol Card ────────────────────────────────────────────────────────────

interface ProtocolCardProps {
  card: ProtocolCardData
  isConnected: boolean
  onConnect: () => void
}

const ProtocolCard: React.FC<ProtocolCardProps> = ({ card, isConnected, onConnect }) => {
  const color = PROTOCOL_COLORS[card.protocol]
  const label = PROTOCOL_LABELS[card.protocol]

  return (
    <div className="flex items-center gap-4 p-4 rounded-xl bg-ctx-surface border border-ctx-border hover:border-ctx-border/80 transition-colors">
      {/* Protocol icon */}
      <div
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white font-bold text-sm"
        style={{ backgroundColor: color }}
      >
        {label.charAt(0)}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <h3 className="text-sm font-semibold text-ctx-text">{label}</h3>
        <p className="text-xs text-ctx-muted mt-0.5">{card.description}</p>
      </div>

      {/* Connect button */}
      {isConnected ? (
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-500/10 text-green-400 text-xs font-medium shrink-0">
          <Check className="h-3.5 w-3.5" />
          Connected
        </div>
      ) : (
        <button
          onClick={onConnect}
          className="px-4 py-1.5 rounded-lg bg-ctx-card border border-ctx-border hover:bg-ctx-hover text-sm font-medium text-ctx-text transition-colors shrink-0"
        >
          Connect
        </button>
      )}
    </div>
  )
}

// ── Connect Form ─────────────────────────────────────────────────────────────

interface ConnectFormProps {
  card: ProtocolCardData
  onCancel: () => void
  onSuccess: () => void
  connectAccount: (protocol: Protocol, config: Record<string, unknown>) => Promise<void>
}

const ConnectForm: React.FC<ConnectFormProps> = ({ card, onCancel, onSuccess, connectAccount }) => {
  const color = PROTOCOL_COLORS[card.protocol]
  const label = PROTOCOL_LABELS[card.protocol]

  const [phoneNumber, setPhoneNumber] = useState('')
  const [authCode, setAuthCode] = useState('')
  const [serverUrl, setServerUrl] = useState('')
  const [password, setPassword] = useState('')
  const [qrData, setQrData] = useState<string | null>(null)
  const [status, setStatus] = useState<'input' | 'waiting-code' | 'waiting-qr' | 'connecting' | 'error'>('input')
  const [errorMessage, setErrorMessage] = useState('')

  // Listen for QR code events
  useEffect(() => {
    if (card.connectMethod !== 'qr') return

    const cleanup = window.context.on(EVENTS.QR_CODE, (...args: unknown[]) => {
      const data = args[0] as { protocol: Protocol; qrData: string }
      if (data.protocol === card.protocol) {
        setQrData(data.qrData)
        setStatus('waiting-qr')
      }
    })

    return cleanup
  }, [card.protocol, card.connectMethod])

  // Listen for auth code required events
  useEffect(() => {
    const cleanup = window.context.on(EVENTS.AUTH_CODE_REQUIRED, (...args: unknown[]) => {
      const data = args[0] as { protocol: Protocol; phoneNumber: string }
      if (data.protocol === card.protocol) {
        setStatus('waiting-code')
      }
    })

    return cleanup
  }, [card.protocol])

  // Listen for account status changes
  useEffect(() => {
    const cleanup = window.context.on(EVENTS.ACCOUNT_STATUS_CHANGED, (...args: unknown[]) => {
      const data = args[0] as { protocol: Protocol; status: AccountStatus; error?: string }
      if (data.protocol === card.protocol) {
        if (data.status === 'connected') {
          onSuccess()
        } else if (data.status === 'error') {
          setStatus('error')
          setErrorMessage(data.error || 'Connection failed')
        }
      }
    })

    return cleanup
  }, [card.protocol, onSuccess])

  const handleConnect = useCallback(async () => {
    setStatus('connecting')
    setErrorMessage('')

    try {
      let config: Record<string, unknown> = {}

      if (card.connectMethod === 'phone') {
        config = { phoneNumber }
      } else if (card.connectMethod === 'qr') {
        config = {}
      } else if (card.connectMethod === 'server') {
        config = { serverUrl, password }
      }

      await connectAccount(card.protocol, config)

      // If QR-based, wait for QR event; if phone-based, may need code
      if (card.connectMethod === 'qr') {
        setStatus('waiting-qr')
      } else if (card.connectMethod === 'phone') {
        setStatus('waiting-code')
      }
    } catch (err) {
      setStatus('error')
      setErrorMessage(err instanceof Error ? err.message : 'Connection failed')
    }
  }, [card, phoneNumber, serverUrl, password, connectAccount])

  const handleSubmitCode = useCallback(async () => {
    setStatus('connecting')
    try {
      await connectAccount(card.protocol, { phoneNumber, authCode })
    } catch (err) {
      setStatus('error')
      setErrorMessage(err instanceof Error ? err.message : 'Invalid code')
    }
  }, [card.protocol, phoneNumber, authCode, connectAccount])

  return (
    <div className="p-4 rounded-xl bg-ctx-surface border-2 transition-colors" style={{ borderColor: color + '40' }}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-lg text-white font-bold text-sm"
            style={{ backgroundColor: color }}
          >
            {label.charAt(0)}
          </div>
          <h3 className="text-sm font-semibold text-ctx-text">Connect {label}</h3>
        </div>
        <button
          onClick={onCancel}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-ctx-muted hover:bg-ctx-hover hover:text-ctx-text transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Phone number input */}
      {card.connectMethod === 'phone' && status === 'input' && (
        <div className="flex flex-col gap-3">
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ctx-muted" />
            <input
              type="tel"
              placeholder="+1 (555) 123-4567"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              className="w-full rounded-lg bg-ctx-card border border-ctx-border py-2.5 pl-10 pr-3 text-sm text-ctx-text placeholder:text-ctx-muted/50 focus:outline-none focus:ring-1 focus:ring-ctx-accent/50"
              autoFocus
            />
          </div>
          <button
            onClick={handleConnect}
            disabled={!phoneNumber.trim()}
            className="w-full py-2.5 rounded-lg bg-ctx-accent hover:bg-ctx-accent-hover disabled:opacity-30 disabled:pointer-events-none text-white text-sm font-medium transition-colors"
          >
            Send verification code
          </button>
        </div>
      )}

      {/* Auth code input */}
      {status === 'waiting-code' && (
        <div className="flex flex-col gap-3">
          <p className="text-xs text-ctx-muted">
            A verification code has been sent to your device. Enter it below.
          </p>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ctx-muted" />
            <input
              type="text"
              placeholder="Enter verification code"
              value={authCode}
              onChange={(e) => setAuthCode(e.target.value)}
              className="w-full rounded-lg bg-ctx-card border border-ctx-border py-2.5 pl-10 pr-3 text-sm text-ctx-text placeholder:text-ctx-muted/50 focus:outline-none focus:ring-1 focus:ring-ctx-accent/50 tracking-widest text-center font-mono"
              autoFocus
              maxLength={8}
            />
          </div>
          <button
            onClick={handleSubmitCode}
            disabled={!authCode.trim()}
            className="w-full py-2.5 rounded-lg bg-ctx-accent hover:bg-ctx-accent-hover disabled:opacity-30 disabled:pointer-events-none text-white text-sm font-medium transition-colors"
          >
            Verify
          </button>
        </div>
      )}

      {/* QR code display */}
      {card.connectMethod === 'qr' && (status === 'input' || status === 'waiting-qr') && (
        <div className="flex flex-col items-center gap-3">
          {qrData ? (
            <>
              <div className="p-3 bg-white rounded-xl">
                <img src={qrData} alt="QR Code" className="w-48 h-48" />
              </div>
              <p className="text-xs text-ctx-muted text-center">
                Scan this QR code with {label} on your phone
              </p>
            </>
          ) : (
            <>
              <div className="flex flex-col items-center gap-2 py-4">
                {status === 'input' ? (
                  <>
                    <QrCode className="h-12 w-12 text-ctx-muted/30" />
                    <p className="text-xs text-ctx-muted">Click below to generate a QR code</p>
                    <button
                      onClick={handleConnect}
                      className="mt-2 px-6 py-2.5 rounded-lg bg-ctx-accent hover:bg-ctx-accent-hover text-white text-sm font-medium transition-colors"
                    >
                      Generate QR Code
                    </button>
                  </>
                ) : (
                  <>
                    <Loader2 className="h-8 w-8 text-ctx-accent animate-spin" />
                    <p className="text-xs text-ctx-muted">Generating QR code...</p>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Server URL + password input (iMessage) */}
      {card.connectMethod === 'server' && status === 'input' && (
        <div className="flex flex-col gap-3">
          <div className="relative">
            <Server className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ctx-muted" />
            <input
              type="url"
              placeholder="http://192.168.1.100:1234"
              value={serverUrl}
              onChange={(e) => setServerUrl(e.target.value)}
              className="w-full rounded-lg bg-ctx-card border border-ctx-border py-2.5 pl-10 pr-3 text-sm text-ctx-text placeholder:text-ctx-muted/50 focus:outline-none focus:ring-1 focus:ring-ctx-accent/50"
              autoFocus
            />
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ctx-muted" />
            <input
              type="password"
              placeholder="Server password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg bg-ctx-card border border-ctx-border py-2.5 pl-10 pr-3 text-sm text-ctx-text placeholder:text-ctx-muted/50 focus:outline-none focus:ring-1 focus:ring-ctx-accent/50"
            />
          </div>
          <button
            onClick={handleConnect}
            disabled={!serverUrl.trim()}
            className="w-full py-2.5 rounded-lg bg-ctx-accent hover:bg-ctx-accent-hover disabled:opacity-30 disabled:pointer-events-none text-white text-sm font-medium transition-colors"
          >
            Connect to server
          </button>
        </div>
      )}

      {/* Connecting spinner */}
      {status === 'connecting' && (
        <div className="flex flex-col items-center gap-3 py-4">
          <Loader2 className="h-8 w-8 text-ctx-accent animate-spin" />
          <p className="text-xs text-ctx-muted">Connecting to {label}...</p>
        </div>
      )}

      {/* Error state */}
      {status === 'error' && (
        <div className="flex flex-col gap-3">
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20">
            <p className="text-xs text-red-400">{errorMessage}</p>
          </div>
          <button
            onClick={() => setStatus('input')}
            className="w-full py-2.5 rounded-lg bg-ctx-card border border-ctx-border hover:bg-ctx-hover text-sm font-medium text-ctx-text transition-colors"
          >
            Try again
          </button>
        </div>
      )}
    </div>
  )
}

// ── Done Step ────────────────────────────────────────────────────────────────

interface DoneStepProps {
  connectedCount: number
  onFinish: () => void
}

const DoneStep: React.FC<DoneStepProps> = ({ connectedCount, onFinish }) => (
  <div className="flex flex-col items-center text-center gap-8">
    <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-green-500/10 border border-green-500/20">
      <Check className="h-12 w-12 text-green-400" />
    </div>

    <div>
      <h1 className="text-3xl font-bold text-ctx-text mb-3">
        {connectedCount > 0 ? "You're all set!" : 'Setup complete'}
      </h1>
      <p className="text-base text-ctx-muted max-w-md leading-relaxed">
        {connectedCount > 0
          ? `You've connected ${connectedCount} account${connectedCount > 1 ? 's' : ''}. Your messages will start syncing shortly.`
          : 'You can connect accounts later from the settings page.'}
      </p>
    </div>

    <button
      onClick={onFinish}
      className="flex items-center gap-2 px-8 py-3 rounded-xl bg-ctx-accent hover:bg-ctx-accent-hover text-white font-semibold transition-colors"
    >
      Start chatting
      <ArrowRight className="h-4 w-4" />
    </button>
  </div>
)
