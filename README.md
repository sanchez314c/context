> **IN PROGRESS. USE AT YOUR OWN RISK.**
> This project is unfinished and changes without notice.

# Context

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Electron](https://img.shields.io/badge/Electron-33.x-47848F.svg)](https://electronjs.org)
[![React](https://img.shields.io/badge/React-18.x-61DAFB.svg)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6.svg)](https://typescriptlang.org)

A unified desktop messenger that brings iMessage, WhatsApp, and Telegram into one app. No browser tabs, no juggling windows — one clean interface for all your conversations.

---

## What It Does

Context connects to your existing messaging accounts via their native protocols (GramJS for Telegram, Baileys for WhatsApp, BlueBubbles REST for iMessage) and stores everything in a local SQLite database. Messages stay on your machine. No third-party servers involved.

- Unified conversation list across all three protocols
- Real-time message sync (event-driven for Telegram/WhatsApp, 5s polling for iMessage)
- Contact unification across protocols by phone number
- Pin, mute, and archive conversations
- Message reactions stored locally
- Frameless dark UI with per-protocol color coding

---

## Quick Start

### Prerequisites

- Node.js 20+
- npm 10+
- Linux (primary target — AppImage/deb packaging)
- For iMessage: a running [BlueBubbles](https://bluebubbles.app) server

### Install & Run

```bash
git clone https://github.com/sanchez314c/context
cd context
npm install
./run-source-linux.sh
```

The launch script handles the Linux sandbox kernel param and starts the dev server with hot reload.

For full setup instructions including protocol-specific configuration, see [docs/INSTALLATION.md](docs/INSTALLATION.md).

---

## Build & Package

```bash
# Development with hot reload
npm run dev

# Compile TypeScript
npm run build

# Package as AppImage + deb
npm run package

# AppImage only
npm run package:appimage
```

---

## Project Structure

```
src/
├── main/           # Electron main process
│   ├── database/   # SQLite CRUD modules (better-sqlite3)
│   └── protocols/  # Telegram, WhatsApp, iMessage providers
├── renderer/       # React + Tailwind frontend
│   ├── components/ # TitleBar, Sidebar, ChatView, Composer, Settings
│   ├── store/      # Zustand state management
│   └── hooks/      # IPC event subscription
├── preload/        # Context bridge (IPC API exposure)
└── shared/         # Types and IPC channel constants
```

Full architecture details in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Please read [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) first.

---

## License

MIT — see [LICENSE](LICENSE).
