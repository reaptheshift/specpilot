# Pictures and other assets

## Where they come from, in this order

1. **Theirs:** photos of the real people, place and product. A decent phone photo of the real workshop beats any generated one. Ask for originals, not files from a chat app.
2. **Made for the site:** drawn in SVG or CSS by you. Icons, patterns, simple illustrations and diagrams need no model.
3. **Generated**, for what can't be photographed.
4. **Stock**, last, with a license that is written down.

**Never generate** people presented as the team or clients, "their" premises, their products or results, or anyone's face or logo.

## Which model

Ask once, in round 1: **"Do you have a tool for generating images or video?"** ChatGPT, Higgsfield, Midjourney, another one, none. ★ the one they already pay for. When it's connected to this session (an MCP server), use it directly and say what a batch costs before running it. When it isn't, write the prompts for them: one per picture, with the size, and where to put the file. None: do without, or recommend one and let them decide.

- **One style for all of them.** Write it once (light, palette, lens or line, background) in `docs/design/README.md` and put it in every prompt.
- Generate two or three versions, look at each one closely (hands, text, edges, the light), show the owner the best.
- Keep the prompt, tool and date next to the file's entry in `docs/design/README.md`.

## Files

| Kind | Rule |
|---|---|
| Photos | Originals in `src/assets/images/`, at least 2,000 px on the long side, named by what they show. The framework makes AVIF, WebP and every size |
| Icons | SVG, one family, one stroke width, `currentColor`, cleaned with SVGO |
| Logo | SVG, with a version for dark backgrounds |
| Fonts | WOFF2, only the weights and letters in use, with the license noted |
| Short loops | MP4 (H.264) and WebM without sound, under about 2 MB, with a poster |
| Video | A streaming service (`site-components` skill, `sections.md`) |

Content managed in the admin goes through the same sizes and formats there (`site-admin` skill).

Favicons and share images: `site-seo` skill.
