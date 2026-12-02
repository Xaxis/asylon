import { ipPrefix } from "../../site/server/auth/people.ts";

/**
 * The drives sign in fixed test addresses (test-admin, test-steward) on every run, and each address
 * may ask for 10 codes a day, so a busy day of runs locks them out part way. A drive clears their
 * code and guess limits before it starts, as the admin panel's "Clear sign-in limits" does. Only
 * test-*@example.com: it refuses any other address rather than touch a real member's limits.
 *
 * Every drive and every agent's dev server on this machine also signs in from loopback, so they
 * share one network's budget (20 codes an hour, site/server/auth/flow.ts) however many fresh test
 * addresses they use; a busy hour of runs spent it on 2026-12-02. That budget is cleared too. No
 * real visitor reaches the site from loopback: behind Vercel the address is the visitor's own.
 */
export async function clearTestLimits(
  db: { query: (text: string, values: unknown[]) => Promise<unknown> },
  emails: string[],
): Promise<void> {
  for (const email of emails) {
    if (!/^test-[a-z0-9.-]+@example\.com$/.test(email))
      throw new Error(`${email} is not a test address`);
    await db.query(
      `delete from asylon.rate_limits
        where (bucket like 'code-%' or bucket like 'guess-%')
          and (substr(bucket, strpos(bucket, ':') + 1) = $1
               or starts_with(substr(bucket, strpos(bucket, ':') + 1), $1 || ' '))`,
      [email],
    );
  }
  const loopback = [ipPrefix("::1"), ipPrefix("127.0.0.1"), "local"];
  await db.query("delete from asylon.rate_limits where bucket = any($1)", [
    loopback.flatMap((ip) => [`code-ip-h:${ip}`, `guess-ip-h:${ip}`]),
  ]);
}
