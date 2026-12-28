import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Relative stier, så spillet også virker fra en undermappe.
  base: './',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2,mp3}'] },
      manifest: {
        id: './',
        name: 'Opsass',
        short_name: 'Opsass',
        description: 'Find a missing soldier behind enemy lines with your airship and bring them home. Listen in on the enemy radio, and choose when to fight.',
        lang: 'en',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#262624',
        theme_color: '#262624',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
