// Technology icons for the overview page. Brand icons come from Simple Icons (CC0-1.0,
// https://simpleicons.org) on jsDelivr, at a pinned version; every slug below was checked to exist there.
// Anything without a brand icon, or when the CDN can't be reached, gets a category icon drawn here.

export const SIMPLE_ICONS_VERSION = "16.40.0";
const ICON_BASE = `https://cdn.jsdelivr.net/npm/simple-icons@${SIMPLE_ICONS_VERSION}/icons`;

// Order matters: the more specific name comes first ("React Native" before "React").
// A null slug means "known, but Simple Icons has no icon for it": the category icon is used.
const BRANDS = [
  [/next\.?js/i, "nextdotjs"],
  [/react native/i, "react"],
  [/\breact\b/i, "react"],
  [/typescript/i, "typescript"],
  [/javascript/i, "javascript"],
  [/tailwind/i, "tailwindcss"],
  [/shadcn/i, "shadcnui"],
  [/supabase/i, "supabase"],
  [/postgres/i, "postgresql"],
  [/sqlite/i, "sqlite"],
  [/prisma/i, "prisma"],
  [/drizzle/i, "drizzle"],
  [/\bzod\b/i, "zod"],
  [/vercel/i, "vercel"],
  [/netlify/i, "netlify"],
  [/cloudflare/i, "cloudflare"],
  [/stripe/i, "stripe"],
  [/resend/i, "resend"],
  [/postmark/i, null],
  [/sentry/i, "sentry"],
  [/posthog/i, "posthog"],
  [/google analytics|\bga4\b/i, "googleanalytics"],
  [/\bpnpm\b/i, "pnpm"],
  [/\bnpm\b/i, "npm"],
  [/eslint/i, "eslint"],
  [/prettier/i, "prettier"],
  [/node\.?js/i, "nodedotjs"],
  [/docker/i, "docker"],
  [/github/i, "github"],
  [/playwright/i, null],
  [/vitest/i, "vitest"],
  [/django/i, "django"],
  [/fastapi/i, "fastapi"],
  [/python/i, "python"],
  [/\brust\b/i, "rust"],
  [/\bgo(lang)?\b/i, "go"],
  [/flutter/i, "flutter"],
  [/\bexpo\b/i, "expo"],
  [/swift/i, "swift"],
  [/kotlin/i, "kotlin"],
  [/openai|\bgpt\b/i, null],
  [/anthropic|claude/i, "anthropic"],
  [/firebase/i, "firebase"],
  [/mongodb/i, "mongodb"],
  [/redis/i, "redis"],
  [/clerk/i, "clerk"],
  [/auth0/i, "auth0"],
  [/upstash/i, "upstash"],
  [/astro/i, "astro"],
  [/sanity/i, "sanity"],
  [/contentful/i, "contentful"],
];

// Keywords that pick a category from the piece's name and what it's for, in priority order.
const CATEGORIES = [
  ["ai", /\b(ai|llm|gpt|claude|openai|anthropic|embeddings?)\b/i],
  ["payments", /payment|deposit|checkout|billing|invoice|stripe|subscription/i],
  ["email", /e-?mail|mail|newsletter|smtp|resend|postmark/i],
  ["sign-in", /sign-?in|log-?in|auth|session|account|sso|clerk/i],
  ["database", /database|postgres|sql|\bdb\b|table|data store|supabase|mongo|redis/i],
  ["storage", /storage|file|upload|image|photo|bucket|media|cdn/i],
  ["hosting", /host|deploy|server|vercel|netlify|cloudflare|preview|domain/i],
  ["analytics", /analytics|tracking|metrics|monitor|error|sentry|posthog/i],
  ["testing", /test|playwright|vitest|e2e|ui check|qa/i],
  ["tooling", /lint|format|package|build tool|pnpm|npm|ci\b|tooling|eslint|prettier/i],
  ["ui", /\bui\b|component|style|css|design|tailwind|shadcn|look/i],
  ["language", /language|typescript|javascript|python|rust|swift|kotlin|\bgo\b/i],
  ["framework", /framework|pages|app router|next|react|django|flutter|expo/i],
];

// Category icons: simple 24×24 line drawings, stroked with currentColor.
const CATEGORY_PATHS = {
  database: '<ellipse cx="12" cy="5.5" rx="7" ry="2.8"/><path d="M5 5.5v13c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8v-13"/><path d="M5 12c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8"/>',
  hosting: '<path d="M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18Z"/>',
  email: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
  payments: '<rect x="2.5" y="5.5" width="19" height="13" rx="2"/><path d="M2.5 10h19M6.5 15h4"/>',
  "sign-in": '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  storage: '<path d="M4 7.5 6 4h12l2 3.5v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5Z"/><path d="M4 7.5h16M10 11.5h4"/>',
  analytics: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  language: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14"/>',
  framework: '<rect x="3" y="3.5" width="18" height="17" rx="2"/><path d="M3 8.5h18M7.5 12.5h9M7.5 16h5"/>',
  ui: '<rect x="3" y="3.5" width="8" height="8" rx="1.5"/><rect x="13" y="3.5" width="8" height="5" rx="1.5"/><rect x="13" y="10.5" width="8" height="10" rx="1.5"/><rect x="3" y="13.5" width="8" height="7" rx="1.5"/>',
  testing: '<path d="M9 3.5h6M10 3.5v6L4.5 19a1 1 0 0 0 .9 1.5h13.2a1 1 0 0 0 .9-1.5L14 9.5v-6"/><path d="M7.5 14.5h9"/>',
  tooling: '<path d="M14.5 6.5a4 4 0 0 0-5.2 5.2L3.5 17.5l3 3 5.8-5.8a4 4 0 0 0 5.2-5.2l-2.5 2.5-2.5-.5-.5-2.5Z"/>',
  ai: '<path d="M12 3.5 13.8 9l5.7 1.5-5.7 1.5L12 17.5 10.2 12 4.5 10.5 10.2 9Z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8Z"/>',
  generic: '<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9Z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
};

export function categoryFor(...texts) {
  const text = texts.join(" ");
  return CATEGORIES.find(([, pattern]) => pattern.test(text))?.[0] ?? "generic";
}

/** Brand slugs for a piece's name (up to three, in the order they appear): "pnpm, ESLint, Prettier" → three icons. */
export function brandSlugs(name) {
  const found = [];
  for (const [pattern, slug] of BRANDS) {
    const match = name.match(pattern);
    if (!match || !slug || found.some((entry) => entry.slug === slug)) continue;
    // A more specific name already claimed this spot ("React Native" over "React").
    if (found.some((entry) => match.index >= entry.index && match.index < entry.end)) continue;
    found.push({ slug, index: match.index, end: match.index + match[0].length });
  }
  return found.sort((a, b) => a.index - b.index).slice(0, 3).map((entry) => entry.slug);
}

export function categorySvg(category, label = "") {
  const paths = CATEGORY_PATHS[category] ?? CATEGORY_PATHS.generic;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${label || category}"><title>${label || category}</title>${paths}</svg>`;
}

const svgCache = new Map();

/**
 * A brand icon as inline SVG markup, rebuilt from the path data only (no scripts or attributes from the file),
 * filled with currentColor. Resolves to null when the icon can't be loaded.
 */
export function loadBrandSvg(slug) {
  if (!svgCache.has(slug)) {
    const request = fetch(`${ICON_BASE}/${slug}.svg`)
      .then((response) => (response.ok ? response.text() : null))
      .then((text) => {
        if (!text) return null;
        const svg = new DOMParser().parseFromString(text, "image/svg+xml").querySelector("svg");
        const title = svg?.querySelector("title")?.textContent ?? slug;
        const paths = [...(svg?.querySelectorAll("path") ?? [])].map((path) => path.getAttribute("d")).filter(Boolean);
        if (!paths.length) return null;
        const escape = (value) => value.replace(/[<>&"]/g, "");
        return `<svg viewBox="0 0 24 24" fill="currentColor" role="img" aria-label="${escape(title)}"><title>${escape(title)}</title>${paths.map((d) => `<path d="${escape(d)}"/>`).join("")}</svg>`;
      })
      .catch(() => null);
    svgCache.set(slug, request);
  }
  return svgCache.get(slug);
}

/**
 * Fills an element with the icons for a technology: brand icons when they load, otherwise one category icon.
 * The category icon is shown at once, so nothing is ever blank while the CDN answers.
 */
export async function fillTechIcon(element, name, context = "") {
  const category = categoryFor(name, context);
  element.innerHTML = categorySvg(category);
  element.dataset.category = category;
  const slugs = brandSlugs(name);
  if (!slugs.length) return;
  const icons = (await Promise.all(slugs.map(loadBrandSvg))).filter(Boolean);
  if (!icons.length) return;
  element.innerHTML = icons.join("");
  element.dataset.count = String(icons.length);
  element.dataset.category = "brand";
}
