import chokidar from 'chokidar';
import tailwindcss from '@tailwindcss/vite';
import type { Plugin } from 'vite';
import istanbul from 'vite-plugin-istanbul';
import { twd } from 'twd-js/vite-plugin';

// Full-reload the browser when a TWD test file changes.
//
// Why a custom plugin is needed on Nuxt 4 with Vite 7 or 8:
//  - The bundled `twdHmr` plugin relies on Vite's legacy `handleHotUpdate`
//    hook, which these versions no longer call (it uses the per-environment
//    `hotUpdate` hook instead), so it never fires here.
//  - TWD test files are loaded via `import.meta.glob` inside a detached
//    virtual module, so they're never part of Vite's module graph. Vite
//    only watches files that are in the graph, so neither `hotUpdate` nor
//    Vite's own `server.watcher` ever sees a test-file change.
//
// The robust fix: run our own watcher over the test files and tell the
// browser to reload when one changes.
function twdTestHmr(): Plugin {
  const isTestFile = (file: string) => /\.twd\.test\.tsx?$/.test(file);
  return {
    name: 'twd-test-hmr',
    apply: 'serve',
    configureServer(server) {
      // Note: under Nuxt, Vite's `config.root` is the app/ srcDir (not the
      // project root), which is exactly where twd-tests live.
      const watcher = chokidar.watch(server.config.root, {
        ignored: (path) => /node_modules|\.nuxt|\.output|\.git/.test(path),
        ignoreInitial: true,
      });
      const reload = (file: string) => {
        if (!isTestFile(file)) return;
        // Vite caches the transformed test module and never invalidates it,
        // because the file isn't in its watched module graph. Without this,
        // a reload just re-serves the STALE cached module. Drop it from the
        // graph so the reload re-transforms the file from disk.
        const graph = server.environments?.client?.moduleGraph ?? server.moduleGraph;
        for (const mod of graph.getModulesByFile(file) ?? []) {
          graph.invalidateModule(mod);
        }
        server.ws.send({ type: 'full-reload', path: '*' });
      };
      watcher.on('change', reload).on('add', reload).on('unlink', reload);
      server.httpServer?.once('close', () => void watcher.close());
    },
  };
}

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  // twd.visit() leaves the current page through a route that does not exist.
  // Newer Nuxt versions (seen in 4.7) load unknown routes from the server
  // instead, so the page would stay as it is between tests. Only for dev:
  // production keeps the Nuxt default.
  $development: {
    // @ts-ignore The types of Nuxt 4.5 do not know this option yet.
    experimental: { serverPathFallback: false },
  },
  // Off in CI, so its floating button does not end up in the recordings.
  devtools: { enabled: !process.env.CI },
  // Global stylesheet that pulls in Tailwind (see app/assets/css/main.css).
  css: ['~/assets/css/main.css'],
  vite: {
    plugins: [
      // Tailwind v4 integrates via its Vite plugin — no tailwind.config.js needed.
      tailwindcss(),
      // Nuxt serves Vite under `/_nuxt/`. A worker registered there cannot
      // control the pages, so it is served from the site root instead.
      twd({
        testFilePattern: '/**/*.twd.test.ts',
        serviceWorkerUrl: '/mock-sw.js',
        search: true, // filter box
        pace: true, // speed selector
      }),
      // Reloads the browser on test-file edits (see twdTestHmr above).
      twdTestHmr(),
      // Coverage of the browser code, only in CI. Server code is not measured.
      process.env.CI
        ? istanbul({
            include: 'app/**/*',
            exclude: ['node_modules', 'app/twd-tests/**'],
            extension: ['.ts', '.vue'],
          })
        : null,
    ],
  },
});
