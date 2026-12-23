import { defineConfig } from 'vite';
import { FULL_TITLE } from './src/title.ts';

export default defineConfig({
  // Relative paths, so one build works on any web address and inside the apps.
  base: './',
  build: { target: 'es2022' },
  plugins: [{ name: 'title', transformIndexHtml: html => html.replaceAll('%TITLE%', FULL_TITLE) }],
});
