/// <reference types="vite/client" />

import type { ContextAPI } from '../preload/index'

declare global {
  interface Window {
    context: ContextAPI
  }
}
