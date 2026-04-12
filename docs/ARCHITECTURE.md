# Context — Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     Electron Main Process                    │
│                                                             │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐  │
│  │ ProtocolMgr  │    │   IPC Layer  │    │   Database   │  │
│  │              │◄──►│  (ipc.ts)    │◄──►│  (SQLite)    │  │
│  │  ┌────────┐  │    └──────┬───────┘    │  better-     │  │
│  │  │Telegram│  │           │            │  sqlite3     │  │
│  │  │WhatsApp│  │           │ IPC        │              │  │
│  │  │iMessage│  │           │            │  accounts    │  │
│  │  └────────┘  │           │            │  contacts    │  │
│  └──────────────┘           │            │  convos      │  │
│                             │            │  messages    │  │
│  ┌──────────────┐           │            │  settings    │  │
│  │  Tray + Win  │           │            └──────────────┘  │
│  │  (window.ts) │           │                              │
│  │  (tray.ts)   │           │                              │
│  └──────────────┘           │                              │
└─────────────────────────────┼──────────────────────────────┘
                              │
                    ┌─────────┴─────────┐
                    │ Preload Bridge    │
                    │ (contextBridge)   │
                    │ window.context.*  │
                    └─────────┬─────────┘
                              │
┌─────────────────────────────┼──────────────────────────────┐
│                   Renderer Process                          │
│                             │                              │
│  ┌──────────────┐    ┌──────┴───────┐    ┌──────────────┐  │
│  │   React UI   │◄──►│ Zustand Store│◄──►│  useEvents   │  │
│  │              │    │              │    │  (hook)       │  │
│  │  TitleBar    │    │ conversations│    └──────────────┘  │
│  │  Sidebar     │    │ messages     │                      │
│  │  ChatView    │    │ accounts     │                      │
│  │  Composer    │    │ contacts     │                      │
│  │  Settings    │    │ settings     │                      │
│  │  SetupWizard │    │ UI state     │                      │
│  └──────────────┘    └──────────────┘                      │
└─────────────────────────────────────────────────────────────┘
```

## Component Breakdown

### Main Process (`src/main/`)

**`index.ts`** — App lifecycle. Initializes database, registers IPC handlers, creates the BrowserWindow and system tray, manages single-instance lock, handles graceful shutdown (disconnect all protocols, close database, destroy tray).

**`ipc.ts`** — All IPC handler registration in one file. Maps IPC channel constants to database operations and protocol manager calls. Handles accounts, conversations, messages, contacts, settings, and app control. Forwards protocol manager events (new-message, status-changed) to the renderer via `webContents.send`.

**`protocol-manager.ts`** — Central routing layer. Maintains a `Map<Protocol, ProtocolProvider>`. Forwards connect/disconnect/sendMessage calls to the correct provider. Aggregates `onMessage` and `onStatusChange` events from all providers into single listener arrays.

**`window.ts`** — Creates a frameless BrowserWindow (1200x800, dark background, context-isolated). Registers IPC handlers for window minimize/maximize/close controls. Loads the Vite dev URL in development or the built HTML file in production.

**`tray.ts`** — System tray with a "C" icon (loaded from resources, with a programmatic fallback). Context menu has Show/Hide and Quit. Click toggles window visibility.

### Protocol Providers (`src/main/protocols/`)

All providers extend `BaseProvider` which implements the event emitter pattern (`emitMessage`, `emitStatus`, `emitQRCode`) and provides `mapToMessage()` for converting protocol-specific messages to the unified `Message` type.

**`telegram.ts`** — Uses GramJS (`TelegramClient`). Interactive auth flow with Promise resolvers for phone number, verification code, and 2FA password. Session string persistence. Incoming messages via `NewMessage` event handler. Conversations from `getDialogs()`. Contacts from `Api.contacts.GetContacts`.

**`whatsapp.ts`** — Uses `@whiskeysockets/baileys` (`makeWASocket`). Multi-file auth state. QR code emission for device pairing. Auto-reconnect on non-logout disconnects. Local chat/contact caches updated from Baileys events (`chats.upsert`, `contacts.upsert`, `messaging-history.set`). Full message type mapping from protobuf structures.

**`imessage.ts`** — Uses `axios` to call the BlueBubbles REST API. Requires a running BlueBubbles server on macOS. Connection validation via server info endpoint. Polls for new messages every 5 seconds. Attachment download URLs constructed with the API password.

### Database Layer (`src/main/database/`)

SQLite via `better-sqlite3` with WAL mode, 64MB cache, and foreign key enforcement.

**Schema (6 tables):**
- `accounts` — Protocol account records with JSON-serialized config
- `contacts` — Unified contacts (merged by phone number)
- `contact_protocols` — Protocol-specific contact entries linked to unified contacts
- `conversations` — Conversations with JSON-serialized participants array
- `messages` — Messages with JSON-serialized attachments and reactions arrays
- `settings` — Key-value store for app settings

Each table has a dedicated CRUD module with row-to-object mapping functions.

### Renderer (`src/renderer/`)

**Zustand store** (`store/index.ts`) — Single store holding all app state: conversations, messages (keyed by conversation ID), contacts, accounts, settings, UI state (active view, search query, loading). All actions call `window.context.*` IPC methods.

**`useEvents` hook** (`hooks/useEvents.ts`) — Subscribes to all main process events and dispatches to Zustand store handlers. Proper cleanup on unmount.

**Components:**
- `TitleBar` — Frameless window controls (minimize, maximize, close)
- `Sidebar` — Conversation list with search, filtering, sorting (pinned first), account status dots
- `ChatView` — Message display with date separators, auto-scroll, loading states
- `MessageBubble` — Individual message rendering with attachments, reactions, status icons
- `Composer` — Message input with auto-growing textarea, file attachments
- `SetupWizard` — Protocol onboarding (phone/code for Telegram, QR for WhatsApp, URL/password for iMessage)
- `Settings` — Accounts, appearance, notifications, about sections

### Shared (`src/shared/`)

**`types.ts`** — All TypeScript types. Protocol enum (iMessage, WhatsApp, Telegram, Signal, Messenger), account/contact/conversation/message interfaces, IPC channel type signatures, app settings interface with defaults.

**`constants.ts`** — IPC channel name constants (`IPC.*`), event channel constants (`EVENTS.*`), pagination defaults.

## Data Flow

### Sending a Message

1. User types in `Composer` and presses Enter
2. Zustand `sendMessage` action called
3. `window.context.sendMessage(payload)` invoked via preload bridge
4. `ipcMain.handle('message:send')` receives the payload in `ipc.ts`
5. `protocolManager.sendMessage()` routes to the correct provider
6. Provider sends via its protocol library (GramJS/Baileys/axios)
7. Provider returns a `Message` object
8. `ipc.ts` persists the message to SQLite
9. The Message is returned to the renderer via IPC response
10. Zustand appends the message to the conversation's message array

### Receiving a Message

1. Protocol provider receives a message via its event system
2. Provider calls `this.emitMessage(message)` from `BaseProvider`
3. `ProtocolManager` aggregates the event and fires its `onMessage` listeners
4. `ipc.ts` listener calls `emitToRenderer(EVENTS.NEW_MESSAGE, message)`
5. `useEvents` hook receives the event and calls `handleNewMessage`
6. Zustand adds the message to the correct conversation's array and increments unread count
