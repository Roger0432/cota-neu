import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteStaticCopy } from 'vite-plugin-static-copy'

export default defineConfig({
  plugins: [
    react(),
    viteStaticCopy({
      targets: [{
        src: 'node_modules/pdfjs-dist/{wasm,iccs,standard_fonts}/*',
        dest: 'pdfjs',
        rename: { stripBase: 2 },
      }],
    }),
  ],
  server: { proxy: { '/api': 'http://localhost:3000' } },
})
