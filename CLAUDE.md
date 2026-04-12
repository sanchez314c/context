# Context — AI Assistant Context

## What This Project Is

Context is a unified desktop messenger built with Electron, React, and TypeScript. It connects to iMessage (via BlueBubbles REST API), WhatsApp (via Baileys/whiskeysockets), and Telegram (via GramJS) and presents all conversations in a single interface. Messages are stored locally in SQLite using better-sqlite3.

## Tech Stack

- **Runtime**: Electron 33.x with electron-vite
- **Frontend**: React 18, Zustand 5, Tailwind CSS 3, Lucide icons
- **Backend**: Node.js main process, better-sqlite3 (WAL mode)
- **Protocols**: GramJS (Telegram), @whiskeysockets/baileys (WhatsApp), axios + BlueBubbles REST (iMessage)
- **Build**: electron-vite, electron-builder (AppImage + deb targets)
- **Language**: TypeScript 5 (strict mode)

## File Structure

```
src/
├── main/                    # Electron main process
│   ├── index.ts             # App entry point, lifecycle
│   ├── ipc.ts               # All IPC handler registration
│   ├── window.ts            # BrowserWindow creation, frameless controls
│   ├── tray.ts              # System tray icon + menu
│   ├── protocol-manager.ts  # Routes commands to protocol providers
│   ├── database/
│   │   ├── index.ts         # SQLite init, schema, migrations
│   │   ├── accounts.ts      # Account CRUD
│   │   ├── contacts.ts      # Unified contact system with phone merging
│   │   ├── conversations.ts # Conversation CRUD with last-message hydration
│   │   ├── messages.ts      # Message CRUD with JSON attachments/reactions
│   │   └── settings.ts      # Key-value settings store
│   └── protocols/
│       ├── base.ts          # BaseProvider abstract class
│       ├── telegram.ts      # GramJS-based Telegram provider
│       ├── whatsapp.ts      # Baileys-based WhatsApp provider
│       ├── imessage.ts      # BlueBubbles REST-based iMessage provider
│       └── index.ts         # Factory + barrel exports
├── renderer/                # React frontend
│   ├── App.tsx              # Root component, view routing
│   ├── store/index.ts       # Zustand store (all state + actions)
│   ├── hooks/useEvents.ts   # IPC event subscription hook
│   └── components/          # TitleBar, Sidebar, ChatView, Composer, Settings, Setup
├── preload/index.ts         # Context bridge API
└── shared/
    ├── types.ts             # All TypeScript interfaces and enums
    └── constants.ts         # IPC channel names, event constants
```

## Key Architectural Decisions

- **Protocol provider pattern**: Each messaging service implements `ProtocolProvider` interface (connect, disconnect, sendMessage, getConversations, getMessages, syncContacts). The `ProtocolManager` routes calls to the correct provider.
- **Unified contacts**: Contacts from different protocols are merged by phone number into a single `UnifiedContact` with linked `ProtocolContact` entries.
- **Frameless window**: Uses `frame: false` with custom title bar component. Window controls wired via IPC.
- **SQLite-first**: All data persisted to local SQLite. Providers sync to the database, and the UI reads from the database via IPC.
- **Event-driven updates**: Main process emits events (new-message, status-changed, etc.) to renderer. The `useEvents` hook subscribes and updates Zustand state.

## Build & Run Commands

```bash
npm run dev          # Development with hot reload
npm run build        # Compile TypeScript
npm run package      # Build AppImage + deb
./run-source-linux.sh # Linux dev launch (handles sandbox kernel param)
npm run typecheck    # Full type checking
```

## Things to Watch Out For

- `better-sqlite3` is a native module that requires `sandbox: false` in the BrowserWindow webPreferences and is listed in `asarUnpack` in electron-builder.yml.
- Telegram auth is interactive (phone number, verification code, optional 2FA password) using Promise resolvers. The UI must call `submitAuthCode()` etc. to proceed.
- WhatsApp uses QR code pairing. The provider emits QR data via `emitQRCode()`.
- iMessage requires a running BlueBubbles server on macOS. The provider polls for new messages every 5 seconds.
- Signal and Messenger protocols are declared in the enum but not implemented yet.
- The database schema is inline in `src/main/database/index.ts` (no migration files). Schema changes require updating the `MIGRATIONS` constant.
