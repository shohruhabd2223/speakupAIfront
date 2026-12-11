/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'

// Django (DRF) va FastAPI lokal manzili: .env.local ichida VITE_BACKEND_ORIGIN bilan o‘zgartiriladi.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const backend = env.VITE_BACKEND_ORIGIN || 'http://127.0.0.1:8010'
  return {
    // GitHub Pages serves the app from /<repo>/: the build sets VITE_BASE (see .github/workflows/pages.yml)
    base: env.VITE_BASE || '/',
    plugins: [react()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: 5180,
      strictPort: true, // SpeakUp has its own ports, so other projects on 8000/5173 do not clash
      proxy: {
        '/api': { target: backend, changeOrigin: true },
        '/ws': { target: backend.replace(/^http/, 'ws'), ws: true },
      },
    },
    build: {
      target: 'es2022',
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (/node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id)) return 'react'
            if (/node_modules[\\/](i18next|react-i18next)[\\/]/.test(id)) return 'i18n'
          },
        },
      },
    },
    test: { environment: 'jsdom', globals: false },
  }
})
