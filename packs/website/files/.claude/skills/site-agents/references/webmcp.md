# WebMCP

A page tells the visitor's browser agent what it can do here, as named tools with described inputs, instead of leaving it to guess from the pixels.

**Where it stands (checked 2026-12-22):** a proposed standard, in an origin trial in Chrome since version 149. The names still differ between Chrome's documentation (`document.modelContext`) and the draft (`window.toolManager`). So it's an extra: the site works fully without it, it's switched on only where the browser has it, and the current docs are read before building. <!-- verified: https://developer.chrome.com/docs/ai/webmcp, https://webmachinelearning.github.io/webmcp/, 2026-12-22 -->

## On a form: attributes only

No script, no risk. Other browsers ignore them:

```html
<form method="post" action="/api/contact" toolname="send_message" tooldescription="Send Example Studio a message. They answer by email within one working day.">
  <label for="email">Your email</label>
  <input id="email" name="email" type="email" required toolparamdescription="The person's own email address, where the answer goes" />
</form>
```

Never add `toolautosubmit`: **the person presses Send.**

## With a script: things that only read

For what isn't a form, such as searching the articles or listing free times:

```ts
const tools = (document as Document & { modelContext?: { registerTool(tool: object, options?: { signal?: AbortSignal }): void } }).modelContext;
tools?.registerTool({
  name: 'search_articles',
  description: 'Search the articles on this site. Returns titles, addresses and summaries.',
  inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Words to look for' } }, required: ['query'] },
  execute: async ({ query }: { query: string }) => findArticles(query),
});
```

## Rules

- Two to five tools, named after what a visitor wants: `send_message`, `book_call`, `search_articles`. Not one per button.
- A tool does exactly what the page can do, with the same validation on the server. It never has more rights than the visitor.
- Sending, booking and paying always end with the person confirming on the page.
- Descriptions are facts for the agent, in English. No instructions to it, no advertising.
- The origin trial needs a token per domain, from the owner's Google account, which expires: record it in `docs/plan/PREREQUISITES.md`. Without it the attributes do no harm.
