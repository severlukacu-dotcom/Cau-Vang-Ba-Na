import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
export default defineConfig({
  assetsInclude: ['**/*.bin'],
  plugins: [viteSingleFile({ removeViteModuleLoader: true })],
  base: './',
  build: {
    outDir: 'dist-wall',
    target: 'es2020',
    sourcemap: false,
    modulePreload: false,
    assetsInlineLimit: 20000000,
  },
})
