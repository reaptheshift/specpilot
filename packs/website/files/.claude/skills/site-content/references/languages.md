# Languages

## Addresses

```text
/about            the default language, no prefix
/sr/o-nama        every other language: its code, then its own translated address
```

- Translate the path too: `/sr/kontakt`, not `/sr/contact`. Lowercase, no accents (`c` for č), words joined by `-`.
- **Never change language by guessing** from the visitor's location or browser. Offer it ("Ovaj sajt postoji i na srpskom"), and remember a choice they made.
- The root address always answers with the default language, never with a redirect: that's what search engines and share previews read.

## One route table: `src/i18n/routes.ts`

```ts
export const LANGUAGES = { en: { tag: 'en', name: 'English' }, sr: { tag: 'sr-Latn', name: 'Srpski' } } as const;
export type Language = keyof typeof LANGUAGES;
export const DEFAULT_LANGUAGE: Language = 'en';

/** Every page, in every language it exists in. A missing language means the page has no address there. */
export const ROUTES = {
  home: { en: '/', sr: '/sr' },
  about: { en: '/about', sr: '/sr/o-nama' },
  contact: { en: '/contact', sr: '/sr/kontakt' },
} satisfies Record<string, Partial<Record<Language, string>>>;
```

Everything reads it: the menu, buttons, the language switch, `hreflang`, the sitemap, the tests. An address typed into a component is a bug. Collections add their entries' addresses through one helper that uses `translationKey`.

`tag` is what goes in `<html lang>` and `hreflang`. Serbian in Latin script is `sr-Latn`, in Cyrillic `sr-Cyrl`.

## Every page

- `<html lang>`, a canonical to itself, and `hreflang` for each language it exists in, itself included, plus `x-default` for the default one. Each version lists all the others.
- **The switch goes to the same page** in the other language. Where there's no translation, it goes to that language's home, and says so.
- Language names in their own language, no flags: a flag is a country.
- **Everything is translated:** title, description, share image and its text, `alt`, `aria-label`, structured data (`inLanguage`), form errors, emails, the thank-you page, the 404, the cookie banner, legal pages, file names of downloads.
- Dates, numbers, prices through `Intl` with the page's `tag`. Plurals through `Intl.PluralRules`: Serbian has three forms.
- The menu and buttons are checked in the longest language: German and Serbian run about a third longer than English.

## Adding a page

In one change: the route in every language, the copy in every language, the page file, its link where it belongs. The tests walk the table, so a page that exists in the table and not on the site fails.
