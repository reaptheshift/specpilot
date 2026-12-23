# Content from a CMS

The site doesn't know which CMS it has. **One file per collection** (`src/server/content/posts.ts`, or a content collection loader in Astro) asks the CMS, checks every entry against the same Zod schema the files would have, and returns the project's own type. Changing the CMS changes that file and nothing else.

## Which one

| Who edits | ★ | Why |
|---|---|---|
| The owner, an agent, a developer | **Files in the repo** | Free, versioned, an agent writes a post in seconds, staging shows it |
| A client with the admin dashboard | **Payload, inside the admin** (`site-admin` skill) | One login, their own data, no per-seat price |
| A client who only edits text and pictures, no messages or comments to manage | **Sanity** | Hosted, a comfortable editor, a free plan with 20 seats and 10,000 documents, whose content is public <!-- verified: https://www.sanity.io/pricing, 2026-12-22 --> |
| A client who already uses one (WordPress, Contentful, Storyblok, Notion) | That one | They know it. Read its API the same way |

Settings with one value (phone, address, opening hours, social links) belong in the CMS too: that's what clients change most.

## How a change gets published

1. The editor saves a **draft**: staging shows drafts.
2. They look at it on staging, or in the CMS's live preview.
3. They press **Publish**: the CMS calls a webhook that starts the production build. Minutes later it's live. Say so in the editor's guide, or they'll press it five times.

The webhook has a secret, and starts nothing but a build. When the CMS can't be reached, the build fails and the live site stays as it is.

## Pictures

Uploaded once, in the original. The page asks for AVIF and WebP in the sizes it needs, through the framework's image component or the CMS's image service. `alt` is a required field in the CMS, per language.

## Hand it over

One page for the editor, in their language, with pictures: how to log in, change a text, add a picture (what size, what `alt` means), write a post, preview, publish, undo.
