import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

export default defineConfig(({ mode }) => {
  // The same .env file the server reads.
  const { SERVER_PORT = '8080' } = loadEnv(mode, '..', 'SERVER_PORT')

  return {
    plugins: [react()],
    server: {
      // The page asks its own address, and this passes the request on to the server.
      proxy: { '/api': `http://localhost:${SERVER_PORT}` },
    },
    test: {
      environment: 'jsdom',
      // Lets the tests read the style sheets; they are left empty otherwise.
      css: true,
    },
  }
})
