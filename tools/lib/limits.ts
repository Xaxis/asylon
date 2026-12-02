/**
 * The drives sign in fixed test addresses (test-admin, test-steward) on every run, and each address
 * may ask for 10 codes a day, so a busy day of runs locks them out part way. A drive clears their
 * code and guess limits before it starts, as the admin panel's "Clear sign-in limits" does. Only
 * test-*@example.com: it refuses any other address rather than touch a real member's limits.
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
}
