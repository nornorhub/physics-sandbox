import { defineConfig } from 'vite';

export default defineConfig(({ command }) => ({
  // GitHub Pages serves the site from https://nornorhub.github.io/physics-sandbox/,
  // so built asset URLs must start with /physics-sandbox/. The dev server uses '/'.
  base: command === 'build' ? '/physics-sandbox/' : '/',
  server: {
    // Listen on the local network too, so the dev site can be opened on a phone
    // connected to the same Wi-Fi (NFR-4: test on a phone from day one).
    host: true,
  },
}));
