import { z } from "zod";

// Public settings, readable in the browser. Next.js inlines NEXT_PUBLIC_* values only
// when each one is named in full, so list them one by one below.
const publicSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY: z.string().min(1),
});

export type PublicEnv = z.infer<typeof publicSchema>;

let cached: PublicEnv | undefined;

/**
 * The public environment, validated on first use. Fails with the exact names that are
 * missing or invalid. Server-only secrets go in their own module with `import "server-only"`.
 */
export function getPublicEnv(): PublicEnv {
  if (cached) return cached;
  const result = publicSchema.safeParse({
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY,
  });
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((i) => i.path.join(".")))];
    throw new Error(
      `Missing or invalid environment variables: ${names.join(", ")}. ` +
        "Copy .env.example to .env.local and fill them in " +
        "(local Supabase values: run `pnpm dlx supabase start`).",
    );
  }
  cached = result.data;
  return cached;
}
