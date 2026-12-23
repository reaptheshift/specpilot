# Favicons

Ask in round 1: **"Do you have a favicon or a square version of your logo?"** If not, make one and show it.

## Making it

- The logo's symbol, or its first letter in the display font. Never the whole wordmark: at 16 px it's a smudge.
- One shape, one or two colors, fills its square. Look at it at 16 px, on a light and a dark tab bar, next to other tabs.
- Show the owner two or three options at real size.

## The set

| File | Size | For |
|---|---|---|
| `favicon.svg` | vector | Modern browsers. Can change its color in dark mode with a media query inside |
| `favicon.ico` | 32 (and 16) | Old browsers, and tools that ask for `/favicon.ico` |
| `apple-touch-icon.png` | 180 | iPhone home screen: no transparency, about 20 px of air around the symbol |
| `icon-192.png`, `icon-512.png` | 192, 512 | Android |
| `icon-maskable-512.png` | 512 | Android's shapes: the symbol inside the middle 80% |
| `site.webmanifest` | — | Name, icons, colors |

```html
<link rel="icon" href="/favicon.ico" sizes="32x32" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="manifest" href="/site.webmanifest" />
<meta name="theme-color" content="…the page color…" />
```

One script makes all of them from the SVG with sharp, kept in `scripts/`, so a new logo is one command. A test checks that each file exists and has its size. Google shows the favicon in search results: it must be crawlable, square, and better larger than 48 px, which the SVG covers.
