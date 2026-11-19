/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    // pet.html is the desktop pet window. The website never loads it.
    rollupOptions: { input: { main: 'index.html', pet: 'pet.html' } },
  },
  test: { include: ['src/**/*.test.ts', 'desktop/src/**/*.test.ts'], environment: 'node' },
})
