import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// Interfaz real con un adaptador en memoria: ninguna petición a Supabase.
export default defineConfig({
  optimizeDeps: { entries: ['tests/ui/index.html'] },
  plugins: [{
    name: 'baq233-fixtures',
    enforce: 'pre',
    resolveId(source) {
      if (source.endsWith('/hooks/usuarioFijo') || source.endsWith('/supabase/client')) {
        return fileURLToPath(new URL('./supabase-fixture.mjs', import.meta.url));
      }
    },
  }, react()],
  server: { host: '127.0.0.1', port: 5174, strictPort: true },
});
