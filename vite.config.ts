import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { offlinePlugin } from './scripts/offline-plugin';
const headers={'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'};
export default defineConfig({ plugins: [react(),offlinePlugin()], server: { host: '0.0.0.0', allowedHosts: true, headers }, preview: { host:'0.0.0.0', allowedHosts:true, headers } });
