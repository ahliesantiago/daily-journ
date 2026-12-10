import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Makes the app installable and lets it open without a connection. Data is never cached
    VitePWA({
      // A new version waits until the user reloads, so a half-filled form isn't lost
      registerType: 'prompt',
      // src/pwa/UpdatePrompt.tsx registers the service worker
      injectRegister: false,
      manifest: {
        id: '/',
        name: 'Daily Journ',
        short_name: 'Daily Journ',
        description: 'Plan your days as blocks of time',
        start_url: '/',
        display: 'standalone',
        // Matches the light background in src/index.css
        background_color: '#f8fafd',
        theme_color: '#f8fafd',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Only the app's own files. Requests to the database always go to the network
        globPatterns: ['**/*.{html,js,css,ico,png,svg,woff2}'],
        cleanupOutdatedCaches: true,
        // Shows notifications and opens the app when one is tapped
        importScripts: ['push-sw.js'],
      },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
  },
})
