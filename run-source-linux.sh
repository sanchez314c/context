#!/bin/bash
# Context — Unified Messenger
# Run from source on Linux
set -e
cd "$(dirname "$0")"

# Ensure kernel.unprivileged_userns_clone is set for Electron sandbox
sysctl -n kernel.unprivileged_userns_clone 2>/dev/null | grep -q 1 || {
    echo "[Context] Setting unprivileged_userns_clone for Electron..."
    sudo sysctl -w kernel.unprivileged_userns_clone=1 2>/dev/null || true
}

# Install deps if needed
if [ ! -d "node_modules" ]; then
    echo "[Context] Installing dependencies..."
    npm install --maxsockets=$(nproc)
fi

# Build and run in dev mode
echo "[Context] Starting in development mode..."
npx electron-vite dev
