# Context — Changelog

## 2026-03-07 — Documentation Standardization

### Files Created (12)
- `CODE_OF_CONDUCT.md` — Contributor Covenant v2.1
- `SECURITY.md` — Security policy, credential storage details, IPC security, known limitations
- `CLAUDE.md` — AI assistant context with project architecture, tech stack, and conventions
- `AGENTS.md` — AI agent interaction guide with entry points and key conventions
- `.github/ISSUE_TEMPLATE/bug_report.md` — Structured bug report template with environment section
- `.github/ISSUE_TEMPLATE/feature_request.md` — Feature request template with protocol scope field
- `.github/PULL_REQUEST_TEMPLATE.md` — PR template with protocol impact and checklist
- `docs/README.md` — Documentation index linking all project docs
- `docs/ARCHITECTURE.md` — Full system architecture with ASCII diagram, data flow, component breakdown
- `docs/INSTALLATION.md` — Prerequisites, install steps, protocol-specific configuration guides
- `docs/DEVELOPMENT.md` — Dev environment, available scripts, code conventions, adding protocols

### Files Verified (existing, no changes needed)
- `README.md` — accurate, well-structured
- `CHANGELOG.md` — updated with this entry
- `CONTRIBUTING.md` — accurate with real conventions and setup steps
- `LICENSE` — MIT, correct format (no .md extension)

## 2026-02-17 22:27 EST — Protocol Provider Modules Materialized

### New Files (5 programs)
- `src/main/protocols/base.ts` — `ProtocolProvider` interface and `BaseProvider` abstract class with event emitter helpers (`emitMessage`, `emitStatus`, `emitQRCode`), `generateMessageId()` (uuid), and `mapToMessage()` factory with full Message defaults
- `src/main/protocols/telegram.ts` — `TelegramProvider` using GramJS. Full interactive auth flow with Promise resolver pattern for phone number, verification code, password/2FA (UI calls `submitAuthCode()`, `submitPassword()`, `submitPhoneNumber()`). Bot token auth. Session string persistence. Conversations via `getDialogs()`, message history via `getMessages()`, contact sync via `Api.contacts.GetContacts`. Incoming message handler via `NewMessage` event. Attachment extraction for photo, document, video, audio, sticker, location, contact types
- `src/main/protocols/whatsapp.ts` — `WhatsAppProvider` using `@whiskeysockets/baileys`. Multi-file auth state persistence. QR code emission for device pairing. Auto-reconnect on non-logout disconnects. Chat/contact caches from `chats.upsert`, `contacts.upsert`, `messaging-history.set` events. Full message content mapping from `proto.IWebMessageInfo` (image, video, audio, document, sticker, location, contact). WhatsApp status mapping (pending/server_ack/delivery_ack/read/error)
- `src/main/protocols/imessage.ts` — `iMessageProvider` via `axios` against BlueBubbles REST API. Connection validation, message sending, conversation listing, message history, contact sync, attachment download URL construction. 5-second polling for new messages with auto-disconnect on server unreachable
- `src/main/protocols/index.ts` — Barrel exports and `createProvider(protocol)` factory for Telegram, WhatsApp, iMessage

## 2026-02-18 00:15 EST — React Renderer UI Materialized

### New Files (14 programs)
- `src/renderer/styles/globals.css` — Tailwind directives, Inter/JetBrains Mono font imports, custom scrollbar styles, selection colors, drag region CSS, message slide-in animation, focus ring utilities
- `src/renderer/index.tsx` — React 18 createRoot entry point, imports globals.css and renders `<App />`
- `src/renderer/store/index.ts` — Zustand v5 state store: conversations, messages (keyed by conversationId), contacts, accounts, UI state (view/search/loading), settings. All actions call `window.context.*` IPC. Event handlers for new-message, message-updated, message-deleted, conversation-updated, account-status-changed, contact-updated with duplicate prevention
- `src/renderer/hooks/useEvents.ts` — Custom hook subscribing to all EVENTS channels from main process, dispatches to Zustand store actions, proper cleanup on unmount
- `src/renderer/App.tsx` — Root component: TitleBar + conditional view rendering (setup/settings/chat). Initial data load on mount, auto-redirects to setup wizard when no accounts connected
- `src/renderer/components/TitleBar/TitleBar.tsx` — Frameless window title bar (36px): app icon + name left, drag region center, minimize/maximize/close buttons right with hover states
- `src/renderer/components/Sidebar/Sidebar.tsx` — 320px sidebar: search input, conversation list sorted by pinned/lastMessageAt, filtered by search query, account status dots footer
- `src/renderer/components/Sidebar/ConversationItem.tsx` — Conversation list item: avatar with protocol color ring, protocol badge (colored circle with initial), name, last message preview (truncated), relative timestamp, unread count badge
- `src/renderer/components/ChatView/ChatView.tsx` — Main message display: header bar (contact name, protocol badge, encrypted indicator for Signal), date-grouped message list with separators, auto-scroll to bottom, loading/empty states
- `src/renderer/components/ChatView/MessageBubble.tsx` — Message bubble: outgoing (accent bg, right-aligned), incoming (card bg, left-aligned). URL linkification, attachment rendering (image/video/audio/file), reply preview, grouped reactions bar, delivery status icons (clock/check/double-check), edited indicator, system message rendering, deleted message placeholder
- `src/renderer/components/Composer/Composer.tsx` — Message input: auto-growing textarea (max 6 lines), Enter to send / Shift+Enter for newline, file attachment picker with previews, send button with accent glow, disabled state when no conversation selected
- `src/renderer/components/Setup/SetupWizard.tsx` — 3-step onboarding wizard (Welcome → Connect Protocols → Done). Protocol cards with connect method variants: phone number + verification code (Telegram/Signal/Messenger), QR code display (WhatsApp), server URL + password (iMessage). QR/auth-code event listeners, error handling, skip support
- `src/renderer/components/Settings/Settings.tsx` — Settings panel with sidebar navigation: Accounts (list + disconnect + add), Appearance (theme selector dark/light/system, font size slider), Notifications (toggle switches), About (app info + protocol icons)
- `src/renderer/components/EmptyState.tsx` — Empty state component: no-conversation-selected message, or no-accounts-connected message with setup button

## 2026-02-17 22:21 EST — Electron Main Process Materialized

### New Files
- `src/main/index.ts` — App entry point: database init, IPC registration, window + tray creation, single-instance lock, full lifecycle management
- `src/main/ipc.ts` — Complete IPC handler registration for all channels defined in `shared/constants.ts`: accounts, conversations, messages, contacts, settings, app control. Wired to SQLite database layer and protocol manager
- `src/main/protocol-manager.ts` — ProtocolManager class with provider registration, connect/disconnect/send routing, event aggregation (onMessage, onStatusChange). ProtocolProvider interface exported for protocol implementations
- `src/main/tray.ts` — System tray with Show/Hide + Quit context menu, click-to-toggle, programmatic fallback icon (gradient C shape)
- `src/main/window.ts` — BrowserWindow creation (1200x800, frameless, context-isolated), frameless window control IPC (minimize/maximize/close), dev/prod URL loading via electron-vite

## 2026-02-17 23:48 EST — SQLite Database Layer Materialized

### New Files
- `src/main/database/index.ts` — Database initialization with better-sqlite3, WAL mode, foreign keys, 64MB cache. Creates all 6 tables (accounts, contacts, contact_protocols, conversations, messages, settings) with performance indexes on startup.
- `src/main/database/messages.ts` — Full message CRUD: insert, paginated get (by timestamp), status update, text edit, soft delete, add/remove reactions (JSON serialized), latest message retrieval, count.
- `src/main/database/contacts.ts` — Unified contact system: upsert, search (name/phone/email/username), protocol linking with automatic phone-number-based merging, get by protocol ID, unlink.
- `src/main/database/conversations.ts` — Conversation management: upsert, sorted listing (pinned first, then by last_message_at), pin/mute/archive toggles, mark read, unread count increment, protocol-based filtering, last message hydration.
- `src/main/database/accounts.ts` — Protocol account management: upsert, get by protocol, status updates (auto-timestamps on connect), config update (JSON serialized), delete by ID or protocol.
- `src/main/database/settings.ts` — Key-value settings store: get/set individual settings, get all (overlays stored values on defaults), bulk update (transactional), reset to defaults. Auto-populates DEFAULT_SETTINGS on first run.
