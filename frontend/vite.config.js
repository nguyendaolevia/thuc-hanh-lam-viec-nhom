import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // gọi backend thật khi chạy với VITE_USE_MOCK=false
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
})
