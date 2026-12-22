# A form, end to end (Astro on Cloudflare)

Tested with Astro 7.5 and a local D1, 2026-12-22. The page stays static; only `/api/contact` runs on the server.

```sql file=migrations/0001_submissions.sql
CREATE TABLE submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  form TEXT NOT NULL,
  lang TEXT NOT NULL,
  email TEXT NOT NULL,
  answers TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'answered', 'spam')),
  emailed_at TEXT
);

CREATE INDEX submissions_by_status ON submissions (status, created_at);
```

```ts file=src/server/submissions.ts
import { env } from 'cloudflare:workers';

export interface NewSubmission {
  form: string;
  lang: string;
  email: string;
  answers: Record<string, string>;
  status: 'new' | 'spam';
}

/** Stores what a visitor sent, whichever form it came from. `emailed_at` stays empty until the notice went out, so missed ones can be found. */
export async function saveSubmission(row: NewSubmission): Promise<number> {
  const saved = await env.DB.prepare('INSERT INTO submissions (form, lang, email, answers, status) VALUES (?, ?, ?, ?, ?) RETURNING id')
    .bind(row.form, row.lang, row.email, JSON.stringify(row.answers), row.status)
    .first<{ id: number }>();
  if (!saved) throw new Error('The submission was not stored.');
  return saved.id;
}

export async function markEmailed(id: number): Promise<void> {
  await env.DB.prepare('UPDATE submissions SET emailed_at = CURRENT_TIMESTAMP WHERE id = ?').bind(id).run();
}
```

```ts file=src/server/email.ts
import { env } from 'cloudflare:workers';

export interface Email {
  subject: string;
  text: string;
  replyTo: string;
}

/** Sends a notice to the site's owner. Returns false when no key is set (local development): nothing went out. */
export async function sendEmail(email: Email): Promise<boolean> {
  if (!env.POSTMARK_SERVER_TOKEN) {
    console.info('[email] no key set: a notice would have been sent');
    return false;
  }
  const response = await fetch('https://api.postmarkapp.com/email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Postmark-Server-Token': env.POSTMARK_SERVER_TOKEN },
    body: JSON.stringify({
      From: env.EMAIL_FROM,
      To: env.EMAIL_TO,
      ReplyTo: email.replyTo,
      Subject: email.subject,
      TextBody: email.text,
      MessageStream: 'outbound',
    }),
  });
  if (!response.ok) throw new Error(`The email provider answered ${response.status}.`);
  return true;
}
```

```ts file=src/features/contact/receive-contact.ts
import { z } from 'astro/zod';
import { sendEmail } from '@/server/email';
import { markEmailed, saveSubmission } from '@/server/submissions';

const FASTEST_HUMAN_MS = 3000;

const contactSchema = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.email().max(320),
  message: z.string().trim().min(1).max(5000),
  lang: z.string().max(10),
  // Bots fill this hidden field in; people never see it.
  website: z.string().default(''),
  // Set by the script. Missing when scripts are off, which isn't suspicious.
  startedAt: z.coerce.number().optional(),
});

export type ContactResult = 'sent' | 'invalid' | 'failed';

/** Saves first, then emails. The visitor sees an error only when both fail: then nobody would ever read the message. */
export async function receiveContact(form: FormData): Promise<ContactResult> {
  const parsed = contactSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return 'invalid';
  const { name, email, message, lang, website, startedAt } = parsed.data;
  const spam = website !== '' || (startedAt !== undefined && Date.now() - startedAt < FASTEST_HUMAN_MS);

  const id = await saveSubmission({ form: 'contact', lang, email, answers: { name, message }, status: spam ? 'spam' : 'new' }).catch((error: unknown) => {
    console.error('[contact] saving failed', error);
    return null;
  });
  if (spam) return 'sent';

  try {
    const emailed = await sendEmail({ subject: `New message from ${name}`, text: `${message}\n\n${name}\n${email}`, replyTo: email });
    if (emailed && id !== null) await markEmailed(id);
    return emailed || id !== null ? 'sent' : 'failed';
  } catch (error) {
    console.error('[contact] the notice failed', error);
    return id === null ? 'failed' : 'sent';
  }
}
```

```ts file=src/pages/api/contact.ts
import type { APIRoute } from 'astro';
import { receiveContact } from '@/features/contact/receive-contact';

export const prerender = false;

const STATUS = { sent: 200, invalid: 422, failed: 500 } as const;

export const POST: APIRoute = async ({ request, redirect }) => {
  const result = await receiveContact(await request.formData());
  if (request.headers.get('accept')?.includes('application/json')) return Response.json({ result }, { status: STATUS[result] });
  // Scripts are off: the visitor gets a page. With several languages, take both addresses from the route table.
  return redirect(result === 'sent' ? '/thanks' : '/message-not-sent', 303);
};
```

```astro file=src/features/contact/ContactForm.astro
---
interface Props {
  lang: string;
  text: {
    name: string;
    email: string;
    message: string;
    send: string;
    sending: string;
    sent: string;
    failed: string;
    privacy: string;
    privacyHref: string;
  };
}

const { lang, text } = Astro.props;
const field = 'mt-2 w-full rounded-control border border-line bg-page px-4 py-3 text-body';
---

<div data-contact>
  <form method="post" action="/api/contact" class="grid gap-6" data-contact-form data-sending={text.sending}>
    <input type="hidden" name="lang" value={lang} />
    <div class="sr-only" aria-hidden="true">
      <label for="contact-website">Website</label>
      <input id="contact-website" name="website" tabindex="-1" autocomplete="off" class="sr-only" />
    </div>
    <div>
      <label for="contact-name">{text.name}</label>
      <input id="contact-name" name="name" required maxlength="200" autocomplete="name" class={field} />
    </div>
    <div>
      <label for="contact-email">{text.email}</label>
      <input id="contact-email" name="email" type="email" required maxlength="320" autocomplete="email" class={field} />
    </div>
    <div>
      <label for="contact-message">{text.message}</label>
      <textarea id="contact-message" name="message" required maxlength="5000" rows="5" class={field}></textarea>
    </div>
    <p class="text-small text-ink-soft">
      <a class="inline-flex min-h-11 items-center underline" href={text.privacyHref}>
        {text.privacy}
      </a>
    </p>
    <p class="text-error" role="alert" data-contact-error hidden>
      {text.failed}
    </p>
    <button
      type="submit"
      class="min-h-11 justify-self-start rounded-control bg-accent px-6 text-on-accent hover:bg-accent-strong disabled:opacity-60"
      data-contact-send
    >
      {text.send}
    </button>
  </form>
  <p class="text-lead" tabindex="-1" role="status" data-contact-sent hidden>
    {text.sent}
  </p>
</div>

<script>
  import './contact-form.ts';
</script>
```

```ts file=src/features/contact/contact-form.ts
// Sends the form without leaving the page. If this never runs, the form still posts to the same address.
for (const root of document.querySelectorAll<HTMLElement>('[data-contact]')) {
  const form = root.querySelector<HTMLFormElement>('[data-contact-form]');
  const send = root.querySelector<HTMLButtonElement>('[data-contact-send]');
  const failed = root.querySelector<HTMLElement>('[data-contact-error]');
  const sent = root.querySelector<HTMLElement>('[data-contact-sent]');
  if (!form || !send || !failed || !sent) continue;

  const startedAt = Date.now();
  const label = send.textContent;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    send.style.setProperty('min-width', `${send.offsetWidth}px`);
    send.disabled = true;
    send.textContent = form.dataset['sending'] ?? label;
    failed.hidden = true;

    const data = new FormData(form);
    data.set('startedAt', String(startedAt));
    const ok = await fetch(form.action, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
      .then((response) => response.ok)
      .catch(() => false);

    if (ok) {
      form.hidden = true;
      sent.hidden = false;
      sent.focus();
      // The one place to report the event: track('generate_lead', { form: 'contact' }) (site-services skill).
      return;
    }
    failed.hidden = false;
    send.disabled = false;
    send.textContent = label;
  });
}
```

`text.failed` gives another way to reach the owner: "Your message didn't go through. Write to us at hello@example.com." `/thanks` and `/message-not-sent` are small static pages in every language, `noindex`.

## Next.js

The same parts: `receiveContact` in `src/features/contact/`, called from a Route Handler at the same address, so the form works with scripts off the same way. A Server Action is fine too when the form isn't on a cached page.

## Test

On a local build with a local database, never against production:

1. Sent with scripts on: the thank-you line, one row, `status` new.
2. Sent with scripts off: the thanks page, one row, nothing in the address bar.
3. The hidden field filled in, or sent in under three seconds: the same answer, one row, `status` spam, no email.
4. The email provider failing: thank-you line, one row, `emailed_at` empty.
5. The database failing and the email working: thank-you line. Both failing: the error, and everything typed still there.
6. Empty and wrong fields; 5,000 characters; quotes, emoji and `<script>` in the message, stored as typed and shown as text.
