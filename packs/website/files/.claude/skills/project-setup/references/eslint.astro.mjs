// Lint for an Astro website: the design system, the folders and their import direction, accessible markup.
// Copy to eslint.config.mjs. A finding means the file or the value is in the wrong place: fix that, never the rule.
import { defineConfig } from 'eslint/config';
import astro from 'eslint-plugin-astro';
import tailwind from 'eslint-plugin-better-tailwindcss';
import boundaries from 'eslint-plugin-boundaries';
import tseslint from 'typescript-eslint';

/** Every folder of src/ is one level (folder-structure rule). */
const LEVELS = [
  { type: 'pages', pattern: 'src/pages' },
  { type: 'layouts', pattern: 'src/layouts' },
  { type: 'global', pattern: 'src/components/global' },
  { type: 'sections', pattern: 'src/components/sections' },
  { type: 'composites', pattern: 'src/components/composites' },
  { type: 'ui', pattern: 'src/components/ui' },
  { type: 'features', pattern: 'src/features/*', capture: ['feature'] },
  { type: 'actions', pattern: 'src/actions' },
  { type: 'server', pattern: 'src/server' },
  { type: 'seo', pattern: 'src/seo' },
  { type: 'i18n', pattern: 'src/i18n' },
  { type: 'lib', pattern: 'src/lib' },
  { type: 'styles', pattern: 'src/styles' },
  { type: 'assets', pattern: 'src/assets' },
];

const allow = (from, to) => ({ from: { element: { type: from } }, allow: { to: { element: { types: to } } } });

/** Imports go down, never up or sideways. */
const DIRECTION = [
  allow('pages', ['pages', 'layouts', 'sections', 'composites', 'ui', 'features', 'seo', 'i18n', 'lib', 'assets']),
  allow('layouts', ['layouts', 'global', 'seo', 'i18n', 'lib', 'styles', 'assets']),
  allow('global', ['global', 'composites', 'ui', 'i18n', 'lib', 'assets']),
  allow('sections', ['sections', 'composites', 'ui', 'i18n', 'lib', 'assets']),
  allow('composites', ['composites', 'ui', 'lib', 'assets']),
  allow('ui', ['ui', 'lib', 'assets']),
  allow('features', ['composites', 'ui', 'i18n', 'lib', 'server', 'assets']),
  { from: { element: { type: 'features' } }, allow: { to: { element: { type: 'features', captured: { feature: '{{ from.captured.feature }}' } } } } },
  allow('actions', ['features']),
  allow('server', ['server', 'i18n', 'lib']),
  allow('seo', ['seo', 'i18n', 'lib', 'assets']),
  allow('lib', ['lib', 'i18n']),
  allow('i18n', ['i18n']),
];

export default defineConfig(
  { ignores: ['dist/', '.astro/', '.cloudflare/', '.claude/', '.evidence/', 'docs/', 'public/', 'scripts/ui-check/', 'scripts/ui-check.ts'] },
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
  ...astro.configs['jsx-a11y-recommended'],

  {
    files: ['src/**/*.{ts,astro}'],
    plugins: { boundaries },
    settings: {
      'boundaries/elements': LEVELS,
      'boundaries/include': ['src/**/*.ts', 'src/**/*.astro'],
      'boundaries/ignore': ['src/content.config.ts', 'src/env.d.ts'],
      'import/resolver': { typescript: { project: './tsconfig.json' } },
    },
    rules: {
      'boundaries/no-unknown-files': 'error',
      'boundaries/dependencies': ['error', { default: 'disallow', policies: DIRECTION }],
    },
  },
  {
    files: ['src/components/**/*.astro'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/components/sections/*.astro', '../sections/*.astro'],
              message: 'A section never imports a section: move the shared part to components/composites/.',
            },
            { group: ['@/server/*', '@/actions/*'], message: 'Server code never reaches a component: call it through astro:actions.' },
          ],
        },
      ],
    },
  },

  // The design system: only its tokens exist, and nothing is styled around it.
  {
    files: ['src/**/*.{ts,tsx,astro}'],
    plugins: { 'better-tailwindcss': tailwind },
    settings: { 'better-tailwindcss': { entryPoint: 'src/styles/global.css' } },
    rules: {
      // c-…: a class written in the component's own <style>.
      'better-tailwindcss/no-unknown-classes': ['error', { ignore: ['^c-', '^skip-link$'] }],
      'better-tailwindcss/no-conflicting-classes': 'error',
      'better-tailwindcss/no-restricted-classes': [
        'error',
        {
          restrict: [
            { pattern: '^(?:.*:)?-?(?!transition-)[a-z-]+-\\[.*\\]$', message: 'No arbitrary values: use a token, or add one to the design system first.' },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'JSXAttribute[name.name="style"][value.type="Literal"]',
          message: 'No inline styles. Pass a computed value as a custom property: style={{ "--i": index }}.',
        },
      ],
    },
  },
);
