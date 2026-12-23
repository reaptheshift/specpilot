# End-to-end tests: the setup

Tested 2026-12-22 with Playwright 1.66 on an Astro site with a local D1.

`test` comes from `./site`, never from Playwright directly: that's where analytics is blocked and staging's lock is opened.

```ts file=playwright.config.ts
import { defineConfig, devices } from '@playwright/test';
import { ADDRESSES } from './site.config.mjs';

const address = process.env['E2E_BASE_URL'] ?? 'http://localhost:4321';
const hostOf = (url: string) => new URL(url).host.replace(/^www\./, '');
const isProduction = hostOf(address) === hostOf(ADDRESSES.production);

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never' }]] : 'list',
  // Production is only ever read. This holds whatever the command line asks for.
  ...(isProduction ? { grep: /@smoke/, grepInvert: /@form/ } : {}),
  use: { baseURL: address, trace: 'retain-on-failure' },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 800 } } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
  // Without an address, test the build of this checkout, in the mode it was built for.
  ...(process.env['E2E_BASE_URL']
    ? {}
    : {
        webServer: {
          command: `pnpm preview --mode ${process.env['MODE'] ?? 'staging'} --port 4321`,
          url: address,
          env: { ASTRO_PREVIEW_BACKGROUND: '0' },
          reuseExistingServer: !process.env['CI'],
        },
      }),
});
```

```ts file=tests/e2e/site.ts
import { test as base } from '@playwright/test';

export { expect } from '@playwright/test';

/** Hosts that count or record visitors. A test must never show up there. */
const TRACKERS = /googletagmanager\.com|google-analytics\.com|clarity\.ms|posthog\.com|connect\.facebook\.net|doubleclick\.net/;

export const test = base.extend<{ quiet: void }>({
  quiet: [
    async ({ context, baseURL }, use) => {
      const id = process.env['CF_ACCESS_CLIENT_ID'];
      const secret = process.env['CF_ACCESS_CLIENT_SECRET'];
      if (id && secret) {
        // Opens the lock on staging. Sent to our own address only, never to other hosts on the page.
        await context.route(`${baseURL}/**`, (route) =>
          route.continue({ headers: { ...route.request().headers(), 'CF-Access-Client-Id': id, 'CF-Access-Client-Secret': secret } }),
        );
      }
      await context.route(TRACKERS, (route) => route.abort());
      await use();
    },
    { auto: true },
  ],
});

/** An address that says it's a test, so what tests leave behind can be found and deleted. */
export const testEmail = () => `e2e+${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;
```

Every page, from the route table. New pages are covered the moment they're in it:

```ts file=tests/e2e/pages.spec.ts
import { ROUTES } from '../../src/i18n/routes';
import { expect, test } from './site';

const pages = Object.entries(ROUTES).flatMap(([name, addresses]) => Object.entries(addresses).map(([lang, path]) => ({ name, lang, path })));

for (const { name, lang, path } of pages) {
  test(`${name} (${lang}) is a complete page @smoke`, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('response', (response) => {
      if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`);
    });

    const answer = await page.goto(path);
    expect(answer?.status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', new RegExp(`^${lang}`));
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('main#main')).toHaveCount(1);
    await expect(page).toHaveTitle(/\S{3,}/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{50,}/);
    await expect(page.locator('img:not([alt])')).toHaveCount(0);
    expect(problems).toEqual([]);
  });
}

test('titles are all different @smoke', async ({ request }) => {
  const titles = await Promise.all(pages.map(async ({ path }) => /<title>([^<]*)/.exec(await (await request.get(path)).text())?.[1]));
  expect(new Set(titles).size).toBe(titles.length);
});

test('a wrong address answers 404 and offers a way out @smoke', async ({ page }) => {
  const answer = await page.goto('/this-page-does-not-exist');
  expect(answer?.status()).toBe(404);
  await expect(page.locator('main a[href]').first()).toBeVisible();
});
```

```ts file=tests/e2e/contact.spec.ts
import { expect, test, testEmail } from './site';

test('a message is sent and confirmed @form', async ({ page }) => {
  await page.goto('/contact');
  await page.locator('[name="name"]').fill('E2E');
  await page.locator('[name="email"]').fill(testEmail());
  await page.locator('[name="message"]').fill('[E2E] A test message. Please ignore.');
  // The spam check expects a person to need more than three seconds.
  await page.waitForTimeout(3100);
  await page.locator('[data-contact-send]').click();
  await expect(page.locator('[data-contact-sent]')).toBeVisible();
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });

  test('a message is sent and the address stays clean @form', async ({ page }) => {
    await page.goto('/contact');
    await page.locator('[name="name"]').fill('E2E');
    await page.locator('[name="email"]').fill(testEmail());
    await page.locator('[name="message"]').fill('[E2E] A test message. Please ignore.');
    await page.locator('[data-contact-send]').click();
    await expect(page).toHaveURL(/\/thanks$/);
  });
});
```

`request` in a test doesn't go through the page, so it doesn't open staging's lock: give it the same two headers when a test needs it there.

## Keep the two test runners apart

Vitest would pick up Playwright's files too:

```ts file=vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'], passWithNoTests: true },
});
```

## Scripts

```json
{
  "test:e2e": "playwright test",
  "test:links": "linkinator http://localhost:4321 --recurse --check-fragments --redirects error --skip \"^(?!http://localhost:4321)\"",
  "test:links:all": "linkinator --recurse --check-fragments",
  "test:lighthouse": "pnpm test:lighthouse:at http://localhost:4321",
  "test:lighthouse:at": "unlighthouse-ci --budget 90 --samples 3 --enable-i18n-pages --disable-dynamic-sampling --output-path .evidence/lighthouse --site"
}
```

`test:links` and `test:lighthouse` need the site running (`pnpm preview`). `test:links` leaves other sites out, so a partner's broken page never stops a deploy; `pnpm test:links:all <address>` checks those too. A social network that answers 403 or 999 isn't broken, it refuses robots: open it in a browser. `pnpm test:lighthouse:at <address>` measures another address, like the live site. `--disable-dynamic-sampling` matters: without it Unlighthouse measures only a few pages out of every group that looks alike. Packages: `@playwright/test`, `linkinator`, `@unlighthouse/cli`. The results are in `.evidence/lighthouse/ci-result.json`, one line per page and category.

**A measured page is a visit.** Unlighthouse opens every page several times in a real browser, so the analytics hosts are blocked there too. The scores then leave out what those scripts cost: measure the home page once without the block at launch.

```ts file=unlighthouse.config.ts
export default {
  lighthouseOptions: {
    blockedUrlPatterns: ['*googletagmanager.com*', '*google-analytics.com*', '*clarity.ms*', '*posthog.com*', '*connect.facebook.net*', '*doubleclick.net*'],
  },
};
```

## Cleaning up

Everything a test writes carries `e2e+…@example.com`. After a run against staging, the workflow deletes it (`deploy.cloudflare.yml`, last step). Locally: delete `.cloudflare/state` to start with an empty database.
