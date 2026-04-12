# Contributing to Context

Thanks for your interest. Here's how to get set up and what to expect when contributing.

---

## Dev Environment Setup

```bash
git clone https://github.com/sanchez314c/context
cd context
npm install
./run-source-linux.sh   # Linux dev launch with hot reload
```

Or manually:

```bash
sudo sysctl -w kernel.unprivileged_userns_clone=1
npm run dev
```

The app runs at the electron-vite dev URL with hot module replacement for the renderer. Main process changes require an app restart.

---

## Project Layout

```
src/main/protocols/     # Protocol providers (Telegram, WhatsApp, iMessage)
src/main/database/      # SQLite CRUD modules
src/main/ipc.ts         # IPC handler registration
src/renderer/store/     # Zustand store with all UI actions
src/renderer/components/# React UI components
src/shared/types.ts     # All shared type definitions
src/shared/constants.ts # IPC channel names and event constants
```

---

## Adding a Protocol Provider

1. Create `src/main/protocols/<protocol>.ts`
2. Extend `BaseProvider` from `base.ts`
3. Implement the 6 required methods: `connect`, `disconnect`, `getConversations`, `getMessages`, `sendMessage`, `syncContacts`
4. Register in `src/main/protocols/index.ts` factory (`createProvider`)
5. Add `Protocol` enum entry in `src/shared/types.ts`
6. Add setup UI in `src/renderer/components/Setup/SetupWizard.tsx`

See `telegram.ts` or `whatsapp.ts` for reference implementations.

---

## Code Conventions

- **TypeScript strict mode** — all types explicit, no `any`
- **Tailwind CSS** — no inline styles in components, use utility classes
- **Zustand actions** — all state mutations go through the store in `src/renderer/store/index.ts`
- **IPC channels** — all channel names defined in `src/shared/constants.ts` as constants, never hardcoded strings
- **Database operations** — always go through the CRUD modules in `src/main/database/`, never raw queries in IPC handlers
- **Indentation** — 2 spaces, no tabs
- **Imports** — use path aliases: `@main/`, `@renderer/`, `@preload/`, `@shared/`

---

## Running Type Checks

```bash
npm run typecheck        # Both main and renderer
npm run typecheck:main   # Main process only
npm run typecheck:renderer # Renderer only
```

There are no automated tests yet. Manual testing against each protocol is required for protocol-level changes.

---

## Pull Request Process

1. Fork the repo and create a feature branch
2. Make your changes with real commits (not fixup squashes)
3. Run `npm run typecheck` — zero errors required
4. Fill out the PR template
5. Keep PRs focused — one feature or fix per PR

---

## Commit Messages

Use the imperative mood. Keep the first line under 72 characters.

```
Add WhatsApp voice message attachment support
Fix Telegram auth resolver timeout on slow connections
Refactor SQLite conversation query to include last message
```

---

## Code of Conduct

This project follows the [Contributor Covenant](CODE_OF_CONDUCT.md). Be direct and constructive.
