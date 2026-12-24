import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      // react-tinder-card lädt react-spring per require() und bekäme sonst eine zweite Kopie.
      // Dann gilt „Animationen überspringen“ aus main.jsx nicht für die Karten (siehe e2e/motion.spec.js).
      {
        find: /^@react-spring\/web$/,
        replacement: fileURLToPath(new URL('./node_modules/@react-spring/web/dist/react-spring_web.modern.mjs', import.meta.url)),
      },
    ],
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
    include: ['src/**/*.test.{js,jsx}'],
    css: false,
  },
})
