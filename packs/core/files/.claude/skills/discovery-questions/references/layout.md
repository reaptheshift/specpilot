# Surfaces and code layout

For a product with more than one surface: a website and a dashboard, a user and an admin side, organizers and buyers, a mobile app and a web panel. Three separate decisions, often mixed up:

| Decision | Question | Who decides |
|----------|----------|-------------|
| **1. Surfaces** | Which faces does the product have, and who uses each one? | The intake and round 1 |
| **2. Address** | Where does each surface live: a path (`example.com/admin`), a subdomain (`admin.example.com`), an app store? | **The owner's preference**, with consequences explained |
| **3. Code layout** | One app with an area per surface, several apps in one repository, or separate repositories? | Recommended from the answers below, never from habit |

A subdomain doesn't need a separate app: one app can serve several subdomains. Several apps don't need subdomains either.

## Round 1 questions

Ask in plain words, about consequences, never in architecture terms. Add as category **F. Surfaces**:

- **Which surfaces?** list them from the brief and ask what's missing (e.g. website · client dashboard · organizer dashboard · admin)
- **Where should each live?** all under one address (`example.com/…`) · a subdomain each (`organizer.example.com`) · the website on the main domain, the apps on subdomains · not sure
- **If the admin side has a bug, may the public side go down with it?** yes, it's one product · no, the public side must stay up · they should never affect each other · not sure
- **Does someone other than the developers change one surface often?** no · a content team edits the website (a CMS) · each surface has its own team · not sure
- **Must the admin side be reachable only from certain places?** no · only with sign-in and roles · only from the office network or a VPN · not sure
- **Do the surfaces share the same brand and components?** yes, one brand · mostly, with small differences · each has its own look · not sure

## The criteria for the ★

**One app, one area per surface** (e.g. `src/app/(site)`, `src/app/organizer`, `src/app/admin` in Next.js), when:
- the surfaces share the brand, the data and most of the code,
- one release for everything is fine (a bug may affect every surface),
- one team builds everything.

**Several apps in one repository** (`apps/web`, `apps/organizer`, `apps/admin`, with shared packages for UI, data and config), when at least one holds:
1. **Release independence:** a surface must stay up when another breaks, or changes much more often (a content team on the website).
2. **Different technology:** a surface is a CMS site, a static site or a mobile app.
3. **Security isolation:** the admin's secrets (a service key that bypasses access rules) must not be in the public deployment, or the admin must be reachable only from certain places.
4. **Separate teams** build separate surfaces.
5. **Very different hosting needs:** a static site beside a heavy dashboard, or one build that has become slow.

**Separate repositories:** only for separate teams or companies with their own release process; sharing code then means publishing packages.

The ★ quotes the answers it rests on: "★ several apps, because you said the website is edited daily by the content team and must stay up when the admin breaks." With no answer pointing either way, recommend the simpler one and say so. "It's already set up that way" is never a reason: with a template, the starter app is built after the plan, in the layout chosen here.

## Recorded where

- The surfaces, their users, devices and addresses: `docs/discovery/foundation.md` § Surfaces, and PRD § Who it's for.
- The layout, its reason and the rejected alternative: `foundation.md` § Code layout and Tech.md § 2 **Folder structure**; after approval, the project's structure rule (`project-foundation` skill).
