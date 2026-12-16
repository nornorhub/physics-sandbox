import { defineConfig } from 'vite';

export default defineConfig(({ command, isPreview }) => ({
  // GitHub Pages serves the site from https://nornorhub.github.io/physics-sandbox/,
  // so built asset URLs must start with /physics-sandbox/. `vite preview` serves that
  // same build, so it needs the same base. The dev server uses '/'.
  base: command === 'build' || isPreview ? '/physics-sandbox/' : '/',

  // Vitest settings. Engine tests run in plain Node.js, with no browser.
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
  },
}));
