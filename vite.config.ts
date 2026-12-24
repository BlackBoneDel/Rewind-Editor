import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { offlinePlugin } from './scripts/offline-plugin';
const headers={'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'};
// Vite no añade server.headers a algunas respuestas 304. WebKit exige COEP
// también al revalidar un module worker y, de lo contrario, rechaza su carga.
const earlyIsolationHeaders:Plugin={
 name:'early-isolation-headers',
 configureServer(server){server.middlewares.use((_request,response,next)=>{for(const [name,value] of Object.entries(headers))response.setHeader(name,value);next();});},
 configurePreviewServer(server){server.middlewares.use((_request,response,next)=>{for(const [name,value] of Object.entries(headers))response.setHeader(name,value);next();});},
};
// El primer uso del worker no debe descubrir una dependencia y recargar el editor.
export default defineConfig({ optimizeDeps: {include:['@mediapipe/tasks-vision','@fugood/node-whisper-wasm']}, plugins: [earlyIsolationHeaders,react(),offlinePlugin()], server: { host: '0.0.0.0', allowedHosts: true, headers }, preview: { host:'0.0.0.0', allowedHosts:true, headers } });
