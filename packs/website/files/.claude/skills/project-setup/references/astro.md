# The empty project: Astro

Nothing below brings a page, a component or a style with it. It's the framework, its checks and its settings, ready for the design system. Run in the project root; versions are checked on npm first and recorded in Tech.md § 1. Tested 2026-12-22 with Astro 7.5, Tailwind 4.3, ESLint 10 and pnpm 12.

## 1. Create it beside Loxper's files

```sh
pnpm dlx create-astro@<version> .loxper/setup/<name> --template minimal --no-ai --no-install --no-git --skip-houston --yes
```

Move `astro.config.mjs`, `package.json`, `tsconfig.json`, `public/` and `src/` up to the root, add its `.gitignore` lines to ours, and delete `.loxper/setup/`. Never replace `.claude/`, `docs/`, `AGENTS.md`, `CLAUDE.md`, `.loxper/` or `.vscode/`; its README stays out. Delete Astro's favicon files too: the real ones come with the design.

`pnpm-workspace.yaml` lists the packages that may run an install script (without it pnpm 12 stops with `ERR_PNPM_IGNORED_BUILDS`) and saves exact versions:

```yaml file=pnpm-workspace.yaml
savePrefix: ''
allowBuilds:
  esbuild: true
  sharp: true
  unrs-resolver: true
  workerd: true
```

## 2. Packages

```sh
pnpm install
pnpm astro add tailwind --yes
pnpm add @astrojs/cloudflare tailwind-variants
pnpm add -D typescript@6 @astrojs/check cf eslint typescript-eslint eslint-plugin-astro eslint-plugin-jsx-a11y \
  eslint-plugin-boundaries eslint-import-resolver-typescript eslint-plugin-better-tailwindcss \
  prettier prettier-plugin-astro prettier-plugin-tailwindcss
node -e 'const fs=require("fs"),p=JSON.parse(fs.readFileSync("package.json"));for(const g of ["dependencies","devDependencies"])for(const n in p[g])p[g][n]=JSON.parse(fs.readFileSync("node_modules/"+n+"/package.json")).version;fs.writeFileSync("package.json",JSON.stringify(p,null,2)+"\n")'
pnpm install
```

The last two lines pin what the installer wrote as a range (`^7.5.2`) to the version that's installed. `savePrefix` does it for every package added later, so a build next month is the build you tested. Upgrades are a task of their own.

**TypeScript stays on 6** until `astro check` and `typescript-eslint` accept 7: with 7 the type check refuses to run (checked 2026-12-22).

## 3. Settings

The addresses live in one place, and the build's mode picks one. No env file holds them.

```js file=site.config.mjs
/** The site's address in each environment. The build's --mode picks one. */
export const ADDRESSES = {
  production: 'https://www.example.com',
  staging: 'https://staging.example.com',
  development: 'http://localhost:4321',
};
```

```js file=astro.config.mjs
// @ts-check
import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { ADDRESSES } from './site.config.mjs';

export default defineConfig({
  site: process.argv.includes('staging') ? ADDRESSES.staging : ADDRESSES.production,
  // Every page is built ahead of time. Only files with `prerender = false` run on the server.
  output: 'static',
  adapter: cloudflare({ imageService: 'compile', prerenderEnvironment: 'node' }),
  // /contact, not /contact/: one address per page, the same in links, canonicals and the sitemap.
  trailingSlash: 'never',
  build: { format: 'file' },
  session: false,
  vite: { plugins: [tailwindcss()] },
});
```

```ts file=src/lib/site.ts
import { ADDRESSES } from '../../site.config.mjs';
export type SiteEnvironment = keyof typeof ADDRESSES;
/** Where this build runs. Only production is indexed,
tracked and free of drafts. */ export const SITE_ENVIRONMENT = (import.meta.env.MODE in ADDRESSES ? import.meta.env.MODE : 'development') as SiteEnvironment;
export const IS_PRODUCTION = SITE_ENVIRONMENT === 'production';
export const SITE_ADDRESS = ADDRESSES[SITE_ENVIRONMENT];
```

```json file=tsconfig.json
{
  "extends": "astro/tsconfigs/strictest",
  "include": [".astro/types.d.ts", "**/*"],
  "exclude": ["dist", ".cloudflare", ".claude", "scripts/ui-check", "scripts/ui-check.ts"],
  "compilerOptions": { "paths": { "@/*": ["./src/*"] } }
}
```

```js file=prettier.config.mjs
const config = {
  singleQuote: true,
  printWidth: 160,
  plugins: ['prettier-plugin-astro', 'prettier-plugin-tailwindcss'],
  tailwindStylesheet: './src/styles/global.css',
  overrides: [{ files: '*.astro', options: { parser: 'astro' } }],
};

export default config;
```

`.prettierignore`: `dist`, `.astro`, `.cloudflare`, `pnpm-lock.yaml`, `scripts/ui-check*`, and Loxper's files (`.claude`, `docs`, `AGENTS.md`, `CLAUDE.md`, `.loxper`, `.mcp.json`). `.gitignore`: add `.cloudflare/`, `.evidence/`.

**The UI check** (`scripts/ui-check*`, installed next) is a finished tool with its own tests: type check, lint and formatter leave it alone, as above. It doesn't pass these strict settings and doesn't need to.

`eslint.config.mjs`: copy `eslint.astro.mjs` from this folder. It is what makes "nothing outside the design system" true: an unknown color, an arbitrary value, an inline style, a file in the wrong folder or an import going up fails the check.

## 4. Cloudflare

When the site has a form or a database (`site-services` skill for the account side):

```ts file=cloudflare.config.ts
import { bindings, defineConfig } from 'cf/config';

// One Worker and one database per environment, never shared. Secrets are set on each Worker, never here.
const ENVIRONMENTS = {
  production: { worker: 'example', domain: 'www.example.com', database: 'example', databaseId: '11111111-1111-4111-8111-111111111111' },
  staging: { worker: 'example-staging', domain: 'staging.example.com', database: 'example-staging', databaseId: '22222222-2222-4222-8222-222222222222' },
};

export default defineConfig(({ mode }) => {
  const environment = mode === 'staging' ? ENVIRONMENTS.staging : ENVIRONMENTS.production;
  return {
    worker: {
      name: environment.worker,
      compatibilityDate: '2026-12-01',
      compatibilityFlags: ['nodejs_compat'],
      domains: mode === 'development' ? [] : [environment.domain],
      env: { DB: bindings.d1({ name: environment.database, id: environment.databaseId }) },
    },
  };
});
```

```ts file=src/env.d.ts
/// <reference types="astro/client" />

// What cloudflare.config.ts binds, plus the secrets and settings each Worker holds.
// Declared by hand: Cloudflare's global types clash with the browser's.
declare namespace Cloudflare {
  interface Env {
    DB: {
      prepare(query: string): D1Statement;
    };
    POSTMARK_SERVER_TOKEN?: string;
    EMAIL_FROM?: string;
    EMAIL_TO?: string;
  }
  interface D1Statement {
    bind(...values: (string | number | null)[]): D1Statement;
    first<T>(): Promise<T | null>;
    all<T>(): Promise<{ results: T[] }>;
    run(): Promise<unknown>;
  }
}

declare module 'cloudflare:workers' {
  export const env: Cloudflare.Env;
}
```

The local database is a script, `pnpm db:local` (below), run before `pnpm build --mode staging && pnpm preview --mode staging`. **`cf d1` changes the real database unless it says `--local`**: agents use the script, and the real ones change only through the deploy workflow. A site with no form needs none of this.

## 5. Scripts

```json
{
  "dev": "astro dev",
  "build": "astro build",
  "preview": "astro preview",
  "typecheck": "astro check",
  "lint": "eslint .",
  "format": "prettier --write .",
  "format:check": "prettier --check .",
  "db:local": "cf d1 migrations apply <staging database id> --mode staging --local --dir migrations",
  "checks": "pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build"
}
```

`pnpm test` comes with M01's test runner; leave it out of `checks` until then. When a coding agent starts `astro dev`, Astro puts it in the background by itself; `ASTRO_DEV_BACKGROUND=0` keeps it in the foreground. <!-- verified: https://docs.astro.build/en/guides/build-with-ai/, 2026-12-22 -->

## 6. Docs for agents

Add Astro's official docs server to `.mcp.json`: `"astro-docs": { "type": "http", "url": "https://mcp.docs.astro.build/mcp" }`. Astro changes between versions: look there before writing config, content collections, images or i18n from memory. <!-- verified: https://docs.astro.build/en/guides/build-with-ai/, 2026-12-22 -->
