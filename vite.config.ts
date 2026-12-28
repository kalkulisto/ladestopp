import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/** Baustein für die Nils-App: festes dunkles Design, keine Icons und kein eigener Service Worker. */
const nilsHtml: Plugin = {
  name: 'nils-html',
  transformIndexHtml: (html) =>
    html
      .replace('<html lang="de">', '<html lang="de" data-nils>')
      .replace(/\s*<link rel="(icon|apple-touch-icon)"[^>]*>/g, '')
      .replace(/\s*<meta name="theme-color"[^>]*>/g, ''),
}

export default defineConfig(({ mode }) => {
  const nils = mode === 'nils'
  return {
    // Relativer Pfad: läuft lokal und in einem Unterordner (GitHub Pages) ohne Anpassung.
    base: './',
    publicDir: nils ? false : 'public',
    // Nils nutzt die Systemschrift.
    resolve: nils
      ? { alias: { '@fontsource-variable/overpass': '/src/empty.css' } }
      : undefined,
    // Feste Dateinamen, damit Nils sie in seinem Offline-Cache auflisten kann.
    build: nils
      ? {
          outDir: 'dist-nils',
          rollupOptions: { output: { entryFileNames: 'route.js', assetFileNames: 'route[extname]' } },
        }
      : undefined,
    plugins: [
      react(),
      tailwindcss(),
      nils ? nilsHtml : VitePWA({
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
  }
})
