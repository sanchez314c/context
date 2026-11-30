import { resolve } from 'path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'

const srcRenderer = resolve('src/renderer')
const srcShared = resolve('src/shared')

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@shared': srcShared
      }
    },
    build: {
      rollupOptions: {
        external: [/better-sqlite3/, 'bindings']
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: {
          index: resolve('src/preload/index.ts')
        }
      }
    }
  },
  renderer: {
    resolve: {
      alias: [
        { find: '@shared', replacement: srcShared },
        { find: /^@\/(.*)/, replacement: srcRenderer + '/$1' }
      ]
    },
    plugins: [react()],
    build: {
      rollupOptions: {
        input: resolve('src/renderer/index.html')
      }
    }
  }
})
