/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Vercel's Supabase integration names the public values NEXT_PUBLIC_*; map only those two to the names the app reads.
process.env.VITE_SUPABASE_URL ||= process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||= process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ''

export default defineConfig({
  plugins: [react()],
  build: {
    // pet.html is the desktop pet window. The website never loads it.
    rollupOptions: { input: { main: 'index.html', pet: 'pet.html' } },
  },
  test: { include: ['src/**/*.test.ts', 'desktop/src/**/*.test.ts'], environment: 'node' },
})
