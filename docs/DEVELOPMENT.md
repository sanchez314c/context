# Context — Development Guide

## Dev Environment Setup

```bash
git clone https://github.com/sanchez314c/context
cd context
npm install
./run-source-linux.sh
```

Or manually:

```bash
sudo sysctl -w kernel.unprivileged_userns_clone=1
npm run dev
```

## Available Scripts

| Command | What it does |
|---------|-------------|
| `npm run dev` | Start electron-vite dev server with hot reload |
| `npm run build` | Compile TypeScript to `out/` |
| `npm run start` | Preview the built app (run `build` first) |
| `npm run package` | Build AppImage + deb via electron-builder |
| `npm run package:appimage` | Build AppImage only |
| `npm run package:deb` | Build deb only |
| `npm run typecheck` | Type check main + renderer |
| `npm run typecheck:main` | Type check main process only |
| `npm run typecheck:renderer` | Type check renderer only |

## Project Structure

```
src/
├── main/                    # Electron main process (Node.js)
│   ├── index.ts             # App entry, lifecycle management
│   ├── ipc.ts               # All IPC handler registration
│   ├── window.ts            # BrowserWindow creation
│   ├── tray.ts              # System tray
│   ├── protocol-manager.ts  # Protocol routing layer
│   ├── database/            # SQLite CRUD modules
│   └── protocols/           # Protocol provider implementations
├── renderer/                # React frontend (Vite-bundled)
│   ├── App.tsx              # Root component
│   ├── index.tsx            # React entry point
│   ├── store/index.ts       # Zustand state store
│   ├── hooks/useEvents.ts   # IPC event subscription
│   ├── components/          # UI components
│   └── styles/globals.css   # Tailwind + custom styles
├── preload/index.ts         # Context bridge (IPC API)
└── shared/                  # Shared types and constants
    ├── types.ts
    └── constants.ts
```

## Code Conventions

**TypeScript**
- Strict mode enabled. No `any` types.
- All shared types defined in `src/shared/types.ts`.
- IPC channel names are constants in `src/shared/constants.ts`, never string literals.

**React / Frontend**
- Zustand for state management. All state mutations go through the store.
- Tailwind CSS for styling. No inline styles on components.
- Lucide React for icons.

**Database**
- All database operations use the CRUD modules in `src/main/database/`.
- No raw SQL queries in `ipc.ts` or protocol files.
- JSON serialization for complex fields (attachments, reactions, participants, config).

**Formatting**
- 2-space indentation, no tabs.
- No semicolons (TypeScript/electron-vite default).

## Adding a New Protocol

1. Create `src/main/protocols/<name>.ts`
2. Extend `BaseProvider` from `base.ts`
3. Implement the required methods:
   - `connect(config)` — establish connection
   - `disconnect()` — clean disconnect
   - `isConnected()` — connection status
   - `sendMessage(conversationId, text, attachments, replyToId)` — send a message
   - `getConversations()` — fetch conversation list
   - `getMessages(conversationId, before, limit)` — fetch message history
   - `syncContacts()` — import contacts
4. Add to `createProvider()` factory in `src/main/protocols/index.ts`
5. Add enum value + label + color in `src/shared/types.ts`
6. Add setup UI in `src/renderer/components/Setup/SetupWizard.tsx`

Reference `telegram.ts` or `whatsapp.ts` for patterns.

## Database Schema

The schema is defined inline in `src/main/database/index.ts` in the `MIGRATIONS` constant. There are 6 tables:

- `accounts` — Protocol account records
- `contacts` — Unified contacts
- `contact_protocols` — Protocol-level contact entries (linked to unified contacts)
- `conversations` — Conversation metadata
- `messages` — Message content and metadata
- `settings` — Key-value app settings

To modify the schema: update the `MIGRATIONS` string. Only append new statements. Existing tables use `CREATE TABLE IF NOT EXISTS`, so adding columns requires `ALTER TABLE` statements appended to the migration string.

## Testing

There is no automated test suite yet. Validate changes with:

1. `npm run typecheck` — must pass with zero errors
2. `npm run dev` — launch and manually test
3. For protocol changes, test against a real account for that protocol

## Build Configuration

- **electron-vite**: `electron-vite.config.ts` handles main/renderer/preload bundling
- **electron-builder**: `electron-builder.yml` configures Linux packaging (AppImage + deb)
- **Tailwind**: `tailwind.config.js` + `postcss.config.js`
- **TypeScript**: `tsconfig.json` (base), `tsconfig.main.json`, `tsconfig.renderer.json`

The `better-sqlite3` native module is listed in `asarUnpack` in `electron-builder.yml` so it works in packaged builds.
