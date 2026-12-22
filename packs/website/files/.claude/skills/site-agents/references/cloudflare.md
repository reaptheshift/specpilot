# Agents on Cloudflare

Only for sites whose domain is on Cloudflare. Production only.

## Search for Agents

Cloudflare indexes the site and answers agents at `/.well-known/search?q=…`, and adds `agent:*` meta tags that tell them about it. In beta, on every plan. <!-- verified: https://developers.cloudflare.com/ai-search/how-to/search-for-agents/, 2026-12-22 -->

With an API token that may edit the zone's settings and AI Search:

1. `PATCH /zones/<zone>/settings/search_for_agents` with `{"value": "on"}`.
2. `POST /accounts/<account>/ai-search/namespaces/default/instances`:

```json
{
  "id": "search-for-agents-<zone id>",
  "type": "web-crawler",
  "source": "<domain>",
  "source_params": { "web_crawler": { "parse_type": "discover" } },
  "sync_interval": 86400,
  "search_for_agents": { "zone_id": "<zone id>", "zone_name": "<domain>", "hostname": "www.<domain>" }
}
```

3. Until the first crawl is done it answers 503 with `Retry-After`. Then prove it: ask for something only one page says, and see that page come back.

The free plan crawls 500 pages a day and includes 1,000 text and 1,000 meaning-based searches a month. Read the page above again before setting it up: a beta changes.

## Markdown at the page's own address

Cloudflare can convert pages by itself (**Markdown for Agents**), but only on paid plans <!-- verified: https://developers.cloudflare.com/fundamentals/reference/markdown-for-agents/, 2026-12-22 -->. We build the Markdown files anyway, so a **URL rewrite rule** is enough: when the `Accept` header contains `text/markdown` and the path has no file extension, add `.md` (and `/` becomes `/index.md`).

Prove it from outside, for a page, the home page and a page in another language:

```sh
curl -sI -H 'Accept: text/markdown' https://www.example.com/about   # content-type: text/markdown
curl -sI https://www.example.com/about                               # content-type: text/html
```

## Don't get in the way

- **Bot settings:** "Block AI bots" off, and the managed `robots.txt` off, unless the owner wants AI kept out. Both can be on by default for a new domain.
- A firewall rule or a challenge on the whole site stops agents too. Protect the form's address, not the pages.
