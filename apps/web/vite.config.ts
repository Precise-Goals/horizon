import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    tailwindcss(),
    react()
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
    // Deduplicate React to prevent "Invalid hook call" from multiple copies
    dedupe: ['react', 'react-dom', 'framer-motion'],
  },
  server: {
    proxy: { '/api': 'http://127.0.0.1:10000' },
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'framer-motion'],
  },
})
