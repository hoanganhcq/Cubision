import { readFile } from 'node:fs/promises';
import { build } from 'vite';

// Inline API config overrides vite.config.ts only for this test fixture.
await build({
  define: { 'import.meta.env.APP_VERSION': JSON.stringify('update-baseline') },
  build: { outDir: 'playwright-report/release-a' },
});

// A missing or identical SW would make the update scenario meaningless.
const [production, baseline] = await Promise.all([
  readFile('dist/sw.js', 'utf8'),
  readFile('playwright-report/release-a/sw.js', 'utf8'),
]);
if (production === baseline) {
  throw new Error(
    'PWA baseline must differ from the production service worker',
  );
}
