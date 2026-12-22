# Tracking and consent

## One container, production only

- **Google Tag Manager** loads everything else. The page has one script, and changing a tag needs no deploy. A site with only Analytics may load it directly.
- **It loads only in production** (`IS_PRODUCTION`). On staging and locally `track()` writes to the console, so tests see events and Analytics never does.
- Tests also **block** the analytics hosts, as a second lock.
- After the page is usable, never before: tags must not cost the performance budget.

## Consent

- **Consent defaults are set before the container.** In the EU, EEA, UK and Switzerland everything is denied until the visitor accepts. Elsewhere as local law says; ★ the same everywhere when most visitors come from Europe.
- **The banner:** small, at the bottom, in the page's language. **Accept** and **Decline** look the same and are one tap each. No wall, no scroll lock, no box already ticked.
- **Cookie settings** in the footer opens it again. The choice is kept for 6 months.
- Google tags read Consent Mode v2 (`ad_storage`, `ad_user_data`, `ad_personalization`, `analytics_storage`). Clarity, PostHog and the Meta Pixel load only after a yes.
- A site that tracks nothing needs no banner. That's a real option: Cloudflare's own analytics count visits without cookies.

## Events

One helper, `track(name, details)`, in `src/lib/track.ts`. Few events, each answering a question the owner asked:

| Event | When |
|---|---|
| `generate_lead` | A form was **accepted by the server**, not when the button was pressed |
| `book_appointment` | A booking was confirmed |
| `contact_click` | A phone number, email or map was pressed |
| `select_content` | The main action on a page, with which one |

**Never personal data:** no name, email, phone or message, not in an event, not in an address. The form's name and the language are enough.

## Which tool

| Tool | When | Setup |
|---|---|---|
| **Google Analytics 4** | Always | `google.md` |
| **Microsoft Clarity** | They'd like to watch how people use the page. Free | The owner creates the project; the id goes in the container. Masking stays strict |
| **PostHog** | A product next to the site, experiments, funnels | Agent, through its MCP server. EU hosting for European clients |
| **Meta Pixel** | They run ads on Facebook or Instagram now, not maybe later | The owner's Business Manager; the id goes in the container, and the domain is verified with a DNS record |

Write each one into the privacy policy, with what it collects.
