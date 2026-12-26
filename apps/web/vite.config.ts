import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import { seoPages } from './seoPages.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    tailwindcss(),
    react(),
    seoPages()
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
    // Deduplicate React to prevent "Invalid hook call" from multiple copies
    dedupe: ['react', 'react-dom', 'framer-motion'],
  },
  build: {
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler|framer-motion|motion-dom|motion-utils)[\\/]/ }, { name: 'firebase', test: /node_modules[\\/]@?firebase/ }] } },
    },
  },
  server: {
    proxy: { '/api': 'http://127.0.0.1:10001' },
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'framer-motion'],
  },
})
