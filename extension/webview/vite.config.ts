import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import path from 'path';

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    // VSCode Webviewに読み込まれるため、単一JSファイルにバンドルする
    outDir: 'dist',
    rollupOptions: {
      output: {
        // ファイル名を固定（extension.ts でパスを参照するため）
        entryFileNames: 'assets/index.js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name].[ext]',
      },
    },
  },
  // Wasmファイルの処理設定
  assetsInclude: ['**/*.wasm'],
  optimizeDeps: {
    // Wasmモジュールは事前バンドルしない（動的インポートで読み込む）
    exclude: ['@/wasm/pkg'],
  },
});
