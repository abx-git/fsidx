import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { fsidxPwaScopePlugin } from './vite-plugins/fsidx-pwa-scope.js'
import { fsidxGitBridgePlugin } from './vite-plugins/fsidx-git-bridge.js'

const appName = 'LocalDir Index'
const appShortName = 'fsidx'
const basePath = process.env.VITE_BASE_PATH ?? '/'
const baseWithSlash = basePath.endsWith('/') ? basePath : `${basePath}/`
const icon = (file: string) => `${baseWithSlash}${file}`

export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      scope: baseWithSlash,
      includeAssets: ['favicon.svg', 'icons.svg', 'schemas/**/*.json'],
      manifest: {
        id: `${baseWithSlash}`,
        name: appName,
        short_name: appShortName,
        description:
          'Ordner indexieren, durchsuchen und bearbeiten — rein im Browser, ohne Backend.',
        theme_color: '#059669',
        background_color: '#fafafa',
        display: 'standalone',
        start_url: baseWithSlash,
        scope: baseWithSlash,
        orientation: 'any',
        lang: 'de',
        dir: 'ltr',
        categories: ['productivity', 'utilities'],
        icons: [
          {
            src: icon('pwa-192x192.png'),
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: icon('pwa-512x512.png'),
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: icon('pwa-512x512.png'),
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,ico,png,svg,json,woff2}'],
        globIgnores: [
          '**/assets/**',
          '**/e2-edit.html',
          '**/et2-edit.html',
          '**/rbase-open.html',
          '**/darkmark-embed.html',
        ],
        navigateFallback: `${baseWithSlash}index.html`,
        navigateFallbackDenylist: [
          /\/e2-edit\.html/,
          /\/et2-edit\.html/,
          /\/rbase-open\.html/,
          /\/darkmark-embed\.html/,
          /\/schemas\//,
        ],
        runtimeCaching: [
          {
            urlPattern: ({ url, request }) =>
              request.destination === 'script'
              && (url.pathname.includes('/assets/') || url.pathname.endsWith('.js')),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'fsidx-scripts',
              expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 7 },
              networkTimeoutSeconds: 8,
            },
          },
          {
            urlPattern: ({ url, request }) =>
              request.destination === 'style' && url.pathname.includes('/assets/'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'fsidx-styles',
              expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 7 },
              networkTimeoutSeconds: 8,
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-stylesheets',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
    fsidxPwaScopePlugin(),
    fsidxGitBridgePlugin(),
  ],
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        e2Edit: path.resolve(__dirname, 'e2-edit.html'),
        et2Edit: path.resolve(__dirname, 'et2-edit.html'),
        rbaseOpen: path.resolve(__dirname, 'rbase-open.html'),
        darkmarkEmbed: path.resolve(__dirname, 'darkmark-embed.html'),
      },
    },
  },
  server: {
    port: 3847,
    strictPort: true,
  },
  preview: {
    port: 3847,
    strictPort: true,
  },
})