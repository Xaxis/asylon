"use server";

import { revalidatePath } from "next/cache";
import { type ActionState, done, failed } from "@/lib/action";
import { audit } from "@/server/audit";
import { requireAdmin } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { CALENDARS, sealBatch, stampBatch, stampLedger, upgradeBatches } from "@/server/ledger";

const n = (x: number, one: string, many = `${one}s`) => `${x} ${x === 1 ? one : many}`;

/** What the daily cron does first: seal every open entry into a batch and stamp its root. */
export async function sealNow(_prev: ActionState): Promise<ActionState> {
  const admin = await requireAdmin();
  const batch = await sealBatch();
  if (!batch) {
    await audit({ actor: admin.actor, action: "admin.ledger_sealed", detail: { batch: null } });
    return done("Nothing was waiting, so no batch was sealed.");
  }
  const stamped = await stampBatch(batch.id, batch.root);
  await audit({
    actor: admin.actor,
    action: "admin.ledger_sealed",
    detail: { batch: batch.id, leafCount: batch.leafCount, calendars: stamped.calendars },
  });
  revalidatePath("/members/admin");
  const sent = `${stamped.calendars.length} of ${CALENDARS.length} calendars`;
  return stamped.calendars.length
    ? done(
        `Sealed batch ${batch.id} of ${n(batch.leafCount, "entry", "entries")}; ${sent} took its root.`,
      )
    : failed(
        `Sealed batch ${batch.id} of ${n(batch.leafCount, "entry", "entries")}, but no calendar answered. Stamp again later.`,
      );
}

/**
 * Stamps any recent batch that has no proof yet (every calendar was down when it was sealed), then
 * asks the calendars for the finished proofs of the rest, and does the same for the batches' OC
 * Stamps, as the daily cron does.
 */
export async function stampNow(_prev: ActionState): Promise<ActionState> {
  const admin = await requireAdmin();
  const bare = await pg()<{ id: string; root: string }[]>`
    select id, root from asylon.ledger_batches
     where not ots ? 'proof' and created_at > now() - interval '30 days' order by created_at`;
  const stamped: string[] = [];
  for (const b of bare) {
    if ((await stampBatch(b.id, b.root)).calendars.length) stamped.push(b.id);
  }
  const results = await upgradeBatches();
  const upgraded = results.filter((r) => r.upgraded).map((r) => r.id);
  const anchored = results.filter((r) => r.anchored !== null);
  const signed = await stampLedger();
  const confirmed = signed.upgraded.filter((u) => u.confirmed !== null);
  await audit({
    actor: admin.actor,
    action: "admin.ledger_stamped",
    detail: {
      stamped,
      unstamped: bare.length - stamped.length,
      asked: results.length,
      upgraded,
      anchored: anchored.map((a) => ({ batch: a.id, height: a.anchored })),
      ledger_stamps: signed,
    },
  });
  revalidatePath("/members/admin");
  const parts = [
    bare.length
      ? `Stamped ${stamped.length} of ${n(bare.length, "batch", "batches")} that had no proof.`
      : "",
    results.length
      ? `Asked about ${n(results.length, "pending proof")}: ${upgraded.length} upgraded, ${anchored.length} now anchored${anchored.length ? ` (block ${anchored.map((a) => a.anchored).join(", ")})` : ""}.`
      : "No proofs were pending.",
    signed.signed.length
      ? `Signed ${n(signed.signed.length, "batch", "batches")} with the ledger key.`
      : "",
    signed.upgraded.length
      ? `Asked about ${n(signed.upgraded.length, "pending signed stamp")}: ${confirmed.length} now confirmed.`
      : "",
    signed.off ? `Nothing was signed: ${signed.off}.` : "",
  ];
  return done(parts.filter(Boolean).join(" "));
}
