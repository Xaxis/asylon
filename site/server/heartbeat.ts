// Tells Overlook, the owner's monitor, that the daily job ran, so it notices when the job stops.
// The ping is a bare request to a URL Overlook made: it carries no member data and no counts. The
// URL is a capability, so it is never logged.
//
// Plain Node runs this file too (its test), so it has no "server-only" and no path aliases.

/**
 * The heartbeat URL, on the production deployment only. A dev server, which reads the same .env,
 * or a preview that runs the job must never report the production job alive.
 */
export function heartbeatUrl(env: Record<string, string | undefined>): string | undefined {
  if (env.VERCEL_ENV !== "production") return undefined;
  return env.OVERLOOK_HEARTBEAT_URL?.trim() || undefined;
}

/**
 * Pings the heartbeat once. It never throws and gives up after `timeoutMs`, so a slow or broken
 * monitor can neither fail nor hold up the job. A failure is logged by its kind alone, because an
 * error's message can quote the URL.
 */
export async function beat(
  url: string | undefined,
  {
    fetch: send = fetch,
    timeoutMs = 5000,
    log = console.warn,
  }: { fetch?: typeof fetch; timeoutMs?: number; log?: (message: string) => void } = {},
): Promise<"sent" | "skipped" | "failed"> {
  if (!url) return "skipped";
  try {
    const res = await send(url, { method: "POST", signal: AbortSignal.timeout(timeoutMs) });
    if (res.ok) return "sent";
    log(`heartbeat ping answered ${res.status}`);
  } catch (e) {
    const err = e as { name?: unknown; cause?: { code?: unknown } };
    const code = typeof err.cause?.code === "string" ? ` (${err.cause.code})` : "";
    log(`heartbeat ping failed: ${typeof err.name === "string" ? err.name : "Error"}${code}`);
  }
  return "failed";
}
