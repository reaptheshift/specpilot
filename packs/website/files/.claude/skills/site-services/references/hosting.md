# GitHub, hosting and the domain

## GitHub

1. `gh repo create <owner>/<name> --private --source . --push` once the owner agrees on the name and account. Push `main` and `staging`. Both are the owner's OK in the Prepare step.
2. Two environments, `staging` and `production`, each with its own secrets and variables (`gh secret set --env staging NAME`: the owner pastes the value into the prompt).
3. Protect `main`: changes only through a pull request with passing checks. GitHub offers rules on private repositories only on paid plans; without them, the same flow by agreement.
4. **Going live:** a pull request from `staging` to `main`, listing what changes for visitors. The owner merges. Never merge for them.

## Cloudflare

Commands: `cf cli search "<what you want to do>"`, then that command's `--help`. The owner signs in once with `cf auth login`.

1. One Worker and one D1 database per environment, named in `cloudflare.config.ts`.
2. An API token for GitHub, limited to this account's Workers, D1 and this zone. The owner creates it and stores it.
3. Secrets on each Worker (`cf workers secrets`), typed by the owner.
4. Staging deploys first, from the workflow, and is proven: the address answers with the new page's text, not just "deployed".
5. **Edge rules, not code:** `http` to `https`, the other host to the main one (301), old addresses of a moved site.

**Lock staging** with Cloudflare Access, free for up to 50 people <!-- verified: https://www.cloudflare.com/plans/zero-trust-services/, 2026-12-22 -->: an application for `staging.<domain>` with two rules: *Allow* for the emails the owner names (they get a one-time code), and *Service Auth* for a service token the tests use. The site's `noindex` and closed `robots.txt` stay as a second layer.

### Next.js on Cloudflare

- **The adapter is OpenNext,** `@opennextjs/cloudflare`: it takes Next.js 16 and the newest 15 <!-- verified: https://opennext.js.org/cloudflare, 2026-12-22 -->. Cloudflare recommends its own **vinext** for new apps, but it's in beta: check its status, and don't put a client's site on a beta <!-- verified: https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/, 2026-12-22 -->.
- **Prove it in M01,** on staging: a page built on each visit, `proxy.ts` when there is one, pictures in AVIF and WebP (they need Cloudflare Images set up), a form that saves, a page refreshed after a content change. This template has no tested recipe for it yet, so follow the adapter's own guide.
- **Something the site needs fails?** Tell the owner what and what Vercel Pro costs, and move before any page is built on it.

## Vercel

1. The GitHub repository connected to one project; `main` is production.
2. **Staging's address:** on Pro, a custom environment `staging` that follows the `staging` branch <!-- verified: https://vercel.com/docs/deployments/custom-environments, 2026-12-22 -->. On Hobby, `staging.<domain>` as a domain assigned to the `staging` branch, with its variables set for that branch.
3. Variables per environment, `NEXT_PUBLIC_SITE_ENVIRONMENT` included. Set the framework to Next.js in `vercel.json` before the first deploy.
4. Lock staging with Vercel's Deployment Protection; the tests use its automation bypass.
5. **Hobby is for personal, non-commercial sites only.**

## A server (VPS)

Docker Compose with Caddy for certificates, two stacks (staging, production), deployed by GitHub Actions over SSH with a key that can do nothing else. Automatic security updates, a daily backup copied elsewhere, an uptime check, and the name of the person who looks after it.

## The domain

1. Find out early who has the login. It's the item that delays launches.
2. Copy every existing DNS record before touching anything.
3. Where it's hosted on Cloudflare, moving the DNS there is usually needed: import the records, compare them with the copy, only then change the name servers. **Email keeps working:** check MX, SPF, DKIM and DMARC before and after.
4. `staging.<domain>` can work weeks before the main address moves. Lower the TTL a day before launch.
5. Launch: the record changes, the certificate is issued, the main address and the other host answer correctly, a test email arrives.
