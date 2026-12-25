import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Relative stier, så spillet også virker fra en undermappe.
  base: './',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
      manifest: {
        id: './',
        name: 'Opsass',
        short_name: 'Opsass',
        description: 'Naviger etter signaler og finn tre skjulte depoter før tanken er tom.',
        lang: 'nb',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0b3a44',
        theme_color: '#0b3a44',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
