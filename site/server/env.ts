/**
 * Server settings, parsed once. Anything missing fails loudly on first use with the variable's
 * name, never later as an undefined deep inside a request.
 */
import { z } from "zod";

const split = (s: string): string[] =>
  s
    .split(",")
    .map((e) => e.trim())
    .filter(Boolean);

const schema = z.object({
  /** The origin the site is served on: https://asylon.space. Sign-in posts must come from it. */
  PUBLIC_ORIGIN: z.url(),
  /** Stewards: members who may move others along the pathway, publish documents and notices. */
  OWNER_EMAILS: z
    .string()
    .transform((s) => split(s).map((e) => e.toLowerCase()))
    .pipe(z.array(z.email()).min(1)),
  /**
   * The founder's address, and the only one that may open the admin panel (/members/admin). Above
   * the stewards and separate from them: stewards are elected and change (charter, section 5).
   * Exactly one address; unset means no one is admin.
   */
  ADMIN_EMAIL: z
    .string()
    .optional()
    .transform((s) => (s?.trim() ? s.trim().toLowerCase() : undefined))
    .pipe(z.email().optional()),
  CODE_SECRET: z.string().min(32),
  CRON_SECRET: z.string().min(16),
  DATABASE_URL: z.string().startsWith("postgres"),
  /**
   * A Resend key that can only send, and only from asylon.space. Optional so the public site runs
   * without it; sign-in answers "mail is not set up" until it exists. There is no fallback sender.
   */
  RESEND_API_KEY: z
    .string()
    .optional()
    .transform((s) => (s?.trim() ? s.trim() : undefined))
    .pipe(z.string().startsWith("re_").optional()),
  MAIL_FROM: z.string().min(3).default("Asylon <signin@asylon.space>"),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const names = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`asylon is missing or has invalid settings: ${names}`);
  }
  cached = parsed.data;
  return cached;
}
