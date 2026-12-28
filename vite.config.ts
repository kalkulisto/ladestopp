import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Relativer Pfad: läuft lokal und in einem Unterordner (GitHub Pages) ohne Anpassung.
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      // Nur die App selbst wird offline vorgehalten. Kartenkacheln nicht: Die OSM-Regeln untersagen Massen-Downloads.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
      manifest: {
        name: 'Ladestopp',
        short_name: 'Ladestopp',
        description: 'Schnelllader entlang der Route für den Hyundai Ioniq Elektro',
        lang: 'de',
        display: 'standalone',
        start_url: './',
        scope: './',
        background_color: '#18212d',
        theme_color: '#18212d',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
