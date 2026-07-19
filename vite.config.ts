import path from "path"
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    host: true,
    port: 5174,
    proxy: {
      "/api/cerebras": {
        target: "https://api.cerebras.ai",
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/cerebras/, ""),
      },
      "/api/groq": {
        target: "https://api.groq.com",
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/groq/, ""),
      },
      "/api/grok": {
        target: "https://api.x.ai",
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/grok/, ""),
      },
    },
  },
  optimizeDeps: {
    include: ['sql.js'],
  },
})
