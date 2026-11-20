import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  envDir: '../../',
  plugins: [react()],
  server: { port: 5181, proxy: { '/api': 'http://localhost:3000' }, watch: { ignored: ['**/src-tauri/target/**'] } },
});
