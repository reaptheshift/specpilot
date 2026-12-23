# The empty project: Next.js

The framework, its checks and its settings, without a page or a component. Run in the project root; versions are checked on npm first and recorded in Tech.md § 1. Tested 2026-12-22 with Next.js 16.5, Tailwind 4.3, ESLint 10 and pnpm 12.

## 1. Create it beside Loxper's files

```sh
pnpm dlx create-next-app@<version> .loxper/setup/<name> --ts --tailwind --eslint --app --src-dir \
  --import-alias "@/*" --use-pnpm --empty --skip-install --disable-git --yes
```

Move `package.json`, `pnpm-workspace.yaml`, `next.config.ts`, `tsconfig.json`, `next-env.d.ts` and `src/` up to the root, append its `AGENTS.md` block (between the `nextjs` markers) to ours, add its `.gitignore` lines to ours, and delete `.loxper/setup/`. Its README stays out.

## 2. Packages

```sh
echo "savePrefix: ''" >> pnpm-workspace.yaml
pnpm install
pnpm add tailwind-variants zod
pnpm add -D typescript@6 eslint-plugin-boundaries eslint-import-resolver-typescript eslint-plugin-better-tailwindcss \
  eslint-plugin-jsx-a11y prettier prettier-plugin-tailwindcss
node -e 'const fs=require("fs"),p=JSON.parse(fs.readFileSync("package.json"));for(const g of ["dependencies","devDependencies"])for(const n in p[g])p[g][n]=JSON.parse(fs.readFileSync("node_modules/"+n+"/package.json")).version;fs.writeFileSync("package.json",JSON.stringify(p,null,2)+"\n")'
pnpm install
```

The last two lines pin what the installer wrote as a range (`^7.5.2`) to the version that's installed. `savePrefix` does it for every package added later, so a build next month is the build you tested. Upgrades are a task of their own.

**TypeScript stays on 6:** Next.js's ESLint config accepts nothing newer yet (checked on npm, 2026-12-22).

shadcn only when the plan needs a component from it (a calendar, a combobox): `pnpm dlx shadcn@<version> init`, then restyle it with the tokens.

## 3. Files

- Delete `src/app/globals.css`. The styles are `src/styles/global.css`, from the `site-design` skill, imported once in the root layout.
- `eslint.config.mjs`: copy `eslint.next.mjs` from this folder.
- `prettier.config.mjs`: the one in `astro.md` without the Astro plugin and its override. `.prettierignore`: `.next`, `next-env.d.ts`, `pnpm-lock.yaml`, `scripts/ui-check*` and Loxper's files.
- `tsconfig.json`: add `"noUncheckedIndexedAccess": true` and exclude `.claude`, `scripts/ui-check` and `scripts/ui-check.ts`. The UI check is a finished tool with its own tests.
- `next.config.ts`: `images: { formats: ['image/avif', 'image/webp'] }`, and `trailingSlash` left off.

The addresses live in one place. The host sets `NEXT_PUBLIC_SITE_ENVIRONMENT` per environment; anything else is development:

```ts
// src/lib/site.ts
export const ADDRESSES = {
  production: 'https://www.example.com',
  staging: 'https://staging.example.com',
  development: 'http://localhost:3000',
} as const;

const named = process.env.NEXT_PUBLIC_SITE_ENVIRONMENT;

/** Where this build runs. Only production is indexed, tracked and free of drafts. */
export const SITE_ENVIRONMENT = named === 'production' || named === 'staging' ? named : 'development';
export const IS_PRODUCTION = SITE_ENVIRONMENT === 'production';
export const SITE_ADDRESS = ADDRESSES[SITE_ENVIRONMENT];
```

## 4. Scripts

`dev`, `build` and `start` as they come, plus:

```json
{
  "typecheck": "next typegen && tsc --noEmit",
  "lint": "eslint .",
  "format": "prettier --write .",
  "format:check": "prettier --check .",
  "checks": "pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build"
}
```

`pnpm test` comes with M01's test runner; leave it out of `checks` until then.

## 5. How the recipes translate

| Astro | Next.js |
|---|---|
| `Name.astro` with a `<script>` | `name.tsx`; the script becomes a small `"use client"` piece, or a hook inside one |
| `<style>` in the component | A CSS module next to it, same `c-` classes |
| `<Picture>` | `<Image>`; `priority` or `preload` only on the first screen's image (see this version's docs for which) |
| Fonts API | `next/font`, `variable: '--font-body-file'` |
| Content collections | Typed content files with Zod, or MDX |
| `astro:i18n` | `next-intl`: `localePrefix: 'as-needed'` leaves the default language at the root, `pathnames` holds translated addresses. It needs `src/proxy.ts` <!-- verified: https://next-intl.dev/docs/routing/configuration, 2026-12-22 --> |
| `sitemap.xml` and `robots.txt` endpoints | `src/app/sitemap.ts`, `src/app/robots.ts` |
| `404.astro` | `not-found.tsx` in the language's segment |

Every page is still static: no `cookies()` or `headers()` in a layout, `generateStaticParams` for every language and entry.

Docs for this exact version are in `node_modules/next/dist/docs/`. Read the page on what you're about to use.
