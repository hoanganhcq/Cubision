import js from '@eslint/js';
import ts from 'typescript-eslint';
import svelte from 'eslint-plugin-svelte';
import globals from 'globals';
import prettier from 'eslint-config-prettier';
import svelteConfig from './svelte.config.js';

export default ts.config(
  {
    ignores: [
      '.github/modernize/.runtime/**',
      'dist/**',
      'node_modules/**',
      'test-results/**',
      'playwright-report/**',
      // Vendored Cat Cursor Pet engine: kept byte-identical to the source.
      'src/features/cat-pet/vendor/**',
    ],
  },
  js.configs.recommended,
  ...ts.configs.recommended,
  ...svelte.configs.recommended,
  { languageOptions: { globals: { ...globals.browser, ...globals.node } } },
  {
    files: ['**/*.svelte', '**/*.svelte.ts'],
    languageOptions: { parserOptions: { parser: ts.parser, svelteConfig } },
  },
  { rules: { '@typescript-eslint/no-explicit-any': 'error' } },
  prettier,
  ...svelte.configs.prettier,
);
