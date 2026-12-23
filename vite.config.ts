import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

function pwaStubPlugin(): Plugin {
  const virtualId = 'virtual:pwa-register';
  const resolvedId = '\0virtual:pwa-register';
  return {
    name: 'pwa-demo-stub',
    resolveId(id) {
      if (id === virtualId) return resolvedId;
      return null;
    },
    load(id) {
      if (id === resolvedId) {
        return 'export function registerSW() { return () => {}; }';
      }
      return null;
    },
  };
}

export default defineConfig(({ mode }) => {
  const isDemo = mode === 'demo';

  return {
    base: './',
    plugins: [
      react(),
      isDemo
        ? pwaStubPlugin()
        : VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['icons/icon.svg', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png'],
            manifest: {
              name: 'Cartoon Wars',
              short_name: 'Cartoon Wars',
              description: 'High-contrast comic sketchbook stick-figure castle defense tug-of-war battle.',
              theme_color: '#1b1d24',
              background_color: '#f5f1e6',
              display: 'standalone',
              orientation: 'landscape',
              start_url: './',
              scope: './',
              icons: [
                {
                  src: './icons/icon-192.png',
                  sizes: '192x192',
                  type: 'image/png',
                },
                {
                  src: './icons/icon-512.png',
                  sizes: '512x512',
                  type: 'image/png',
                },
                {
                  src: './icons/icon-512.png',
                  sizes: '512x512',
                  type: 'image/png',
                  purpose: 'maskable',
                },
                {
                  src: './icons/icon.svg',
                  sizes: 'any',
                  type: 'image/svg+xml',
                },
              ],
            },
          }),
    ],
    build: isDemo
      ? {
          outDir: 'dist-demo',
          cssCodeSplit: false,
          assetsInlineLimit: 100000000,
          rollupOptions: {
            output: {
              format: 'iife',
              inlineDynamicImports: true,
              entryFileNames: 'bundle.js',
              assetFileNames: 'bundle.[ext]',
            },
          },
        }
      : {
          outDir: 'dist',
        },
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
    },
  };
});
