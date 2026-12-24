"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type ActionState, done, failed, firstIssue } from "@/lib/action";
import {
  isPledgeNonce,
  oneLine,
  PLEDGE_KINDS,
  type PledgeWhat,
  pledgeStatement,
  roundAmount,
} from "@/lib/pledges";
import { audit } from "@/server/audit";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { env } from "@/server/env";
import { checkKeySignature, keyFromForm, NOT_YOUR_KEY, signedFields } from "@/server/key-sign";
import { appendEntry } from "@/server/ledger";
import { newId } from "@/server/members";
import { keyHolder, notCountedMessage } from "@/server/oc/key-holder";

const Pledge = z.object({
  what: z.enum(Object.keys(PLEDGE_KINDS) as [PledgeWhat, ...PledgeWhat[]], {
    message: "Choose what you are pledging.",
  }),
  amount: z.coerce
    .number({ message: "Enter an amount." })
    .positive("The amount must be more than zero.")
    .max(1e9, "That amount is too large."),
  condition: z
    .string()
    .trim()
    .max(1000, "Keep the condition under 1,000 characters.")
    .transform(oneLine),
});

/**
 * Records a pledge, and its entry on the ledger, in one transaction. A member who chose one of their
 * keys also sends its signature and the nonce the signed text carries: the text is built again here
 * from what is about to be written, and nothing is written unless the key is theirs and the
 * signature is by it over exactly that text.
 */
export async function addPledge(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const parsed = Pledge.safeParse({
    what: form.get("what"),
    amount: form.get("amount"),
    condition: form.get("condition") ?? "",
  });
  if (!parsed.success) return failed(firstIssue(parsed.error));
  const { what, condition } = parsed.data;
  const { kind, unit } = PLEDGE_KINDS[what];
  const amount = roundAmount(parsed.data.amount, unit);
  if (amount <= 0) return failed("The amount must be more than zero.");
  const signedPart = keyFromForm(form, "or set the key back to none to record it without one.");
  if (!signedPart.ok) return failed(signedPart.message);
  const key = signedPart.key;
  const nonce = String(form.get("nonce") ?? "");
  if (key && !isPledgeNonce(nonce))
    return failed("This pledge page is out of date. Reload it and sign again.");
  const statement = key
    ? pledgeStatement({ origin: env().PUBLIC_ORIGIN, what, amount, condition, nonce })
    : null;
  if (key) {
    const holder = await keyHolder("pledge", key.address);
    if (!holder.counts) return failed(notCountedMessage(holder.why, "pledge"));
  }
  const id = newId("p");
  let refused: string | null;
  try {
    refused = await pg().begin(async (tx) => {
      if (key && statement !== null) {
        const signed = await checkKeySignature(tx, viewer.memberId, key, statement);
        if (signed === "not_your_key") return NOT_YOUR_KEY;
        if (signed === "bad_signature")
          return "That signature doesn't match this pledge and address. If you changed the amount or the conditions after copying the text, copy it again and sign that.";
      }
      await tx`
        insert into asylon.pledges (id, member_id, kind, amount, unit, condition, key_address, key_signature, statement)
        values (${id}, ${viewer.memberId}, ${kind}, ${amount}, ${unit}, ${condition},
                ${key?.address ?? null}, ${key?.signature ?? null}, ${statement})`;
      await appendEntry(tx, {
        kind: "pledge",
        refId: id,
        memberId: viewer.memberId,
        record: {
          type: "pledge",
          pledge: id,
          member: viewer.memberId,
          kind,
          // As a string, so the exact amount survives the round trip through jsonb.
          amount: String(amount),
          unit,
          condition,
          binding: false,
          // An unsigned pledge's record keeps the shape it always had.
          ...(key && statement !== null ? signedFields(key, statement) : {}),
          at: new Date().toISOString(),
        },
      });
      return null;
    });
  } catch (e) {
    // The signed text's nonce is new on every page, so the same text twice is a replay.
    if (String((e as { code?: string }).code) === "23505")
      return failed("That signed pledge is recorded already. Reload the page to make another.");
    throw e;
  }
  if (refused) return failed(refused);
  await audit({
    actor: viewer.actor,
    action: "pledge.added",
    detail: { kind, unit, key: Boolean(key) },
  });
  revalidatePath("/members", "layout");
  const signedWith = key ? ` It is signed with your key ${key.address}.` : "";
  return done(`Recorded. It binds no one and you can withdraw it at any time.${signedWith}`);
}

export async function withdrawPledge(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  if (form.get("confirm") !== "on") return failed("Tick the box to withdraw it.");
  const id = String(form.get("id") ?? "");
  const ok = await pg().begin(async (tx) => {
    const rows = await tx<{ id: string }[]>`
      update asylon.pledges set status = 'withdrawn', withdrawn_at = now()
       where id = ${id} and member_id = ${viewer.memberId} and status = 'active' returning id`;
    if (!rows.length) return false;
    await appendEntry(tx, {
      kind: "pledge_withdrawn",
      refId: id,
      memberId: viewer.memberId,
      record: {
        type: "pledge_withdrawn",
        pledge: id,
        member: viewer.memberId,
        at: new Date().toISOString(),
      },
    });
    return true;
  });
  if (!ok) return failed("That pledge isn't active.");
  await audit({ actor: viewer.actor, action: "pledge.withdrawn" });
  revalidatePath("/members", "layout");
  return done("Withdrawn.");
}
