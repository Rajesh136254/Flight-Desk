import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  // Prefer TypeScript sources over stale, previously generated .js siblings.
  // Otherwise extensionless imports such as './FleetPage' can load old code.
  resolve: {extensions: ['.tsx', '.ts', '.jsx', '.js', '.mjs', '.mts', '.cjs', '.cts', '.json']},
  server: {proxy: {'/api': 'http://127.0.0.1:8000'}},
});
