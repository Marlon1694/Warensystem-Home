import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

/**
 * Build der Browser-Demo: dieselbe Oberfläche, aber ohne Server, ohne Service
 * Worker und in einer einzigen Datei. Ausgetauscht werden der Einstiegspunkt
 * und alles, was eine Kamera braucht.
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: /^(\.\.?\/)+(components\/)?BarcodeCamera$/,
        replacement: fileURLToPath(new URL('./src/demo/BarcodeCamera.tsx', import.meta.url)),
      },
      {
        find: /^(\.\.?\/)+lib\/date-camera$/,
        replacement: fileURLToPath(new URL('./src/demo/date-camera.ts', import.meta.url)),
      },
      {
        find: /^(\.\.?\/)+(lib\/)?receipt-ocr$/,
        replacement: fileURLToPath(new URL('./src/demo/receipt-ocr.ts', import.meta.url)),
      },
      {
        find: /^(\.\.?\/)+(lib\/)?photo-codes$/,
        replacement: fileURLToPath(new URL('./src/demo/photo-codes.ts', import.meta.url)),
      },
      {
        find: /^\.\/pages\/ScanPage$/,
        replacement: fileURLToPath(new URL('./src/demo/ScanPage.tsx', import.meta.url)),
      },
    ],
  },
  build: {
    outDir: 'dist-demo',
    emptyOutDir: true,
    sourcemap: false,
    cssCodeSplit: false,
    // Bilder und Schrift wandern mit in die eine Datei.
    assetsInlineLimit: 10_000_000,
    rollupOptions: {
      input: fileURLToPath(new URL('./index.demo.html', import.meta.url)),
      output: {
        // Eine Datei statt vieler: das Ergebnis wird anschließend zu einer
        // einzelnen HTML-Seite zusammengefügt.
        inlineDynamicImports: true,
        entryFileNames: 'app.js',
        assetFileNames: 'app.[ext]',
      },
    },
  },
});
