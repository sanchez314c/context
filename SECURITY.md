# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| 0.1.x   | Yes       |

## Reporting a Vulnerability

If you discover a security vulnerability in Context, please report it responsibly.

**Do not open a public GitHub issue for security vulnerabilities.**

Instead, use one of these methods:

1. **GitHub Security Advisory**: Use the "Report a vulnerability" button on the Security tab of this repository.
2. **Direct contact**: Reach out to the maintainer via GitHub profile at [sanchez314c](https://github.com/sanchez314c).

You should receive an acknowledgment within 48 hours. We'll work with you to understand the issue and coordinate a fix before any public disclosure.

## Security Considerations

Context handles messaging credentials and conversation data. Here's what to know:

### Credential Storage

- **Telegram**: API ID, API hash, and session strings are stored in the app's SQLite database (`context.db` in the Electron userData directory). Session strings grant full account access.
- **WhatsApp**: Baileys multi-file auth state is stored in `whatsapp-auth/` under the Electron userData directory. These files contain the session keys for the linked device.
- **iMessage**: BlueBubbles server URL and password are stored in the account config. The password controls access to the BlueBubbles REST API.

All credentials are stored locally on disk. They are **not** encrypted at rest beyond filesystem permissions.

### Data Storage

- All messages, contacts, and conversations are stored in a local SQLite database (`context.db`).
- The database uses WAL mode with foreign key constraints enabled.
- No data is sent to external servers beyond the protocol endpoints themselves (Telegram servers, WhatsApp servers, your BlueBubbles server).

### IPC Security

- Context isolation is enabled (`contextIsolation: true`).
- The preload script exposes a limited API via `contextBridge.exposeInMainWorld`.
- Only whitelisted event channels (defined in `src/shared/constants.ts`) are forwarded from main to renderer.
- The sandbox is disabled (`sandbox: false`) because `better-sqlite3` requires native module access.

### Known Limitations

- Credentials are not encrypted at rest. Anyone with filesystem access to the Electron userData directory can extract session tokens.
- The iMessage provider passes the BlueBubbles password as a URL query parameter, which may appear in server logs.
- No certificate pinning is implemented for protocol connections.
