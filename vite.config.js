import fs from 'node:fs';
import crypto from 'node:crypto';
function restoreMedia() {
  const assets = {'public/developer-avatar.png': '33e5bdb6a414dd620b826534a5f03e0f61f0d58a2dba6ad0cf0c384616a4e3b6', 'public/videos/signin-earth-background.mp4': 'db2504064b16134f2b73fb48b296cb5adec4847839b7e09d935eee356722756a', 'public/videos/hero-nature-wallpaper.mp4': '1c1e60f3b09d386f92fd7d5c7863cb35c5e62482da67b95939c3948980632672'};
  for (const [file,digest] of Object.entries(assets)) {
    if (fs.existsSync(file)) continue;
    const parts = [];
    for(let i=0; ;i++) {
      const part = file + '.part' + String(i).padStart(3,'0');
      if(!fs.existsSync(part)) break;
      parts.push(fs.readFileSync(part));
    }
    const data = Buffer.concat(parts);
    if (crypto.createHash('sha256').update(data).digest('hex') !== digest) throw new Error('Incomplete media: '+file);
    fs.writeFileSync(file,data);
  }
}
restoreMedia();
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Proxy all /api/* requests to FastAPI backend during development
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        // No rewrite needed — backend routes are prefixed with /api
      },
      '/health': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
  build: {
    // Split large chunks to avoid >500kB warnings
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'charts': ['recharts'],
          'icons': ['lucide-react'],
        },
      },
    },
  },
});
