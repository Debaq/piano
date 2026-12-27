import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const git = (formato: string) => execSync(`git log -1 --date=format:%d-%m-%Y --format=${formato}`).toString().trim();

export default defineConfig({
  define: { VERSION: JSON.stringify({ commit: git('%h'), fecha: git('%cd'), hecha: Number(git('%ct')) }) },
  base: './',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // lo registra src/actualizar.ts
      workbox: { skipWaiting: true, clientsClaim: true, importScripts: ['aviso.js'], globPatterns: ['**/*.{js,css,html,wasm,png,svg,mid,woff2,mp3}'] },
      manifest: {
        name: 'Piano', short_name: 'Piano', lang: 'es',
        description: 'Aprende piano con tu teclado MIDI',
        display: 'fullscreen', orientation: 'any', start_url: './', scope: './',
        background_color: '#f3eff9', theme_color: '#f3eff9',
        icons: [
          { src: 'icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
