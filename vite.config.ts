import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { attachSignaling } from './server/signaling.mjs'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), {
    name: 'stream-signaling',
    configureServer(server) { if (server.httpServer) attachSignaling(server.httpServer) },
    configurePreviewServer(server) { attachSignaling(server.httpServer) },
  }],
  server: {
    proxy: {
      '/graphql': {
        target: 'http://localhost:31003',
        changeOrigin: true,
      },
      '/blobs': {
        target: 'http://localhost:31003',
        changeOrigin: true,
      },
    },
  },
})
