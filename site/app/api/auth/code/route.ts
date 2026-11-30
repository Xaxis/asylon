import { requestCode } from "@/server/auth/flow";

/**
 * Every answer takes at least this long, so the response time says nothing about the address:
 * whether it is a member's, or whether its mail went out.
 */
const FLOOR_MS = 1200;

export async function POST(req: Request) {
  const started = Date.now();
  const res = await requestCode(req);
  const wait = FLOOR_MS - (Date.now() - started);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  return res;
}
