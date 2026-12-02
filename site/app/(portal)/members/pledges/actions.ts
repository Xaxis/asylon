"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type ActionState, done, failed, firstIssue } from "@/lib/action";
import { audit } from "@/server/audit";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { appendEntry } from "@/server/ledger";
import { newId } from "@/server/members";

const UNIT = {
  capital_usd: ["capital", "USD"],
  capital_btc: ["capital", "BTC"],
  dues: ["dues", "USD_month"],
  labor: ["labor", "hours_month"],
} as const;

const Pledge = z.object({
  what: z.enum(Object.keys(UNIT) as [keyof typeof UNIT], {
    message: "Choose what you are pledging.",
  }),
  amount: z.coerce
    .number({ message: "Enter an amount." })
    .positive("The amount must be more than zero.")
    .max(1e9, "That amount is too large."),
  condition: z.string().trim().max(1000, "Keep the condition under 1,000 characters."),
});

export async function addPledge(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const parsed = Pledge.safeParse({
    what: form.get("what"),
    amount: form.get("amount"),
    condition: form.get("condition") ?? "",
  });
  if (!parsed.success) return failed(firstIssue(parsed.error));
  const [kind, unit] = UNIT[parsed.data.what];
  // Bitcoin to the satoshi, dollars to the cent, hours whole.
  const amount =
    unit === "BTC"
      ? Math.round(parsed.data.amount * 1e8) / 1e8
      : unit === "hours_month"
        ? Math.round(parsed.data.amount)
        : Math.round(parsed.data.amount * 100) / 100;
  if (amount <= 0) return failed("The amount must be more than zero.");
  const id = newId("p");
  await pg().begin(async (tx) => {
    await tx`insert into asylon.pledges (id, member_id, kind, amount, unit, condition)
             values (${id}, ${viewer.memberId}, ${kind}, ${amount}, ${unit}, ${parsed.data.condition})`;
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
        condition: parsed.data.condition,
        binding: false,
        at: new Date().toISOString(),
      },
    });
  });
  await audit({ actor: viewer.actor, action: "pledge.added", detail: { kind, unit } });
  revalidatePath("/members", "layout");
  return done("Recorded. It binds no one and you can withdraw it at any time.");
}

export async function withdrawPledge(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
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
