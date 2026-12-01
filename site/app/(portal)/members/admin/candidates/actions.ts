"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type ActionState, done, failed, firstIssue } from "@/lib/action";
import { proposalId, reason, regionId, STATUS_LABEL } from "@/lib/proposals";
import { requireAdmin } from "@/server/auth/viewer";
import { decide } from "@/server/proposals";

const decision = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("feature"), id: proposalId, reason }),
  z.object({ decision: z.literal("unfeature"), id: proposalId, reason }),
  z.object({ decision: z.literal("research"), id: proposalId, reason }),
  z.object({ decision: z.literal("score"), id: proposalId, region_id: regionId }),
  z.object({ decision: z.literal("decline"), id: proposalId, reason }),
]);

/** The founder's decision on one proposal, from the candidates page. */
export async function decideProposal(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = decision.safeParse(Object.fromEntries(form));
  if (!parsed.success) return failed(firstIssue(parsed.error));
  const d = parsed.data;
  const out = await decide(admin, d.id, d.decision, {
    reason: "reason" in d ? d.reason : undefined,
    note: "reason" in d ? d.reason : undefined,
    regionId: "region_id" in d ? d.region_id : undefined,
  });
  if (!out.ok) return failed(out.reason);
  revalidatePath("/members/admin/candidates");
  return done(`"${out.value.name}" is now ${STATUS_LABEL[out.value.status].toLowerCase()}.`);
}
