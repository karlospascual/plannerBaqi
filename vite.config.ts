import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react' // o tu framework

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,       // Esto expone la app en la red local
    port: 5173,       // Opcional, por defecto es 5173
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: false,
        rewrite: (path) => path.replace(/^\/api/u, ''),
      },
    },
  },
})
