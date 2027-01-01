import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// 构建产物仍为单个 dist/index.html（与上一版交付形态一致，双击即可离线打开）；
// 开发时使用 `npm run dev`，拥有真正的多模块热更新。
export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile()],
  build: {
    target: 'es2020',
    cssCodeSplit: false,
    chunkSizeWarningLimit: 6000,
  },
})
