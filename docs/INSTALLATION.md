# Context — Installation

## Prerequisites

- **Node.js** 20 or later
- **npm** 10 or later
- **Linux** (primary target). macOS and Windows are not tested but may work.
- **Build tools** for native modules: `build-essential`, `python3` (required by `better-sqlite3`)

### Protocol-Specific Requirements

- **Telegram**: A Telegram API ID and API hash from [my.telegram.org](https://my.telegram.org)
- **WhatsApp**: A phone with WhatsApp installed (for QR code pairing)
- **iMessage**: A running [BlueBubbles](https://bluebubbles.app) server on a Mac, accessible over your network

## Install from Source

```bash
git clone https://github.com/sanchez314c/context
cd context
npm install
```

If `npm install` fails on `better-sqlite3`, make sure you have build tools installed:

```bash
# Ubuntu/Debian
sudo apt install build-essential python3

# Fedora
sudo dnf install gcc-c++ make python3
```

## Running in Development

The easiest way on Linux:

```bash
./run-source-linux.sh
```

This script:
1. Sets `kernel.unprivileged_userns_clone=1` (required for Electron sandbox on some Linux kernels)
2. Installs dependencies if `node_modules/` doesn't exist
3. Starts `electron-vite dev` with hot reload for the renderer

Or manually:

```bash
sudo sysctl -w kernel.unprivileged_userns_clone=1
npm run dev
```

The renderer supports hot module replacement. Main process changes require an app restart.

## Building Distributables

```bash
# AppImage + deb
npm run package

# AppImage only
npm run package:appimage

# deb only
npm run package:deb
```

Output goes to `dist/`.

## Protocol Configuration

### Telegram

1. Go to [my.telegram.org](https://my.telegram.org) and create an application
2. Note your **API ID** (number) and **API hash** (string)
3. In Context, go to the Setup Wizard and select Telegram
4. Enter your API ID, API hash, and phone number
5. You'll receive a verification code in Telegram — enter it in Context
6. If you have 2FA enabled, enter your password when prompted

### WhatsApp

1. In Context, go to the Setup Wizard and select WhatsApp
2. A QR code will appear
3. On your phone: WhatsApp > Settings > Linked Devices > Link a Device
4. Scan the QR code with your phone
5. Context will connect as a linked device

Auth state is saved in the Electron userData directory under `whatsapp-auth/`. You won't need to re-scan on subsequent launches unless you log out.

### iMessage

Requires a Mac running [BlueBubbles](https://bluebubbles.app).

1. Install and configure BlueBubbles on your Mac
2. Note the server URL (e.g., `http://192.168.1.100:1234`) and password
3. In Context, go to the Setup Wizard and select iMessage
4. Enter the BlueBubbles server URL and password
5. Context will validate the connection and start syncing

## Verification

After connecting at least one protocol:

1. The sidebar should populate with your conversations
2. Click a conversation to see message history
3. Send a test message to verify bidirectional communication
4. Check the account status dots at the bottom of the sidebar (green = connected)

## Data Location

All app data is stored in the Electron userData directory:

- **Linux**: `~/.config/context/`
  - `context.db` — SQLite database (messages, contacts, conversations, settings)
  - `whatsapp-auth/` — WhatsApp session files (if WhatsApp is connected)
