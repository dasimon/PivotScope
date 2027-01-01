import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'

/**
 * Monaco carries its own copy of DOMPurify (3.4.8 in Monaco 0.56): npm `overrides` cannot reach it
 * and `npm audit` does not see it. Send that import to the npm package, and fail the build if any
 * other copy still gets in, for instance after a Monaco upgrade that moves the file.
 * Build only: the dev server pre-bundles Monaco with esbuild and keeps its copy.
 */
function singleDompurify(): Plugin {
  const copies: string[] = []
  return {
    name: 'pivotscope:single-dompurify',
    apply: 'build',
    enforce: 'pre',
    buildStart() {
      copies.length = 0
    },
    resolveId(source, importer) {
      if (source.endsWith('/dompurify/dompurify.js') && importer?.includes('/monaco-editor/')) {
        return this.resolve('dompurify', importer, { skipSelf: true })
      }
      return null
    },
    transform(code, id) {
      if (code.includes('@license DOMPurify')) copies.push(id)
    },
    buildEnd(error) {
      if (error) return
      if (copies.length !== 1 || !copies[0].includes('/node_modules/dompurify/')) {
        this.error(`Expected DOMPurify from the npm package only, found: ${copies.join(', ') || 'none'}`)
      }
    },
  }
}

export default defineConfig({
  plugins: [singleDompurify(), vue()],
  // Relative paths: the SPA is served from a virtual origin
  // (https://pivotscope.local/) backed by the embedded resources.
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // A single JS and a single CSS file: fewer resources to embed and serve.
    rollupOptions: {
      output: {
        entryFileNames: 'app.js',
        chunkFileNames: 'app-[hash].js',
        assetFileNames: 'app.[ext]',
      },
    },
  },
})
