import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: { port: 5173 },
  // The Design Studio loads its 3D modules lazily. Pre-bundling them stops the dev server
  // from reloading the page the first time the 3D view or a 3D export is used.
  optimizeDeps: {
    include: [
      'three',
      '@react-three/fiber',
      'three/addons/controls/OrbitControls.js',
      'three/addons/controls/TransformControls.js',
      'three/addons/environments/RoomEnvironment.js',
      'three/addons/exporters/GLTFExporter.js',
      'three/addons/exporters/STLExporter.js',
    ],
  },
  build: {
    chunkSizeWarningLimit: 900,
  },
})
