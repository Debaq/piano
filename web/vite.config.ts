import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { globPatterns: ['**/*.{js,css,html,wasm,png,svg,mid,woff2}'] },
      manifest: {
        name: 'Piano', short_name: 'Piano', lang: 'es',
        description: 'Aprende piano con tu teclado MIDI',
        display: 'fullscreen', orientation: 'landscape', start_url: './', scope: './',
        background_color: '#1b1322', theme_color: '#1b1322',
        icons: [
          { src: 'icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
