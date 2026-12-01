import { defineConfig } from 'vite'
import basicsSsl from '@vitejs/plugin-basic-ssl'; 

const API_TARGET = 'https://skylens-roan.vercel.app'

export default defineConfig({
  plugins: [basicsSsl()],
  worker: { format: 'es' },
  server: {
    host: true,
    proxy: {
      '/api': {target: API_TARGET, changeOrigin: true},
    },
  },
});
