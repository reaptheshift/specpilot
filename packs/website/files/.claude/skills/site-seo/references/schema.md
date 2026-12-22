# Structured data

JSON-LD, built in `src/seo/schema.ts` from **the same data the page shows**. If a visitor can't see it on the page, it isn't in the markup: a rating nobody can read is a penalty, not a trick.

## One connected graph

Each page has one `<script type="application/ld+json">` with one `@graph`. Things that are the same thing have the same `@id` on every page:

```json
{
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": "https://www.example.com/#organization", "name": "…", "url": "…", "logo": "…", "sameAs": ["…"] },
    { "@type": "WebSite", "@id": "https://www.example.com/#website", "url": "…", "publisher": { "@id": "https://www.example.com/#organization" } },
    { "@type": "WebPage", "@id": "https://www.example.com/about#webpage", "url": "…", "name": "…", "inLanguage": "en", "isPartOf": { "@id": "https://www.example.com/#website" } }
  ]
}
```

| Page | Add |
|---|---|
| Every page | `WebPage`, `BreadcrumbList` below the home page |
| A company, a studio | `Organization`; a place with visitors: the closest `LocalBusiness` type, with address, `geo`, `openingHoursSpecification`, `telephone` |
| A person's site | `Person` in place of `Organization`, `ProfilePage` on About |
| Service, product | `Service`; `Product` with `Offer` when there's a price |
| Article, case study | `BlogPosting` or `Article`: `headline`, `image`, `datePublished`, `dateModified`, `author` as a `Person` with a page |
| Questions | `FAQPage`, from the same items as the accordion. Google rarely shows it as a rich result; it still says plainly what is asked and answered |
| Video | `VideoObject` with a thumbnail and duration |
| Event, course, job | Their own types, with real dates |

- **`sameAs`** holds the social and directory profiles the owner gave: it's how machines tell this company from others with the name. `alternateName` for spellings and short names.
- Every language has its own text and `inLanguage`. The `@id`s of the company and site stay the same across languages.
- Reviews and ratings only when they're real, on the page, and about the thing itself. Never a business's own reviews of itself.
- Escape `<` as `\u003c` when writing JSON into the page.

## Verify

1. **In the build:** a unit test per page type checks required fields, that every `@id` reference points at something in the graph, and that no value is empty.
2. **Online, on staging's HTML:** paste the page's code into the [Schema.org validator](https://validator.schema.org/) and [Google's Rich Results Test](https://search.google.com/test/rich-results), one page per type. Neither documents an API, so use the browser. Paste code while staging is locked; test the address after launch. Zero errors, and read each warning.
3. **After launch:** Search Console's enhancement reports.
