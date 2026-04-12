# Context — AI Agent Guide

## Overview

Context is a unified desktop messenger (Electron + React + TypeScript). It connects to Telegram, WhatsApp, and iMessage via protocol-specific libraries and stores all data in local SQLite.

## Getting Started

Read these files first to understand the project:

1. `src/shared/types.ts` — All data types (Protocol, Message, Conversation, etc.)
2. `src/shared/constants.ts` — IPC channel names and event constants
3. `src/main/protocol-manager.ts` — How protocols are routed
4. `src/main/ipc.ts` — All IPC handlers (the main API surface)
5. `src/renderer/store/index.ts` — Frontend state management

## Entry Points

- **Main process**: `src/main/index.ts` (compiled to `out/main/index.js`)
- **Renderer**: `src/renderer/index.tsx` (bundled by Vite)
- **Preload**: `src/preload/index.ts` (context bridge)

## Available Commands

```bash
npm run dev              # Start dev server with hot reload
npm run build            # Compile TypeScript
npm run typecheck        # Type check (main + renderer)
npm run typecheck:main   # Type check main process only
npm run typecheck:renderer # Type check renderer only
npm run package          # Build distributable (AppImage + deb)
```

## Key Conventions

- All IPC channel names are constants in `src/shared/constants.ts`. Never use string literals.
- All database operations use the CRUD modules in `src/main/database/`. No raw SQL in IPC handlers.
- State mutations in the renderer go through the Zustand store (`src/renderer/store/index.ts`).
- UI uses Tailwind CSS utility classes. No inline styles.
- TypeScript strict mode. No `any` types.
- 2-space indentation, no tabs.

## What NOT to Modify

- `electron-builder.yml` — build configuration is stable
- `src/shared/constants.ts` — changing IPC channel names breaks the entire app unless you update all references
- `src/main/database/index.ts` MIGRATIONS string — only append to it, never modify existing table schemas

## Adding a New Protocol

1. Create `src/main/protocols/<name>.ts` extending `BaseProvider`
2. Implement: `connect`, `disconnect`, `isConnected`, `sendMessage`, `getConversations`, `getMessages`, `syncContacts`
3. Add to factory in `src/main/protocols/index.ts`
4. Add enum value in `src/shared/types.ts` (Protocol enum, PROTOCOL_LABELS, PROTOCOL_COLORS)
5. Add setup flow in `src/renderer/components/Setup/SetupWizard.tsx`

## Testing

No automated test suite exists. Validate changes with:

1. `npm run typecheck` — must pass with zero errors
2. `npm run dev` — launch and manually verify functionality
3. Check each protocol connection flow if protocol code was changed
