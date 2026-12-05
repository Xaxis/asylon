import { timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { audit } from "@/server/audit";
import { sweep } from "@/server/auth/sessions";
import { closeDueConsent } from "@/server/consent";
import { env } from "@/server/env";
import { beat, heartbeatUrl } from "@/server/heartbeat";
import { sealBatch, stampBatch, stampLedger, upgradeBatches } from "@/server/ledger";
import { sendNotices } from "@/server/notices";
import { sweepCodes } from "@/server/oauth";
import { dailyOc } from "@/server/oc/site";
import { closeDue } from "@/server/vote";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

function authorized(req: Request): boolean {
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${env().CRON_SECRET}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

/**
 * Once a day (vercel.json): finish yesterday's proofs, seal today's entries into a batch and stamp
 * its root, sign it as an OC Stamp with the ledger key (and upgrade earlier stamps), sweep expired sign-in state, and catch up on orangecheck (identities for members still
 * without one, deletions for erased members), count any round of the founding circle's vote
 * or proposal past its closing time, and email rolls their notices. Each step runs even if another fails. Only when every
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
    out.ledger_stamps = await stampLedger();
  } catch (e) {
    out.ledger_stamp_error = (e as Error).message;
  }
  try {
    out.swept = { ...(await sweep()), oauth_codes: await sweepCodes() };
  } catch (e) {
    out.sweep_error = (e as Error).message;
  }
  // orangecheck: identities for members still without one, and deletions still owed. Its own
  // refusals and outages are counted here, not errors: they are retried tomorrow, and the ledger's
  // heartbeat should not go quiet because orangecheck did.
  try {
    out.orangecheck = await dailyOc();
  } catch (e) {
    out.orangecheck_error = (e as Error).message;
  }
  // The founding circle's vote: count any round past its closing time (also done on the first
  // request to a page that shows it). A round that could not be counted fails the job, so the
  // missed heartbeat says so; the next request or run tries it again.
  const votes = await closeDue("cron");
  out.votes_closed = votes.closed;
  if (votes.failed.length) out.vote_error = `not counted: ${votes.failed.join(", ")}`;
  // Decisions by consent: count any proposal past its closing time, the same way.
  const decisions = await closeDueConsent("cron");
  out.decisions_closed = decisions.closed;
  if (decisions.failed.length) out.decision_error = `not counted: ${decisions.failed.join(", ")}`;
  // Tell rolls of rounds open since the last run, and remind whoever has not answered near a close.
  // A mail that fails is counted and tried again next run; only a database error fails the job.
  try {
    out.notices = await sendNotices();
  } catch (e) {
    out.notice_error = (e as Error).message;
  }
  await audit({ actor: "cron", action: "cron.daily", detail: out });
  const failed = Object.keys(out).some((k) => k.endsWith("_error"));
  if (!failed) after(() => beat(heartbeatUrl(process.env)));
  return Response.json(out, { status: failed ? 500 : 200 });
}
