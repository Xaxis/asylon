"use server";

import { revalidatePath } from "next/cache";
import { type ActionState, done } from "@/lib/action";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { PHASE0_IDS } from "@/server/phase0";

export async function saveChecklist(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const known = PHASE0_IDS();
  const ticked = form
    .getAll("done")
    .map(String)
    .filter((id) => known.has(id));
  await pg().begin(async (tx) => {
    // Keep the date each item was first ticked; drop what was unticked.
    await tx`delete from asylon.checklist where member_id = ${viewer.memberId} and not (item_id = any(${ticked}))`;
    if (ticked.length) {
      await tx`insert into asylon.checklist ${tx(
        ticked.map((item_id) => ({ member_id: viewer.memberId, item_id })),
        "member_id",
        "item_id",
      )}
               on conflict do nothing`;
    }
  });
  revalidatePath("/members", "layout");
  return done(`Saved. ${ticked.length} of ${known.size} done.`);
}
