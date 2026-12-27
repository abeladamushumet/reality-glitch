import { cpSync, createReadStream, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vitest/config';

const root = path.dirname(fileURLToPath(import.meta.url));
const wasmSource = path.join(root, 'node_modules/@mediapipe/tasks-vision/wasm');

/**
 * Serves MediaPipe's WebAssembly runtime from our own origin instead of a CDN,
 * so the studio works offline and the page needs no third-party requests.
 */
function selfHostedMediaPipe(): Plugin {
  let outDir = 'dist';
  return {
    name: 'self-hosted-mediapipe',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use('/mediapipe', (request, response, next) => {
        const file = path.join(wasmSource, path.basename((request.url ?? '').split('?')[0] ?? ''));
        if (!existsSync(file)) return next();
        response.setHeader(
          'Content-Type',
          file.endsWith('.wasm') ? 'application/wasm' : 'text/javascript',
        );
        createReadStream(file).pipe(response);
      });
    },
    closeBundle() {
      // The worker is an ES module, so only the module build of the runtime is needed.
      for (const name of ['vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm']) {
        cpSync(path.join(wasmSource, name), path.join(outDir, 'mediapipe', name));
      }
    },
  };
}

/** The dev server needs inline scripts and a websocket for HMR, so the policy is build-only. */
function contentSecurityPolicy(): Plugin {
  const policy = [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
  ].join('; ');
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
        injectTo: 'head-prepend',
      },
    ],
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), selfHostedMediaPipe(), contentSecurityPolicy()],
  resolve: { alias: { '@': path.join(root, 'src') } },
  worker: { format: 'es' },
  // Inlined fonts would be data: URLs, which the content security policy blocks.
  build: { target: 'es2022', assetsInlineLimit: 0 },
  test: {
    environment: 'jsdom',
    include: ['tests/{unit,integration}/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
});
