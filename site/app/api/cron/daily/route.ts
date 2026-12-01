import { timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { audit } from "@/server/audit";
import { sweep } from "@/server/auth/sessions";
import { env } from "@/server/env";
import { beat, heartbeatUrl } from "@/server/heartbeat";
import { sealBatch, stampBatch, upgradeBatches } from "@/server/ledger";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

function authorized(req: Request): boolean {
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${env().CRON_SECRET}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

/**
 * Once a day (vercel.json): finish yesterday's proofs, seal today's entries into a batch and stamp
 * its root, and sweep expired sign-in state. Each step runs even if another fails. Only when every
 * step worked does production ping Overlook's heartbeat, after the response, so a run that fails
 * or never happens shows there as a missed beat.
 */
export async function GET(req: Request) {
  if (!authorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const out: Record<string, unknown> = {};
  try {
    out.upgraded = await upgradeBatches();
  } catch (e) {
    out.upgrade_error = (e as Error).message;
  }
  try {
    const batch = await sealBatch();
    out.sealed = batch;
    if (batch) out.stamped = await stampBatch(batch.id, batch.root);
  } catch (e) {
    out.seal_error = (e as Error).message;
  }
  try {
    out.swept = await sweep();
  } catch (e) {
    out.sweep_error = (e as Error).message;
  }
  await audit({ actor: "cron", action: "cron.daily", detail: out });
  const failed = Object.keys(out).some((k) => k.endsWith("_error"));
  if (!failed) after(() => beat(heartbeatUrl(process.env)));
  return Response.json(out, { status: failed ? 500 : 200 });
}
